// Norbi-Jegyzet – fő program
import { App } from '@capacitor/app';
import { N, q, qVal, run, batch, exec, fileSrc } from './native.js';
import {
  $, esc, fmtDateTime, fmtStamp, toDateInput, toTimeInput, fromInputs, stepRecur, nextDue, RECUR_LABEL,
  CD_MODES, CD_LABEL, countdownText, urgencyClass, fmtMinutes, fmtEvery, splitMinutes, UNIT_MIN, uid, extractUrls, HOUR,
} from './util.js';
import * as SEC from './crypto.js';
import { initNotifications, rescheduleAll, rescheduleItem, cancelItem, notifState, askPermissions } from './notif.js';

const VERSION = '1.0';

// ── állapot ───────────────────────────────────────────────────────────────────
let P = {};                    // útvonalak
let S = {};                    // beállítások (settings tábla)
let pages = [];                // [{id,name,icon,sort,locked}]
const sortMode = new Set();    // mely oldalakon van bekapcsolva a rendezés
let curIdx = 0;                // aktuális oldal (0 = ⏰)
let dbOpen = false;
const modalStack = [];         // nyitott modálok (Android vissza gombhoz)
const blobUrls = new Set();

const DEFAULTS = {
  cd_count: '5', red_hours: '24', def_lead: '1440', def_renotify: '120', backup_keep: '7',
  cd_mode: 'mix', last_backup: '0',
};
const DEFAULT_PAGES = [['✅', 'Tenni'], ['🛒', 'Venni'], ['🗂', 'Adataim'], ['🎂', 'Szülinap']];

const ICOLS = 'id, page_id, title, note, links, images, enc, due_at, lead_min, renotify_min, recur, recur_n, anchor_day, done, done_at, parked_until, sort, created, updated';

// ── apróságok ─────────────────────────────────────────────────────────────────
function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
const errText = e => (e && (e.message || e.errorMessage)) || String(e);
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const pageById = id => pages.find(p => p.id === id);
const lead = it => (it.lead_min == null ? num(S.def_lead, 1440) : it.lead_min);
const renot = it => (it.renotify_min == null ? num(S.def_renotify, 120) : it.renotify_min);
const pageLocked = pid => { const p = pageById(pid); return !!(p && p.locked); };
const hidden = pid => pageLocked(pid) && !SEC.isUnlocked();

// ── adatbázis ─────────────────────────────────────────────────────────────────
async function openDb() {
  await N.openDb({ path: P.db });
  await exec(`CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, icon TEXT DEFAULT '',
    sort REAL DEFAULT 0, locked INTEGER DEFAULT 0, created INTEGER, updated INTEGER)`);
  await exec(`CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT, page_id INTEGER NOT NULL,
    title TEXT DEFAULT '', note TEXT DEFAULT '', links TEXT DEFAULT '[]', images TEXT DEFAULT '[]', enc TEXT DEFAULT '',
    due_at INTEGER, lead_min INTEGER, renotify_min INTEGER, recur TEXT DEFAULT '', recur_n INTEGER DEFAULT 1, anchor_day INTEGER,
    done INTEGER DEFAULT 0, done_at INTEGER, parked_until INTEGER, sort REAL DEFAULT 0, created INTEGER, updated INTEGER)`);
  await exec('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)');
  await exec('CREATE INDEX IF NOT EXISTS idx_items_page ON items(page_id, done, sort)');
  await exec('CREATE INDEX IF NOT EXISTS idx_items_due ON items(due_at)');
  dbOpen = true;
  await loadSettings();
  if (!(await qVal('SELECT COUNT(*) FROM pages'))) {
    const now = Date.now();
    await batch(DEFAULT_PAGES.map(([icon, name], i) => ({
      sql: 'INSERT INTO pages (name, icon, sort, locked, created, updated) VALUES (?, ?, ?, 0, ?, ?)', params: [name, icon, i + 1, now, now],
    })));
  }
  await loadPages();
}

async function loadSettings() {
  S = { ...DEFAULTS };
  for (const [k, v] of await q('SELECT k, v FROM settings')) S[k] = v;
}
async function setS(obj) {
  Object.assign(S, obj);
  await batch(Object.entries(obj).map(([k, v]) => ({ sql: 'INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)', params: [k, String(v)] })));
}
async function loadPages() {
  pages = (await q('SELECT id, name, icon, sort, locked FROM pages ORDER BY sort, id')).map(r => ({ id: r[0], name: r[1], icon: r[2] || '', sort: r[3], locked: !!r[4] }));
}

function rowToItem(r) {
  const [id, page_id, title, note, links, images, enc, due_at, lead_min, renotify_min, recur, recur_n, anchor_day, done, done_at, parked_until, sort, created, updated] = r;
  let L = [], I = [];
  try { L = JSON.parse(links || '[]'); } catch { L = []; }
  try { I = JSON.parse(images || '[]'); } catch { I = []; }
  return { id, page_id, title: title || '', note: note || '', links: L, images: I, enc: enc || '', due: due_at || null,
    lead_min, renotify_min, recur: recur || '', recur_n: recur_n || 1, anchor_day, done: !!done, done_at, parked_until, sort: sort || 0, created, updated };
}

/** Zárt oldal bejegyzésének visszafejtése (ha fel van oldva); egyébként helyőrző. */
async function openItem(it) {
  if (!it.enc) return it;
  if (!SEC.isUnlocked()) { it.title = '🔒 Zárt bejegyzés'; it.locked = true; return it; }
  try {
    const d = await SEC.decryptJSON(it.enc);
    Object.assign(it, { title: d.title || '', note: d.note || '', links: d.links || [], images: d.images || [] });
  } catch (e) { it.title = '⚠ Nem visszafejthető'; it.locked = true; }
  return it;
}

async function getItem(id) {
  const r = await q(`SELECT ${ICOLS} FROM items WHERE id = ?`, [id]);
  return r.length ? openItem(rowToItem(r[0])) : null;
}
async function pageItems(pid) {
  const rows = await q(`SELECT ${ICOLS} FROM items WHERE page_id = ? ORDER BY sort, id DESC`, [pid]);
  const out = [];
  for (const r of rows) out.push(await openItem(rowToItem(r)));
  return out;
}

/** Mentés: zárt oldalon a szöveges részek titkosítva kerülnek az `enc` mezőbe. */
async function saveItem(it) {
  const now = Date.now();
  let title = it.title, note = it.note, links = JSON.stringify(it.links || []), images = JSON.stringify(it.images || []), enc = '';
  if (pageLocked(it.page_id)) {
    enc = await SEC.encryptJSON({ title: it.title, note: it.note, links: it.links || [], images: it.images || [] });
    title = ''; note = ''; links = '[]'; images = '[]';
  }
  await run(`UPDATE items SET page_id=?, title=?, note=?, links=?, images=?, enc=?, due_at=?, lead_min=?, renotify_min=?,
      recur=?, recur_n=?, anchor_day=?, done=?, done_at=?, parked_until=?, sort=?, updated=? WHERE id=?`,
  [it.page_id, title, note, links, images, enc, it.due, it.lead_min, it.renotify_min, it.recur, it.recur_n, it.anchor_day,
    it.done ? 1 : 0, it.done_at, it.parked_until, it.sort, now, it.id]);
}

async function newItem(pid, title) {
  const now = Date.now();
  const minSort = num(await qVal('SELECT MIN(sort) FROM items WHERE page_id = ?', [pid]), 1);
  const r = await run('INSERT INTO items (page_id, title, sort, created, updated) VALUES (?, ?, ?, ?, ?)', [pid, '', minSort - 1, now, now]);
  const it = await getItem(r.id);
  it.title = title;
  await saveItem(it);
  return it;
}

function notifInfo(it) {
  const p = pageById(it.page_id);
  return { id: it.id, due: it.due, lead: lead(it), renotify: renot(it), done: it.done, title: it.title, note: it.note,
    pageName: p ? `${p.icon} ${p.name}`.trim() : '', lockedHidden: !!(p && p.locked) };
}
async function resyncAll() {
  const rows = await q(`SELECT ${ICOLS} FROM items WHERE due_at IS NOT NULL AND done = 0`);
  const list = rows.map(rowToItem).map(notifInfo);    // a zárt oldalak címe nem kerül az értesítésbe
  return rescheduleAll(list);
}

