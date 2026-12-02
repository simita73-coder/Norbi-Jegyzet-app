// Norbi-Jegyzet – a zárt bejegyzések titkosítása
//
// Felépítés:
//  - Adatkulcs (DEK): 32 véletlen bájt, AES-256-GCM. Ezzel van titkosítva minden zárt bejegyzés és kép.
//  - Az adatkulcs két példányban, becsomagolva van az adatbázisban:
//      dek_ks: a telefon biztonsági chipjének (Android Keystore) kulcsával – ez a mindennapi feloldás,
//      dek_rc: a helyreállító kódból (PBKDF2-SHA256, 310 000 kör) képzett kulccsal – telefoncseréhez, újratelepítéshez.
//  - A PIN csak az app kapuja: hash-ként tárolva (PBKDF2), 5 hibás próba után egyre hosszabb várakozás.
//    Egy lemásolt adatbázisból a PIN ismeretében sem fejthető vissza semmi a chip nélkül.

import { N } from './native.js';

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => {
  if (!globalThis.crypto || !globalThis.crypto.subtle) throw new Error('A titkosítás ezen az eszközön nem érhető el');
  return globalThis.crypto.subtle;
};

export function b64(bytes) {
  let s = '';
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
export function unb64(str) {
  const s = atob(str);
  const u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
export const randBytes = n => crypto.getRandomValues(new Uint8Array(n));

// ── AES-GCM ───────────────────────────────────────────────────────────────────
async function importAes(raw) { return subtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }

async function aesEncrypt(key, bytes) {
  const iv = randBytes(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv, 0); out.set(ct, 12);
  return out;
}
async function aesDecrypt(key, bytes) {
  const iv = bytes.subarray(0, 12);
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv }, key, bytes.subarray(12)));
}

async function pbkdf2(secret, salt, iterations, bits = 256) {
  const base = await subtle().importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, bits));
}

// ── helyreállító kód ──────────────────────────────────────────────────────────
const RC_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';     // 32 jel, összetéveszthetők nélkül (0/O, 1/I)
export function newRecoveryCode() {
  const r = randBytes(24);
  let s = '';
  for (let i = 0; i < 24; i++) s += RC_ALPHA[r[i] & 31];
  return s.match(/.{4}/g).join('-');                       // 24 jel = 120 bit
}
export const normCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const RC_ITER = 310000;
const PIN_ITER = 150000;

// ── munkamenet ────────────────────────────────────────────────────────────────
let sessionKey = null;          // CryptoKey, amíg fel van oldva
export const isUnlocked = () => !!sessionKey;
export function lockSession() { sessionKey = null; }

/**
 * A biztonság beállítása első alkalommal: új adatkulcs, PIN, helyreállító kód.
 * getS/setS: a beállítás-tábla olvasása/írása. Visszatérés: a helyreállító kód (egyszer kell megmutatni).
 */
export async function setupSecurity(pin, setS) {
  const dek = randBytes(32);
  const code = newRecoveryCode();
  const rcSalt = randBytes(16);
  const kek = await importAes(await pbkdf2(normCode(code), rcSalt, RC_ITER));
  const dekRc = await aesEncrypt(kek, dek);
  const dekKs = (await N.ksWrap({ data: b64(dek) })).data;
  const pinSalt = randBytes(16);
  const pinHash = await pbkdf2(pin, pinSalt, PIN_ITER);
  await setS({
    sec_ver: '1', rc_salt: b64(rcSalt), dek_rc: b64(dekRc), dek_ks: dekKs,
    pin_salt: b64(pinSalt), pin_hash: b64(pinHash), pin_fail: '0', pin_until: '0',
  });
  sessionKey = await importAes(dek);
  return code;
}

export const securityReady = s => s.sec_ver === '1' && !!s.dek_rc;

/** Mennyit kell még várni a következő PIN-próbáig (ms). */
export function pinWaitMs(s, now = Date.now()) { return Math.max(0, (+s.pin_until || 0) - now); }

/**
 * Feloldás PIN-nel. Visszatérés: 'ok' | 'rossz' | 'varj' | 'nincs_kulcs' (a chipben nincs kulcs → helyreállító kód kell).
 */
export async function unlockWithPin(pin, s, setS) {
  if (pinWaitMs(s) > 0) return 'varj';
  const h = await pbkdf2(pin, unb64(s.pin_salt), PIN_ITER);
  if (b64(h) !== s.pin_hash) {
    const fail = (+s.pin_fail || 0) + 1;
    const wait = fail >= 5 ? Math.min(3600e3, 30e3 * 2 ** (fail - 5)) : 0;
    await setS({ pin_fail: String(fail), pin_until: String(wait ? Date.now() + wait : 0) });
    return 'rossz';
  }
  await setS({ pin_fail: '0', pin_until: '0' });
  try {
    const raw = unb64((await N.ksUnwrap({ data: s.dek_ks })).data);
    sessionKey = await importAes(raw);
    return 'ok';
  } catch (e) {
    return 'nincs_kulcs';
  }
}

/** Helyreállítás a kóddal: új chip-kulcs és új PIN. Visszatérés: true/false. */
export async function recoverWithCode(code, newPin, s, setS) {
  let raw;
  try {
    const kek = await importAes(await pbkdf2(normCode(code), unb64(s.rc_salt), RC_ITER));
    raw = await aesDecrypt(kek, unb64(s.dek_rc));
  } catch (e) {
    return false;
  }
  const dekKs = (await N.ksWrap({ data: b64(raw) })).data;
  const pinSalt = randBytes(16);
  const pinHash = await pbkdf2(newPin, pinSalt, PIN_ITER);
  await setS({ dek_ks: dekKs, pin_salt: b64(pinSalt), pin_hash: b64(pinHash), pin_fail: '0', pin_until: '0' });
  sessionKey = await importAes(raw);
  return true;
}

export async function changePin(oldPin, newPin, s, setS) {
  const h = await pbkdf2(oldPin, unb64(s.pin_salt), PIN_ITER);
  if (b64(h) !== s.pin_hash) return false;
  const pinSalt = randBytes(16);
  await setS({ pin_salt: b64(pinSalt), pin_hash: b64(await pbkdf2(newPin, pinSalt, PIN_ITER)) });
  return true;
}

// ── tartalom ──────────────────────────────────────────────────────────────────
function need() { if (!sessionKey) throw new Error('A zárt bejegyzés nincs feloldva'); return sessionKey; }

export async function encryptJSON(obj) { return b64(await aesEncrypt(need(), enc.encode(JSON.stringify(obj)))); }
export async function decryptJSON(str) { return JSON.parse(dec.decode(await aesDecrypt(need(), unb64(str)))); }
export async function encryptBytes(bytes) { return aesEncrypt(need(), bytes); }
export async function decryptBytes(bytes) { return aesDecrypt(need(), bytes); }