// ── kipipálás ─────────────────────────────────────────────────────────────────
const isParked = (it, now = Date.now()) => !it.done && it.recur && it.parked_until && it.parked_until > now;

async function toggleDone(it) {
  const now = Date.now();
  if (it.done) {                                   // visszavonás
    it.done = false; it.done_at = null;
  } else if (isParked(it, now)) {                  // ismétlődő: az előző esedékesség visszaállítása
    if (!confirm('Visszavonod a kipipálást? Az esedékesség visszaáll az előző időpontra.')) return;
    it.due = stepRecur(it.due, it.recur, it.recur_n, -1, it.anchor_day);
    it.parked_until = null;
  } else if (it.recur && it.due) {                 // ismétlődő: következő időpont, alulra kerül
    it.due = nextDue(it.due, it.recur, it.recur_n, now, it.anchor_day);
    it.parked_until = it.due - lead(it) * 60e3;
    toast(`✔ Kész – következő: ${fmtDateTime(it.due)}`, 3000);
  } else {
    it.done = true; it.done_at = now;
  }
  await saveItem(it);
  if (it.done) await cancelItem(it.id); else await rescheduleItem(notifInfo(it));
}

async function markDoneById(id) {
  const it = await getItem(id);
  if (!it || it.done || isParked(it)) return;
  await toggleDone(it);
  await renderAll();
}

// ── megjelenítés ──────────────────────────────────────────────────────────────
function cdHtml(it, big = false) {
  const now = Date.now();
  if (isParked(it, now)) {
    return big ? `<span class="cd cd-ok cdbig" data-due="${it.due}" data-ok="1">${esc(countdownText(it.due, S.cd_mode, now))}</span>`
      : `<span class="cd cd-ok">✔ következő: ${esc(fmtDateTime(it.due, false))}</span>`;
  }
  const cls = it.done ? 'cd-ok' : urgencyClass(it.due, num(S.red_hours, 24), now);
  return `<span class="cd ${cls}${big ? ' cdbig' : ''}" data-due="${it.due}">${esc(countdownText(it.due, S.cd_mode, now))}</span>`;
}

function rowHtml(it, sorting) {
  const now = Date.now();
  const parked = isParked(it, now);
  const icons = [];
  if (it.note) icons.push('📝');
  if (it.links.length) icons.push('🔗' + (it.links.length > 1 ? it.links.length : ''));
  if (it.images.length) icons.push('🖼' + (it.images.length > 1 ? it.images.length : ''));
  let sub = '';
  if (it.due) {
    const rec = it.recur ? ` · ↻ ${it.recur === 'ndays' ? `${it.recur_n} naponta` : RECUR_LABEL[it.recur]}` : '';
    sub = parked ? `<div class="sub">${cdHtml(it)}${rec}</div>`
      : `<div class="sub">${it.done ? '' : cdHtml(it) + ' · '}${esc(fmtDateTime(it.due, false))}${rec}</div>`;
  }
  return `<div class="row${it.done ? ' done' : ''}${parked ? ' parked' : ''}" data-id="${it.id}">
    <button class="chk" data-act="chk">✓</button>
    <div class="body" data-act="open"><div class="t">${esc(it.title || '(cím nélkül)')}</div>${sub}${icons.length ? `<div class="ic">${icons.join(' ')}</div>` : ''}</div>
    ${sorting && !it.done && !parked ? `<div class="mv"><button data-act="up">▲</button><span class="handle" data-act="drag">☰</span><button data-act="dn">▼</button></div>` : ''}
  </div>`;
}

function splitItems(items, now = Date.now()) {
  const active = [], parked = [], done = [];
  for (const it of items) (it.done ? done : isParked(it, now) ? parked : active).push(it);
  parked.sort((a, b) => a.due - b.due);
  done.sort((a, b) => (b.done_at || 0) - (a.done_at || 0));
  return { active, parked, done };
}

async function renderPage(sec, p) {
  sec.innerHTML = '';
  const sorting = sortMode.has(p.id);
  if (p.locked && !SEC.isUnlocked()) {
    sec.innerHTML = `<div class="ph"><span class="pt">${esc(p.icon)} ${esc(p.name)}</span></div>
      <div class="lockcard"><div class="big">🔒</div><p>Ez az oldal zárolt.</p><button class="pri" data-act="unlock">🔓 Feloldás</button></div>`;
    return;
  }
  const items = await pageItems(p.id);
  const { active, parked, done } = splitItems(items);
  sec.classList.toggle('sorting', sorting);
  sec.innerHTML = `<div class="ph"><span class="pt">${esc(p.icon)} ${esc(p.name)}${p.locked ? ' 🔓' : ''}</span>
      <span class="switch${sorting ? ' on' : ''}" data-act="sort">↕ Rendezés: ${sorting ? 'BE' : 'KI'}</span></div>
    <div class="quick"><input placeholder="Új bejegyzés…" enterkeyhint="done"><button data-act="quick">＋</button></div>
    <div class="list" data-list="active">${active.map(it => rowHtml(it, sorting)).join('') || '<div class="empty">Nincs bejegyzés. Írj fent egyet, vagy nyomd meg a ＋ gombot.</div>'}</div>
    ${parked.length ? `<div class="sep">Kész ebben a körben (ismétlődő)</div><div class="list">${parked.map(it => rowHtml(it, false)).join('')}</div>` : ''}
    ${done.length ? `<div class="sep">Kész <button class="ghost" data-act="cleardone" style="font-size:12px;padding:2px 6px;color:var(--txt3)">🗑 készek törlése</button></div><div class="list">${done.map(it => rowHtml(it, false)).join('')}</div>` : ''}`;
}

async function renderHome(sec) {
  const n = Math.max(1, num(S.cd_count, 5));
  const rows = await q(`SELECT ${ICOLS} FROM items WHERE due_at IS NOT NULL AND done = 0 ORDER BY due_at LIMIT ?`, [n]);
  const items = [];
  for (const r of rows) items.push(await openItem(rowToItem(r)));
  sec.innerHTML = `<div class="ph"><span class="pt">⏰ Visszaszámláló</span></div>
    <div class="list">${items.map(it => {
    const p = pageById(it.page_id);
    const parked = isParked(it);
    return `<div class="crow" data-id="${it.id}">
        <div data-act="cdmode">${cdHtml(it, true)}</div>
        <div class="ct" data-act="open">${esc(it.title || '(cím nélkül)')}</div>
        <div class="cm" data-act="open"><span>${esc(fmtDateTime(it.due))}</span>${p ? `<span class="chip">${esc(p.icon)} ${esc(p.name)}</span>` : ''}${it.recur ? '<span class="chip">↻</span>' : ''}${parked ? '<span class="chip next">kész ebben a körben</span>' : ''}</div>
      </div>`;
  }).join('') || '<div class="empty">Nincs időzített bejegyzés.<br>Egy bejegyzés megnyitásakor a ⏰ Időzítés résznél állíthatsz be időpontot.</div>'}</div>
    ${items.length ? `<div class="cdmode">Nézet: <b>${CD_LABEL[S.cd_mode] || 'vegyes'}</b> – koppints a visszaszámlálóra a váltáshoz</div>` : ''}`;
}

function renderTabs() {
  const all = [{ icon: '⏰', name: 'Visszaszámláló' }, ...pages];
  $('tabs').innerHTML = all.map((p, i) => `<span class="tab${i === curIdx ? ' on' : ''}" data-idx="${i}">${esc(p.icon)} ${esc(p.name)}${p.locked ? ' 🔒' : ''}</span>`).join('');
}

async function renderAll() {
  if (!dbOpen) return;
  const pager = $('pager');
  const want = pages.length + 1;
  while (pager.children.length < want) { const s = document.createElement('section'); s.className = 'page'; pager.appendChild(s); }
  while (pager.children.length > want) pager.lastChild.remove();
  await renderHome(pager.children[0]);
  for (let i = 0; i < pages.length; i++) {
    const s = pager.children[i + 1];
    s.dataset.pid = pages[i].id;
    await renderPage(s, pages[i]);
  }
  if (curIdx >= want) curIdx = 0;
  renderTabs();
  updateFab();
}
async function renderCurrentAndHome() {
  const pager = $('pager');
  await renderHome(pager.children[0]);
  if (curIdx > 0 && pages[curIdx - 1]) await renderPage(pager.children[curIdx], pages[curIdx - 1]);
}
async function rerenderPageById(pid) {
  const i = pages.findIndex(p => p.id === pid);
  if (i >= 0) await renderPage($('pager').children[i + 1], pages[i]);
  await renderHome($('pager').children[0]);
}

function goTo(idx, smooth = true) {
  curIdx = idx;
  const pager = $('pager');
  pager.scrollTo({ left: idx * pager.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  renderTabs();
  updateFab();
  const tab = $('tabs').children[idx];
  if (tab) tab.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function updateFab() {
  const p = pages[curIdx - 1];
  $('fab').style.display = (curIdx === 0 || (p && p.locked && !SEC.isUnlocked())) ? 'none' : '';
  $('pager').classList.toggle('nosnap', !!p && sortMode.has(p.id));   // rendezés közben ne lapozzon el húzáskor
}

// visszaszámlálók frissítése másodpercenként
setInterval(() => {
  if (document.hidden) return;
  const now = Date.now();
  const red = num(S.red_hours, 24);
  document.querySelectorAll('.cd[data-due]').forEach(el => {
    const due = Number(el.dataset.due);
    el.textContent = countdownText(due, S.cd_mode, now);
    const row = el.closest('.row');
    if (el.dataset.ok || (row && row.classList.contains('done'))) return;
    el.classList.toggle('cd-red', urgencyClass(due, red, now) === 'cd-red');
    el.classList.toggle('cd-over', urgencyClass(due, red, now) === 'cd-over');
  });
}, 1000);

// ── modálok ───────────────────────────────────────────────────────────────────
function modal(title, bodyHtml, { full = false, footer = '', onClose = null } = {}) {
  const ov = document.createElement('div');
  ov.className = 'ov' + (full ? ' full' : '');
  ov.innerHTML = `<div class="md"><div class="mh"><span class="mt">${title}</span><button class="ghost" data-x style="font-size:20px">✕</button></div>
    <div class="mb">${bodyHtml}</div>${footer ? `<div class="mf">${footer}</div>` : ''}</div>`;
  document.body.appendChild(ov);
  const m = { el: ov, close: null };
  m.close = async () => {
    const i = modalStack.indexOf(m);
    if (i >= 0) modalStack.splice(i, 1);
    ov.remove();
    if (onClose) await onClose();
  };
  ov.querySelector('[data-x]').onclick = () => m.close();
  ov.addEventListener('click', e => { if (e.target === ov && !full) m.close(); });
  modalStack.push(m);
  return m;
}
const mq = (m, sel) => m.el.querySelector(sel);

/** PIN bekérése (6 számjegy). Visszatérés: a PIN vagy null (mégse). */
function askPin(title, message = '') {
  return new Promise(resolve => {
    let pin = '';
    let done = false;
    const m = modal(title, `<div class="pinmsg">${esc(message)}</div><div class="pin-dots">${'<i></i>'.repeat(6)}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-d="${d}">${d}</button>`).join('')}<button data-d="c">✕</button><button data-d="0">0</button><button data-d="b">⌫</button></div>`,
    { onClose: () => { if (!done) resolve(null); } });
    const dots = m.el.querySelectorAll('.pin-dots i');
    const draw = () => dots.forEach((d, i) => d.classList.toggle('f', i < pin.length));
    m.el.querySelector('.pad').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset.d;
      if (d === 'c') { m.close(); return; }
      if (d === 'b') pin = pin.slice(0, -1); else if (pin.length < 6) pin += d;
      draw();
      if (pin.length === 6) { done = true; setTimeout(() => { m.close(); resolve(pin); }, 120); }
    };
  });
}

// ── zárolás ───────────────────────────────────────────────────────────────────
async function setupSecurityFlow() {
  const p1 = await askPin('🔒 Új PIN (6 számjegy)', 'Ezzel nyitod majd a zárt oldalakat.');
  if (!p1) return false;
  const p2 = await askPin('🔒 PIN még egyszer', 'Ellenőrzés');
  if (!p2) return false;
  if (p1 !== p2) { toast('❌ A két PIN nem egyezik'); return false; }
  let code;
  try { code = await SEC.setupSecurity(p1, setS); } catch (e) { toast('❌ ' + errText(e), 4000); return false; }
  await showRecoveryCode(code);
  return true;
}

function showRecoveryCode(code) {
  return new Promise(resolve => {
    const m = modal('🔑 Helyreállító kód', `<div class="warn">Ezt a kódot <b>most írd fel</b> (Cryptomator). Telefoncsere, újratelepítés vagy elfelejtett PIN esetén
      <b>csak ezzel</b> nyithatók ki a zárt oldalak. Ha elveszik, a zárt adatok is elvesznek – ezt senki nem tudja visszafejteni.</div>
      <p class="code">${code.split('-').map(g => `<span>${esc(g)}</span>`).join('')}</p>
      <div class="hrow"><button data-act="copy">📋 Másolás</button></div>
      <p><label><input type="checkbox" data-act="ok"> Elmentettem a helyreállító kódot</label></p>`,
    { footer: '<button class="pri" data-act="done" disabled>Kész</button>', onClose: () => resolve() });
    mq(m, '[data-act=copy]').onclick = async () => { try { await navigator.clipboard.writeText(code); toast('📋 Kimásolva'); } catch { toast('A másolás nem sikerült – írd fel kézzel'); } };
    mq(m, '[data-act=ok]').onchange = e => { mq(m, '[data-act=done]').disabled = !e.target.checked; };
    mq(m, '[data-act=done]').onclick = () => m.close();
  });
}

async function unlockFlow() {
  if (!SEC.securityReady(S)) return false;
  if (SEC.isUnlocked()) return true;
  const wait = SEC.pinWaitMs(S);
  if (wait > 0) { toast(`⏳ Túl sok hibás próbálkozás – várj még ${Math.ceil(wait / 1000)} mp-et`, 3500); return false; }
  const pin = await askPin('🔓 Feloldás', 'Add meg a PIN-t');
  if (!pin) return false;
  const r = await SEC.unlockWithPin(pin, S, setS);
  if (r === 'ok') { toast('🔓 Feloldva'); await renderAll(); return true; }
  if (r === 'rossz') { toast(`❌ Hibás PIN (${S.pin_fail}. próbálkozás)`, 3000); return false; }
  if (r === 'varj') { toast('⏳ Várj egy kicsit a következő próbálkozásig', 3000); return false; }
  if (r === 'nincs_kulcs') {
    toast('A telefon biztonsági chipjében nincs meg a kulcs (újratelepítés vagy új telefon) – add meg a helyreállító kódot', 5000);
    return recoverFlow();
  }
  return false;
}

async function recoverFlow() {
  const m = modal('🔑 Feloldás helyreállító kóddal', `<div class="fld"><label>Helyreállító kód</label><input data-f="code" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"></div>
    <p class="hint">Utána új PIN-t adsz meg, és a kulcs újra a telefon biztonsági chipjébe kerül.</p>`, { footer: '<button class="pri" data-act="go">Tovább</button>' });
  return new Promise(resolve => {
    mq(m, '[data-act=go]').onclick = async () => {
      const code = mq(m, '[data-f=code]').value;
      m.close();
      const p1 = await askPin('Új PIN', 'Adj meg egy új, 6 jegyű PIN-t');
      if (!p1) return resolve(false);
      const p2 = await askPin('Új PIN még egyszer', '');
      if (p1 !== p2) { toast('❌ A két PIN nem egyezik'); return resolve(false); }
      const ok = await SEC.recoverWithCode(code, p1, S, setS);
      toast(ok ? '🔓 Helyreállítva és feloldva' : '❌ Hibás helyreállító kód', 3500);
      if (ok) await renderAll();
      resolve(ok);
    };
  });
}

/** Egy oldal zárolása / feloldása véglegesen (a bejegyzések és képek titkosítása vagy visszafejtése). */
async function setPageLocked(p, lock) {
  if (lock && !SEC.securityReady(S)) { if (!(await setupSecurityFlow())) return; }
  if (!(await unlockFlow())) return;
  if (!lock && !confirm(`A(z) „${p.name}” oldal tartalma titkosítás nélkül kerül vissza az adatbázisba. Folytatod?`)) return;
  toast(lock ? '🔒 Titkosítás…' : '🔓 Visszafejtés…', 5000);
  const items = await pageItems(p.id);              // már visszafejtve (ha zárt volt)
  for (const it of items) {
    const newImgs = [];
    for (const name of it.images) {
      try {
        const path = `${P.img}/${name}`;
        const bytes = await readBytes(path);
        if (lock && !name.endsWith('.enc')) {
          await writeBytes(`${path}.enc`, await SEC.encryptBytes(bytes));
          await N.deleteFile({ path });
          newImgs.push(name + '.enc');
        } else if (!lock && name.endsWith('.enc')) {
          const plain = name.slice(0, -4);
          await writeBytes(`${P.img}/${plain}`, await SEC.decryptBytes(bytes));
          await N.deleteFile({ path });
          newImgs.push(plain);
        } else newImgs.push(name);
      } catch (e) { newImgs.push(name); console.warn(e); }
    }
    it.images = newImgs;
  }
  p.locked = lock;
  await run('UPDATE pages SET locked = ?, updated = ? WHERE id = ?', [lock ? 1 : 0, Date.now(), p.id]);
  for (const it of items) await saveItem(it);
  await resyncAll();
  toast(lock ? '🔒 Az oldal zárolva és titkosítva' : '🔓 Az oldal zárolása megszüntetve');
}

// ── fájlok, képek ─────────────────────────────────────────────────────────────
async function readBytes(path) { return SEC.unb64((await N.readBase64({ path })).data); }
async function writeBytes(path, bytes) { await N.writeBase64({ path, data: SEC.b64(bytes) }); }

/** Kép kicsinyítése (max. 2048 px, JPEG 85%). Ha nem sikerül, az eredeti bájtok maradnak. */
async function shrink(blob) {
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    if (out) return new Uint8Array(await out.arrayBuffer());
  } catch (e) { console.warn('Kicsinyítés nem sikerült:', e); }
  return new Uint8Array(await blob.arrayBuffer());
}

async function addImages(it, blobs) {
  const locked = pageLocked(it.page_id);
  for (const blob of blobs) {
    const bytes = await shrink(blob);
    const name = `${it.id}_${uid()}.jpg${locked ? '.enc' : ''}`;
    await writeBytes(`${P.img}/${name}`, locked ? await SEC.encryptBytes(bytes) : bytes);
    it.images.push(name);
  }
  await saveItem(it);
}

async function imgSrc(name) {
  const path = `${P.img}/${name}`;
  if (!name.endsWith('.enc')) return fileSrc(path);
  const bytes = await SEC.decryptBytes(await readBytes(path));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  blobUrls.add(url);
  return url;
}
function freeBlobs() { for (const u of blobUrls) URL.revokeObjectURL(u); blobUrls.clear(); }

async function deleteItemFully(it) {
  for (const name of it.images) { try { await N.deleteFile({ path: `${P.img}/${name}` }); } catch { /* nem végzetes */ } }
  await run('DELETE FROM items WHERE id = ?', [it.id]);
  await cancelItem(it.id);
}

// ── bejegyzés részletei ───────────────────────────────────────────────────────
async function openDetail(id) {
  let it = await getItem(id);
  if (!it) return;
  if (it.locked) { if (!(await unlockFlow())) return; it = await getItem(id); }
  const unitOpts = sel => ['min', 'hour', 'day'].map(u => `<option value="${u}"${u === sel ? ' selected' : ''}>${{ min: 'perc', hour: 'óra', day: 'nap' }[u]}</option>`).join('');
  const [lv, lu] = splitMinutes(lead(it));
  const [rv, ru] = splitMinutes(renot(it));
  const dueBase = it.due || (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); })();
  let dirty = false;
  let deleted = false;
  const m = modal(`<input data-f="title" value="${esc(it.title)}" placeholder="Cím" style="font-size:17px;font-weight:700">`, `
    <section data-s="time"><h3>⏰ Időzítés</h3>
      <div class="fld"><label><input type="checkbox" data-f="timed"${it.due ? ' checked' : ''}> Időzített bejegyzés (értesítéssel)</label></div>
      <div data-timed${it.due ? '' : ' style="display:none"'}>
        <div class="fld hrow"><input type="date" data-f="date" value="${toDateInput(dueBase)}" style="width:auto"><input type="time" data-f="time" value="${toTimeInput(dueBase)}" style="width:auto"></div>
        <div class="fld"><label>Előre jelzés (ennyivel előtte)</label><div class="hrow"><input type="number" min="0" data-f="lv" value="${lv}"><select data-f="lu">${unitOpts(lu)}</select>
          <label class="hint"><input type="checkbox" data-f="ldef"${it.lead_min == null ? ' checked' : ''}> alapérték (${fmtMinutes(num(S.def_lead, 1440))})</label></div></div>
        <div class="fld"><label>Újrajelzés, amíg ki nem pipálod (0 = nincs)</label><div class="hrow"><input type="number" min="0" data-f="rv" value="${rv}"><select data-f="ru">${unitOpts(ru)}</select>
          <label class="hint"><input type="checkbox" data-f="rdef"${it.renotify_min == null ? ' checked' : ''}> alapérték (${fmtMinutes(num(S.def_renotify, 120))})</label></div></div>
        <div class="fld"><label>Ismétlődés</label><div class="hrow"><select data-f="recur">${Object.entries(RECUR_LABEL).map(([k, v]) => `<option value="${k}"${k === it.recur ? ' selected' : ''}>${v}</option>`).join('')}</select>
          <span data-ndays${it.recur === 'ndays' ? '' : ' style="display:none"'}>N = <input type="number" min="1" data-f="rn" value="${it.recur_n || 1}"></span></div></div>
        <div class="hint" data-prev></div>
      </div>
    </section>
    <section data-s="note" class="sec"><h3>📝 Jegyzet</h3><textarea data-f="note" placeholder="Jegyzet…">${esc(it.note)}</textarea></section>
    <section data-s="links" class="sec"><h3>🔗 Linkek</h3><div data-links></div>
      <div class="hrow"><input data-f="newlink" placeholder="https://…" inputmode="url" style="flex:1"><button data-act="addlink">➕</button></div></section>
    <section data-s="imgs" class="sec"><h3>🖼 Képek</h3>
      <div class="hrow" style="margin-bottom:10px"><button data-act="cam">📷 Kamera</button><button data-act="gal">🖼 Galéria</button></div>
      <div class="imgs" data-imgs></div>
      <input type="file" accept="image/*" capture="environment" data-f="camfile" hidden><input type="file" accept="image/*" multiple data-f="galfile" hidden></section>
    <section class="sec"><h3>⚙ Egyéb</h3>
      <div class="fld"><label>Oldal</label><select data-f="page">${pages.map(p => `<option value="${p.id}"${p.id === it.page_id ? ' selected' : ''}>${esc(p.icon)} ${esc(p.name)}${p.locked ? ' 🔒' : ''}</option>`).join('')}</select></div>
      <button class="dng" data-act="del">🗑 Bejegyzés törlése</button></section>`,
  { full: true, onClose: async () => {
    await flush();
    freeBlobs();
    if (!deleted && !it.title && !it.note && !it.links.length && !it.images.length && !it.due) {
      await deleteItemFully(it);        // üresen hagyott új bejegyzés: nem marad meg
    }
    await renderCurrentAndHome();
  } });
  const body = m.el.querySelector('.mb');
  const jump = document.createElement('div');
  jump.className = 'jump';
  jump.innerHTML = '<button data-j="time">⏰ Időzítés</button><button data-j="note">📝 Jegyzet</button><button data-j="links">🔗 Linkek</button><button data-j="imgs">🖼 Képek</button>';
  m.el.querySelector('.mh').after(jump);
  jump.onclick = e => { const b = e.target.closest('[data-j]'); if (b) body.querySelector(`[data-s=${b.dataset.j}]`).scrollIntoView({ behavior: 'smooth' }); };
  const f = k => m.el.querySelector(`[data-f=${k}]`);

  const readTime = () => {
    if (!f('timed').checked) { it.due = null; it.parked_until = null; return; }
    const due = fromInputs(f('date').value, f('time').value);
    if (due && due !== it.due) { it.due = due; it.parked_until = null; it.anchor_day = new Date(due).getDate(); }
    it.lead_min = f('ldef').checked ? null : Math.max(0, num(f('lv').value, 0)) * UNIT_MIN[f('lu').value];
    it.renotify_min = f('rdef').checked ? null : Math.max(0, num(f('rv').value, 0)) * UNIT_MIN[f('ru').value];
    it.recur = f('recur').value;
    it.recur_n = Math.max(1, num(f('rn').value, 1));
    if (it.done && it.due && it.due > Date.now()) { it.done = false; it.done_at = null; }
  };
  const preview = () => {
    const el = m.el.querySelector('[data-prev]');
    if (!it.due) { el.textContent = ''; return; }
    const first = it.due - lead(it) * 60e3;
    el.innerHTML = `Esedékes: <b>${esc(fmtDateTime(it.due))}</b> (${esc(countdownText(it.due, 'mix'))})<br>Első értesítés: ${esc(fmtDateTime(first))}` +
      (renot(it) ? `, utána ${fmtEvery(renot(it))}, amíg ki nem pipálod` : '');
  };
  let tmr = null;
  const flush = async () => {
    clearTimeout(tmr);
    if (!dirty) return;
    dirty = false;
    it.title = f('title').value.trim();
    it.note = f('note').value;
    readTime();
    await saveItem(it);
    await rescheduleItem(notifInfo(it));
  };
  const touch = () => { dirty = true; clearTimeout(tmr); tmr = setTimeout(flush, 600); };

  m.el.addEventListener('input', e => {
    const k = e.target.dataset.f;
    if (!k || k === 'newlink' || k === 'camfile' || k === 'galfile') return;
    if (k === 'lv' || k === 'lu') f('ldef').checked = false;
    if (k === 'rv' || k === 'ru') f('rdef').checked = false;
    if (k === 'timed') m.el.querySelector('[data-timed]').style.display = f('timed').checked ? '' : 'none';
    if (k === 'recur') m.el.querySelector('[data-ndays]').style.display = f('recur').value === 'ndays' ? '' : 'none';
    if (k === 'page') return;
    readTime(); preview(); touch();
  });
  m.el.addEventListener('change', async e => {
    const k = e.target.dataset.f;
    if (k === 'page') {
      const np = Number(f('page').value);
      const target = pageById(np);
      if (target && target.locked && !(await unlockFlow())) { f('page').value = it.page_id; return; }
      await moveItemImages(it, np);
      it.page_id = np; dirty = true; await flush();
      toast(`Áthelyezve: ${target ? target.name : ''}`);
    }
  });
  preview();

  const drawLinks = () => {
    m.el.querySelector('[data-links]').innerHTML = it.links.map((l, i) => `<div class="link"><a href="#" data-open="${i}">${esc(l.url)}</a><button data-rml="${i}">✕</button></div>`).join('') || '<div class="hint">Nincs link.</div>';
  };
  const drawImgs = async () => {
    const box = m.el.querySelector('[data-imgs]');
    box.innerHTML = it.images.length ? '' : '<div class="hint">Nincs kép.</div>';
    for (let i = 0; i < it.images.length; i++) {
      const w = document.createElement('div');
      w.className = 'imgw';
      let src = '';
      try { src = await imgSrc(it.images[i]); } catch (e) { console.warn(e); }
      w.innerHTML = `<img src="${esc(src)}" data-view="${i}" alt="kép"><button data-rmi="${i}">✕</button>`;
      box.appendChild(w);
    }
  };
  drawLinks();
  drawImgs();

  const addLink = async () => {
    const urls = extractUrls(f('newlink').value);
    const raw = f('newlink').value.trim();
    const list = urls.length ? urls : (raw ? [/^https?:\/\//i.test(raw) ? raw : 'https://' + raw] : []);
    if (!list.length) return;
    list.forEach(u => it.links.push({ url: u }));
    f('newlink').value = '';
    drawLinks(); dirty = true; await flush();
  };
  m.el.addEventListener('click', async e => {
    const t = e.target.closest('[data-act],[data-open],[data-rml],[data-rmi],[data-view]');
    if (!t) return;
    if (t.dataset.open != null) { e.preventDefault(); try { await N.openUrl({ url: it.links[+t.dataset.open].url }); } catch (er) { toast('❌ ' + errText(er)); } return; }
    if (t.dataset.rml != null) { if (confirm('Törlöd a linket?')) { it.links.splice(+t.dataset.rml, 1); drawLinks(); dirty = true; await flush(); } return; }
    if (t.dataset.rmi != null) {
      if (!confirm('Törlöd a képet?')) return;
      const [name] = it.images.splice(+t.dataset.rmi, 1);
      try { await N.deleteFile({ path: `${P.img}/${name}` }); } catch { /* nem végzetes */ }
      dirty = true; await flush(); await drawImgs(); return;
    }
    if (t.dataset.view != null) { viewImage(t.getAttribute('src')); return; }
    switch (t.dataset.act) {
      case 'addlink': await addLink(); break;
      case 'cam': pickingFile = true; f('camfile').click(); break;
      case 'gal': pickingFile = true; f('galfile').click(); break;
      case 'del':
        if (!confirm('Biztosan törlöd ezt a bejegyzést (a képeivel együtt)?')) return;
        dirty = false;
        deleted = true;
        await deleteItemFully(it);
        await m.close();
        toast('🗑 Törölve');
        break;
      default:
    }
  });
  f('newlink').addEventListener('keydown', e => { if (e.key === 'Enter') addLink(); });
  for (const k of ['camfile', 'galfile']) {
    f(k).onchange = async e => {
      const files = [...e.target.files];
      e.target.value = '';
      if (!files.length) return;
      toast('🖼 Képek mentése…');
      await flush();
      try { await addImages(it, files); } catch (er) { toast('❌ ' + errText(er), 4000); }
      await drawImgs();
    };
  }
}

/** Áthelyezéskor a képek titkosítása / visszafejtése, ha a zárolás eltér. */
async function moveItemImages(it, newPid) {
  const from = pageLocked(it.page_id), to = pageLocked(newPid);
  if (from === to) return;
  const out = [];
  for (const name of it.images) {
    const path = `${P.img}/${name}`;
    try {
      const bytes = await readBytes(path);
      if (to) { await writeBytes(path + '.enc', await SEC.encryptBytes(bytes)); out.push(name + '.enc'); }
      else { const plain = name.replace(/\.enc$/, ''); await writeBytes(`${P.img}/${plain}`, await SEC.decryptBytes(bytes)); out.push(plain); }
      await N.deleteFile({ path });
    } catch (e) { out.push(name); console.warn(e); }
  }
  it.images = out;
}

function viewImage(src) {
  const v = document.createElement('div');
  v.className = 'viewer';
  v.innerHTML = `<img src="${esc(src)}" alt="">`;
  const m = { el: v, close: () => { v.remove(); const i = modalStack.indexOf(m); if (i >= 0) modalStack.splice(i, 1); } };
  v.onclick = () => m.close();
  modalStack.push(m);
  document.body.appendChild(v);
}

// ── rendezés (▲▼ és húzás) ────────────────────────────────────────────────────
async function persistOrder(pid, ids) {
  await batch(ids.map((id, i) => ({ sql: 'UPDATE items SET sort = ? WHERE id = ? AND page_id = ?', params: [i + 1, id, pid] })));
}
function activeIds(sec) { return [...sec.querySelectorAll('[data-list=active] .row')].map(r => Number(r.dataset.id)); }

async function moveRow(sec, id, dir) {
  const pid = Number(sec.dataset.pid);
  const ids = activeIds(sec);
  const i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await persistOrder(pid, ids);
  await renderPage(sec, pageById(pid));
}

function startDrag(sec, row, ev) {
  const list = row.parentElement;
  const rows = [...list.children].filter(r => r.classList.contains('row'));
  const startY = ev.clientY;
  const h = row.getBoundingClientRect().height + 8;
  const from = rows.indexOf(row);
  let to = from;
  row.classList.add('drag');
  const handle = ev.target;
  handle.setPointerCapture(ev.pointerId);
  const onMove = e => {
    const dy = e.clientY - startY;
    row.style.transform = `translateY(${dy}px)`;
    to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)));
    rows.forEach((r, i) => {
      if (r === row) return;
      let shift = 0;
      if (from < to && i > from && i <= to) shift = -h;
      if (from > to && i < from && i >= to) shift = h;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  };
  const onUp = async () => {
    handle.removeEventListener('pointermove', onMove);
    handle.removeEventListener('pointerup', onUp);
    handle.removeEventListener('pointercancel', onUp);
    rows.forEach(r => { r.style.transform = ''; });
    row.classList.remove('drag');
    if (to !== from) {
      const ids = rows.map(r => Number(r.dataset.id));
      const [x] = ids.splice(from, 1);
      ids.splice(to, 0, x);
      await persistOrder(Number(sec.dataset.pid), ids);
      await renderPage(sec, pageById(Number(sec.dataset.pid)));
    }
  };
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onUp);
  handle.addEventListener('pointercancel', onUp);
}

// ── oldal-események ───────────────────────────────────────────────────────────
function bindPager() {
  const pager = $('pager');
  let st = null;
  pager.addEventListener('scroll', () => {
    clearTimeout(st);
    st = setTimeout(() => {
      const idx = Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth));
      if (idx !== curIdx) { curIdx = idx; renderTabs(); updateFab(); const tab = $('tabs').children[idx]; if (tab) tab.scrollIntoView({ inline: 'center', block: 'nearest' }); }
    }, 80);
  });
  $('tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) goTo(Number(t.dataset.idx)); });

  pager.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-act=drag]');
    if (!h) return;
    e.preventDefault();
    startDrag(h.closest('.page'), h.closest('.row'), e);
  });

  pager.addEventListener('click', async e => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const sec = t.closest('.page');
    const row = t.closest('[data-id]');
    const id = row ? Number(row.dataset.id) : null;
    const pid = sec && sec.dataset.pid ? Number(sec.dataset.pid) : null;
    try {
      switch (t.dataset.act) {
        case 'open': if (id) await openDetail(id); break;
        case 'chk': {
          const it = await getItem(id);
          if (it) { await toggleDone(it); await rerenderPageById(it.page_id); }
          break;
        }
        case 'cdmode': {
          const i = CD_MODES.indexOf(S.cd_mode);
          await setS({ cd_mode: CD_MODES[(i + 1) % CD_MODES.length] });
          toast(`Visszaszámláló: ${CD_LABEL[S.cd_mode]}`, 1200);
          await renderAll();
          break;
        }
        case 'sort':
          if (sortMode.has(pid)) sortMode.delete(pid); else sortMode.add(pid);
          updateFab();
          await renderPage(sec, pageById(pid));
          break;
        case 'up': await moveRow(sec, id, -1); break;
        case 'dn': await moveRow(sec, id, +1); break;
        case 'quick': await quickAdd(sec); break;
        case 'unlock': await unlockFlow(); break;
        case 'cleardone': {
          const items = (await pageItems(pid)).filter(it => it.done);
          if (!items.length || !confirm(`Törlöd a(z) ${items.length} kész bejegyzést (a képeikkel együtt)?`)) break;
          for (const it of items) await deleteItemFully(it);
          await renderPage(sec, pageById(pid));
          toast('🗑 Kész bejegyzések törölve');
          break;
        }
        default:
      }
    } catch (er) { toast('❌ ' + errText(er), 4000); }
  });
  pager.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.closest('.quick')) quickAdd(e.target.closest('.page'));
  });
}

async function quickAdd(sec) {
  const inp = sec.querySelector('.quick input');
  const title = inp.value.trim();
  if (!title) { inp.focus(); return; }
  const pid = Number(sec.dataset.pid);
  await newItem(pid, title);
  inp.value = '';
  await renderPage(sec, pageById(pid));
  const again = sec.querySelector('.quick input');
  if (again) again.focus();
}

$('fab').onclick = async () => {
  const p = pages[curIdx - 1];
  if (!p) return;
  const it = await newItem(p.id, '');
  await renderPage($('pager').children[curIdx], p);
  await openDetail(it.id);
  setTimeout(() => { const t = document.querySelector('.ov [data-f=title]'); if (t) t.focus(); }, 150);
};

// ── beállítások ───────────────────────────────────────────────────────────────
async function openSettings() {
  const ns = await notifState();
  const [lv, lu] = splitMinutes(num(S.def_lead, 1440));
  const [rv, ru] = splitMinutes(num(S.def_renotify, 120));
  const unitOpts = sel => ['min', 'hour', 'day'].map(u => `<option value="${u}"${u === sel ? ' selected' : ''}>${{ min: 'perc', hour: 'óra', day: 'nap' }[u]}</option>`).join('');
  const backups = await listBackups();
  const secReady = SEC.securityReady(S);
  const m = modal('⚙️ Beállítások', `
    <h3>⏰ Visszaszámláló</h3>
    <div class="fld"><label>Főoldalon látható bejegyzések</label><div class="hrow"><input type="number" min="1" max="100" data-f="cd_count" value="${esc(S.cd_count)}"><button data-save="cd_count">✔ Alkalmaz</button></div></div>
    <div class="fld"><label>Piros, ha kevesebb idő van hátra, mint (óra)</label><div class="hrow"><input type="number" min="0" data-f="red_hours" value="${esc(S.red_hours)}"><button data-save="red_hours">✔ Alkalmaz</button></div></div>
    <div class="sec"><h3>🔔 Alapértékek az új bejegyzésekhez</h3>
      <div class="fld"><label>Előre jelzés</label><div class="hrow"><input type="number" min="0" data-f="lv" value="${lv}"><select data-f="lu">${unitOpts(lu)}</select><button data-save="lead">✔ Alkalmaz</button></div></div>
      <div class="fld"><label>Újrajelzés, amíg ki nem pipálod (0 = nincs)</label><div class="hrow"><input type="number" min="0" data-f="rv" value="${rv}"><select data-f="ru">${unitOpts(ru)}</select><button data-save="renot">✔ Alkalmaz</button></div></div>
      <p class="hint">Csak azokra a bejegyzésekre hat, amelyeknél „alapérték” van bejelölve.</p></div>
    <div class="sec"><h3>📑 Oldalak</h3><div class="plist" data-plist></div><button data-act="newpage">➕ Új oldal</button></div>
    <div class="sec"><h3>🔒 Zárolás</h3>${secReady ? `
      <p class="hint">A zárt oldalak tartalma titkosítva van. A kulcsot a telefon biztonsági chipje őrzi, a 6 jegyű PIN nyitja.</p>
      <div class="hrow"><button data-act="lockall">🔒 Zárás most</button><button data-act="chpin">PIN módosítása</button><button data-act="recover">🔑 Helyreállító kóddal</button></div>`
    : '<p class="hint">Még nincs beállítva. Az első oldal zárolásakor kérem a PIN-t, és kapsz egy helyreállító kódot.</p>'}</div>
    <div class="sec"><h3>💾 Mentés</h3>
      <p class="hint">A mentések helye: ${esc(P.bak)}<br>(Ezt a mappát állítsd be az Autosyncben azonnali feltöltésre. Az élő adatbázis mappáját ne szinkronizáld.)</p>
      <div class="fld"><label>Megtartott mentések száma</label><div class="hrow"><input type="number" min="1" max="100" data-f="backup_keep" value="${esc(S.backup_keep)}"><button data-save="backup_keep">✔ Alkalmaz</button></div></div>
      <p class="hint">Utolsó mentés: ${+S.last_backup ? esc(fmtDateTime(+S.last_backup)) : 'még nincs'} · ${backups.length} mentés</p>
      <div class="hrow"><button data-act="backup">💾 Mentés most</button><button data-act="restore">↩ Visszaállítás mentésből</button></div></div>
    <div class="sec"><h3>🔔 Engedélyek</h3>
      <p class="hint">Értesítések: <b>${ns.display === 'granted' ? '✔ engedélyezve' : '✘ ' + esc(ns.display)}</b> · Pontos időzítés: <b>${ns.exact === 'granted' ? '✔' : '✘ ' + esc(ns.exact)}</b></p>
      <div class="hrow"><button data-act="perm">🔔 Engedélyek kérése</button><button data-act="appset">⚙ Az app Android-beállításai</button></div>
      <p class="hint">Xiaomi telefonon: az app beállításaiban az <b>Akkumulátor</b> legyen „Nincs korlátozás”, és az <b>Automatikus indítás</b> legyen bekapcsolva – különben a rendszer elnémíthatja az értesítéseket.</p></div>
    <div class="sec"><h3>ℹ️ Névjegy</h3><p class="hint">Norbi-Jegyzet v${VERSION}<br>Adatbázis: ${esc(P.db)}<br>Képek: ${esc(P.img)}</p></div>`);
  const f = k => mq(m, `[data-f=${k}]`);
  const drawPages = () => {
    mq(m, '[data-plist]').innerHTML = pages.map((p, i) => `<div class="pi" data-pid="${p.id}"><span class="pn">${esc(p.icon)} ${esc(p.name)}</span>
      <button data-pa="up"${i === 0 ? ' disabled' : ''}>▲</button><button data-pa="dn"${i === pages.length - 1 ? ' disabled' : ''}>▼</button>
      <button data-pa="ren">✏</button><button data-pa="lock">${p.locked ? '🔒' : '🔓'}</button><button data-pa="del">🗑</button></div>`).join('');
  };
  drawPages();
  m.el.addEventListener('click', async e => {
    const t = e.target.closest('[data-save],[data-act],[data-pa]');
    if (!t) return;
    try {
      if (t.dataset.save) {
        const k = t.dataset.save;
        if (k === 'lead') await setS({ def_lead: Math.max(0, num(f('lv').value, 0)) * UNIT_MIN[f('lu').value] });
        else if (k === 'renot') await setS({ def_renotify: Math.max(0, num(f('rv').value, 0)) * UNIT_MIN[f('ru').value] });
        else await setS({ [k]: String(Math.max(k === 'red_hours' ? 0 : 1, num(f(k).value, 1))) });
        toast('✔ Mentve');
        if (k === 'lead' || k === 'renot') await resyncAll();
        await renderAll();
        if (k === 'backup_keep') await pruneBackups();
        return;
      }
      if (t.dataset.pa) {
        const pid = Number(t.closest('.pi').dataset.pid);
        const p = pageById(pid);
        const i = pages.indexOf(p);
        switch (t.dataset.pa) {
          case 'up': case 'dn': {
            const j = i + (t.dataset.pa === 'up' ? -1 : 1);
            [pages[i], pages[j]] = [pages[j], pages[i]];
            await batch(pages.map((pg, k) => ({ sql: 'UPDATE pages SET sort = ? WHERE id = ?', params: [k + 1, pg.id] })));
            break;
          }
          case 'ren': await editPage(p); break;
          case 'lock': await setPageLocked(p, !p.locked); break;
          case 'del': {
            const cnt = await qVal('SELECT COUNT(*) FROM items WHERE page_id = ?', [pid]);
            if (!confirm(`Törlöd a(z) „${p.name}” oldalt${cnt ? ` és a rajta lévő ${cnt} bejegyzést (képekkel együtt)` : ''}? Ez nem vonható vissza.`)) return;
            if (p.locked && !(await unlockFlow())) return;
            for (const it of await pageItems(pid)) await deleteItemFully(it);
            await run('DELETE FROM pages WHERE id = ?', [pid]);
            toast('🗑 Oldal törölve');
            break;
          }
          default:
        }
        await loadPages(); drawPages(); await renderAll();
        return;
      }
      switch (t.dataset.act) {
        case 'newpage': await editPage(null); await loadPages(); drawPages(); await renderAll(); break;
        case 'lockall': SEC.lockSession(); await renderAll(); toast('🔒 Zárt oldalak lezárva'); break;
        case 'chpin': {
          const o = await askPin('Jelenlegi PIN'); if (!o) break;
          const n1 = await askPin('Új PIN'); if (!n1) break;
          const n2 = await askPin('Új PIN még egyszer'); if (!n2) break;
          if (n1 !== n2) { toast('❌ A két PIN nem egyezik'); break; }
          toast((await SEC.changePin(o, n1, S, setS)) ? '✔ PIN módosítva' : '❌ Hibás jelenlegi PIN');
          break;
        }
        case 'recover': await m.close(); await recoverFlow(); break;
        case 'backup': await doBackup(true); await m.close(); await openSettings(); break;
        case 'restore': await m.close(); await restoreFlow(); break;
        case 'perm': await askPermissions(); await m.close(); await openSettings(); break;
        case 'appset': await N.openAppDetails(); break;
        default:
      }
    } catch (er) { toast('❌ ' + errText(er), 4000); }
  });
}

function editPage(p) {
  return new Promise(resolve => {
    const m = modal(p ? '✏ Oldal átnevezése' : '➕ Új oldal', `<div class="fld"><label>Ikon (emoji, nem kötelező)</label><input data-f="icon" value="${esc(p ? p.icon : '')}" maxlength="8" style="width:90px"></div>
      <div class="fld"><label>Név</label><input data-f="name" value="${esc(p ? p.name : '')}"></div>`,
    { footer: '<button class="pri" data-act="ok">Mentés</button>', onClose: () => resolve() });
    mq(m, '[data-act=ok]').onclick = async () => {
      const name = mq(m, '[data-f=name]').value.trim();
      const icon = mq(m, '[data-f=icon]').value.trim();
      if (!name) { toast('Adj meg egy nevet'); return; }
      const now = Date.now();
      if (p) await run('UPDATE pages SET name = ?, icon = ?, updated = ? WHERE id = ?', [name, icon, now, p.id]);
      else {
        const mx = num(await qVal('SELECT MAX(sort) FROM pages'), 0);
        await run('INSERT INTO pages (name, icon, sort, locked, created, updated) VALUES (?, ?, ?, 0, ?, ?)', [name, icon, mx + 1, now, now]);
      }
      m.close();
    };
    setTimeout(() => mq(m, '[data-f=name]').focus(), 100);
  });
}

// ── mentés, visszaállítás ─────────────────────────────────────────────────────
const BAK_RE = /^jegyzet_\d{4}-\d{2}-\d{2}_\d{4}(_\d+)?\.db$/;
async function listBackups() {
  try {
    const r = await N.listFiles({ dir: P.bak });
    return r.files.filter(x => BAK_RE.test(x.name)).sort((a, b) => (a.name < b.name ? 1 : -1));
  } catch { return []; }
}
async function doBackup(manual = false) {
  await N.mkdirs({ path: P.bak });
  let name = `jegyzet_${fmtStamp()}.db`;
  for (let i = 2; (await N.checkPath({ path: `${P.bak}/${name}` })).exists; i++) name = `jegyzet_${fmtStamp()}_${i}.db`;
  const path = `${P.bak}/${name}`;
  try {
    await exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
  } catch (e) {
    await N.copyFile({ src: P.db, dst: path });
  }
  await setS({ last_backup: String(Date.now()) });
  await pruneBackups();
  if (manual) toast(`💾 Mentve: ${name}`, 3000);
  return name;
}
async function pruneBackups() {
  const keep = Math.max(1, num(S.backup_keep, 7));
  const list = await listBackups();
  for (const b of list.slice(keep)) { try { await N.deleteFile({ path: `${P.bak}/${b.name}` }); } catch { /* nem végzetes */ } }
}
async function autoBackup() {
  if (Date.now() - num(S.last_backup, 0) >= 24 * HOUR) {
    try { await doBackup(false); } catch (e) { console.warn('Automatikus mentés:', e); }
  }
}
async function restoreFlow() {
  const list = await listBackups();
  if (!list.length) { toast('Nincs mentés'); return; }
  const m = modal('↩ Visszaállítás mentésből', `<p class="hint">Válaszd ki a mentést. Előtte a mostani állapotról is készül egy mentés.</p>
    ${list.map(b => `<div class="link"><span style="flex:1">${esc(b.name)}<br><span class="hint">${(b.size / 1024).toFixed(0)} KB</span></span><button data-name="${esc(b.name)}">Visszaállítás</button></div>`).join('')}`);
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-name]');
    if (!b) return;
    if (!confirm(`Visszaállítod ezt: ${b.dataset.name}? A mostani adatok helyére a mentés kerül.`)) return;
    try {
      await doBackup(false);
      await N.closeDb();
      dbOpen = false;
      await N.copyFile({ src: `${P.bak}/${b.dataset.name}`, dst: P.db, overwrite: true });
      SEC.lockSession();
      await openDb();
      await resyncAll();
      await m.close();
      await renderAll();
      toast('↩ Visszaállítva', 3000);
    } catch (er) {
      toast('❌ ' + errText(er), 5000);
      if (!dbOpen) { try { await openDb(); await renderAll(); } catch { /* nincs mit tenni */ } }
    }
  });
}

// ── megosztás fogadása ────────────────────────────────────────────────────────
async function handleShared(d) {
  if (!d || (!d.text && !(d.files && d.files.length))) return;
  const urls = extractUrls(d.text);
  let rest = String(d.text || '');
  urls.forEach(u => { rest = rest.replace(u, ''); });
  rest = rest.trim();
  const files = d.files || [];
  const guessTitle = (d.subject || rest.split('\n')[0].slice(0, 80) || (urls[0] ? urls[0].replace(/^https?:\/\/(www\.)?/, '').slice(0, 60) : '') || (files.length ? 'Kép' : '')).trim();
  const avail = pages.filter(p => !p.locked || SEC.isUnlocked());
  const m = modal('📥 Megosztás érkezett', `
    <p class="hint">${urls.length ? `🔗 ${urls.length} link · ` : ''}${rest ? '📝 szöveg · ' : ''}${files.length ? `🖼 ${files.length} kép` : ''}</p>
    ${urls.map(u => `<div class="link"><span style="flex:1;overflow-wrap:anywhere">${esc(u)}</span></div>`).join('')}
    <div class="fld"><label>Oldal</label><select data-f="page">${avail.map(p => `<option value="${p.id}"${pages[curIdx - 1] && pages[curIdx - 1].id === p.id ? ' selected' : ''}>${esc(p.icon)} ${esc(p.name)}</option>`).join('')}</select></div>
    <div class="fld"><label><input type="radio" name="sh" value="new" checked> Új bejegyzés</label>
      <input data-f="title" value="${esc(guessTitle)}" placeholder="Cím"></div>
    <div class="fld"><label><input type="radio" name="sh" value="old"> Meglévőhöz</label><select data-f="item"></select></div>`,
  { footer: '<button class="pri" data-act="save">Mentés</button>', onClose: async () => { for (const p of files) { try { await N.deleteFile({ path: p }); } catch { /* nem végzetes */ } } } });
  const f = k => mq(m, `[data-f=${k}]`);
  const fillItems = async () => {
    const items = (await pageItems(Number(f('page').value))).filter(it => !it.done);
    f('item').innerHTML = items.map(it => `<option value="${it.id}">${esc(it.title || '(cím nélkül)')}</option>`).join('') || '<option value="">(nincs bejegyzés)</option>';
  };
  f('page').onchange = fillItems;
  f('item').onfocus = () => { m.el.querySelector('input[value=old]').checked = true; };
  await fillItems();
  mq(m, '[data-act=save]').onclick = async () => {
    try {
      const pid = Number(f('page').value);
      const mode = m.el.querySelector('input[name=sh]:checked').value;
      let it;
      if (mode === 'old' && f('item').value) it = await getItem(Number(f('item').value));
      else it = await newItem(pid, f('title').value.trim());
      urls.forEach(u => { if (!it.links.some(l => l.url === u)) it.links.push({ url: u }); });
      if (rest && rest !== it.title) it.note = it.note ? `${it.note}\n\n${rest}` : rest;
      await saveItem(it);
      if (files.length) {
        toast('🖼 Képek mentése…');
        const blobs = [];
        for (const p of files) blobs.push(new Blob([await readBytes(p)]));
        await addImages(it, blobs);
      }
      await m.close();
      await renderAll();
      const idx = pages.findIndex(p => p.id === it.page_id);
      if (idx >= 0) goTo(idx + 1);
      toast('✔ Mentve');
    } catch (er) { toast('❌ ' + errText(er), 4000); }
  };
}

// ── értesítésből érkező műveletek ─────────────────────────────────────────────
let pendingAction = null;
let pickingFile = false;        // kamera/galéria választó nyitva: ne zárjunk le, ne csukjuk be a részleteket
let lockedOnPause = false;
let lastResync = 0;
async function onNotifAction(actionId, itemId) {
  if (!dbOpen) { pendingAction = [actionId, itemId]; return; }
  try {
    if (actionId === 'done') { await markDoneById(itemId); toast('✔ Kipipálva'); }
    else await openDetail(itemId);
  } catch (e) { toast('❌ ' + errText(e)); }
}

// ── indítás ───────────────────────────────────────────────────────────────────
async function start() {
  $('ver').textContent = ' v' + VERSION;
  const info = await N.info();
  const dir = `${info.root}/Norbi/Jegyzet`;
  P = { dir, db: `${dir}/jegyzet.db`, img: `${dir}/Kepek`, bak: `${dir}/Mentes` };
  if (!info.granted) {
    $('perm').style.display = 'block';
    $('tabs').style.display = 'none';
    $('pager').style.display = 'none';
    $('fab').style.display = 'none';
    return false;
  }
  $('perm').style.display = 'none';
  $('tabs').style.display = '';
  $('pager').style.display = '';
  await N.mkdirs({ path: P.img });
  await openDb();
  await renderAll();
  goTo(0, false);
  await initNotifications(onNotifAction);
  lastResync = Date.now();
  await resyncAll();
  await autoBackup();
  if (pendingAction) { const [a, id] = pendingAction; pendingAction = null; await onNotifAction(a, id); }
  try { await handleShared(await N.getShared()); } catch (e) { console.warn(e); }
  return true;
}

$('perm-btn').onclick = () => N.openSettings();
$('btn-settings').onclick = () => { if (dbOpen) openSettings(); };

N.addListener('shared', d => { if (dbOpen) handleShared(d); });

App.addListener('pause', () => {
  lockedOnPause = false;
  if (pickingFile) return;
  if (SEC.isUnlocked()) { SEC.lockSession(); lockedOnPause = true; }
});
App.addListener('resume', async () => {
  try {
    if (!dbOpen) { await start(); return; }
    if (pickingFile) { pickingFile = false; return; }
    if (lockedOnPause) {
      // a zárt oldalak tartalma eltűnik a képernyőről (a nyitott részletek is bezárulnak)
      lockedOnPause = false;
      while (modalStack.length) await modalStack[modalStack.length - 1].close();
      freeBlobs();
    }
    await renderAll();
    if (Date.now() - lastResync > 10 * 60e3) { lastResync = Date.now(); await resyncAll(); }
    await autoBackup();
  } catch (e) { toast('❌ ' + errText(e)); }
});
App.addListener('backButton', async () => {
  if (modalStack.length) { await modalStack[modalStack.length - 1].close(); return; }
  if (curIdx !== 0) { goTo(0); return; }
  App.minimizeApp();
});

start().catch(e => { toast('❌ ' + errText(e), 6000); console.error(e); });
bindPager();
