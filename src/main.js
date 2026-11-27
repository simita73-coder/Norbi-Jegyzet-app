// Norbi-Jegyzet – fő program (v1.1)
// Szerkezet: 📁 Oldal → 📄 Bejegyzés → ▫️ Sor (legfeljebb 3 szint).
import { App } from '@capacitor/app';
import { N, q, qVal, run, batch, exec, fileSrc } from './native.js';
import {
  $, esc, fmtDateTime, fmtStamp, toDateInput, toTimeInput, fromInputs, stepRecur, nextDue, RECUR_LABEL,
  CD_MODES, CD_LABEL, countdownText, urgencyClass, fmtMinutes, fmtEvery, splitMinutes, UNIT_MIN, uid, extractUrls, HOUR,
} from './util.js';
import * as SEC from './crypto.js';
import { initNotifications, rescheduleAll, rescheduleItem, cancelItem, notifState, askPermissions } from './notif.js';

const VERSION = '1.4';

// ── állapot ───────────────────────────────────────────────────────────────────
let P = {};                    // útvonalak
let S = {};                    // beállítások (settings tábla)
let pages = [];                // [{id,name,icon,sort,locked}]
const sortMode = new Set();    // mely oldalakon van bekapcsolva a rendezés
const expanded = new Set();    // mely bejegyzések sorai vannak lenyitva
let anyLocked = false;         // van-e zárt bejegyzés (a felső 🔒 gombhoz)
let curIdx = 0;                // aktuális oldal (0 = ⏰)
let dbOpen = false;
const modalStack = [];         // nyitott modálok (Android vissza gombhoz)
const blobUrls = new Set();

const DEFAULTS = {
  cd_count: '5', red_hours: '24', def_lead: '1440', def_renotify: '120', backup_keep: '7',
  cd_mode: 'mix', last_backup: '0', tab_h: '46', img_cols: '3', hold_sec: '2', lock_min: '10',
};
const DEFAULT_PAGES = [['✅', 'Tenni'], ['🛒', 'Venni'], ['🗂', 'Adataim'], ['🎂', 'Szülinap']];

const KINDS = {
  '': { icon: '📝', name: 'Bejegyzés', first: 'note' },
  img: { icon: '🖼', name: 'Képgyűjtemény', first: 'imgs' },
  link: { icon: '🔗', name: 'Linkgyűjtemény', first: 'links' },
  list: { icon: '☑', name: 'Lista', first: 'rows' },
};
const SECTIONS = {
  time: '⏰ Időzítés', note: '📝 Jegyzet', links: '🔗 Linkek', imgs: '🖼 Képek', rows: '▫️ Sorok', colors: '🎨 Színek',
};
// Színpaletta: soronként világos / alap (a v1.1-es színek) / sötét árnyalat, színenként oszlopban
const COLOR_ROWS = [
  ['#ef9a9a', '#ffcc80', '#fff59d', '#e6ee9c', '#a5d6a7', '#80cbc4', '#80deea', '#90caf9', '#9fa8da', '#ce93d8', '#f48fb1', '#bcaaa4', '#eeeeee'],
  ['#ef5350', '#ff9800', '#fdd835', '#d4e157', '#66bb6a', '#26a69a', '#26c6da', '#42a5f5', '#7986cb', '#ab47bc', '#ec407a', '#a1887f', '#bdbdbd'],
  ['#c62828', '#e65100', '#f9a825', '#9e9d24', '#2e7d32', '#00695c', '#00838f', '#1565c0', '#303f9f', '#6a1b9a', '#ad1457', '#5d4037', '#757575'],
];
const normHex = v => {
  let h = String(v || '').trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(h)) h = h.split('').map(c => c + c).join('');
  return /^[0-9a-f]{6}$/.test(h) ? '#' + h : '';
};
const ICONS = ('✅ 📝 🛒 🗂 🎂 ⏰ 📅 📞 📱 💻 🖥 💳 💰 🧾 🏦 🏠 🔑 🚗 🚚 ⛽ 🛠 🔧 ⚡ 💡 🔥 💧 🩺 💊 🏥 🦷 👓 🍎 🍞 🥛 🍳 ☕ 🎁 🎉 ❤️ 👨‍👩‍👧 👶 🐶 🐱 🌱 🌳 ✈️ 🏖 🗺 📷 🖼 🎵 🎬 📚 🎓 💼 📦 📄 📁 🔗 🌐 ⭐ ❗ ❓ 🔒 🏆 🎯 🧠 ⚙️ 🧹 👕 🎮')
  .split(' ').filter(Boolean);

const ICOLS = 'id, page_id, title, note, links, images, enc, due_at, lead_min, renotify_min, recur, recur_n, anchor_day, ' +
  'done, done_at, parked_until, sort, created, updated, parent_id, kind, shown, fg, bd, lk';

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
const pageLabel = p => (p ? `${p.icon} ${p.name}`.trim() : '');
const safeColor = c => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '');
function applyCssVars() {
  document.documentElement.style.setProperty('--tab-h', Math.max(28, num(S.tab_h, 46)) + 'px');
  document.documentElement.style.setProperty('--hold', Math.max(0.3, num(S.hold_sec, 2)) + 's');
  document.documentElement.style.setProperty('--img-cols', String(Math.max(1, Math.min(6, num(S.img_cols, 3)))));
}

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
  dbOpen = true;
  await loadSettings();
  // v1.1: sorok (parent_id), típus (kind), megnyitott részek (shown), színek (fg, bd)
  const have = (await q('PRAGMA table_info(items)')).map(r => r[1]);
  const add = [['parent_id', 'INTEGER'], ['kind', "TEXT DEFAULT ''"], ['shown', "TEXT DEFAULT ''"], ['fg', "TEXT DEFAULT ''"], ['bd', "TEXT DEFAULT ''"]]
    .filter(([n]) => !have.includes(n));
  if (add.length) {
    if (num(await qVal('SELECT COUNT(*) FROM items'), 0) > 0) {
      try { await doBackup(false); } catch (e) { console.warn('Frissítés előtti mentés:', e); }
    }
    for (const [n, d] of add) await exec(`ALTER TABLE items ADD COLUMN ${n} ${d}`);
  }
  // v1.2: oldalszínek
  const haveP = (await q('PRAGMA table_info(pages)')).map(r => r[1]);
  for (const n of ['fg', 'bd']) if (!haveP.includes(n)) await exec(`ALTER TABLE pages ADD COLUMN ${n} TEXT DEFAULT ''`);
  // v1.4: zárolás bejegyzésenként (lk); a sorok a bejegyzésük zárolását követik
  if (!(await q('PRAGMA table_info(items)')).some(r => r[1] === 'lk')) await exec('ALTER TABLE items ADD COLUMN lk INTEGER DEFAULT 0');
  if (num(await qVal('SELECT COUNT(*) FROM pages WHERE locked = 1'), 0) > 0) {
    // a régi zárt oldalak tartalma titkosítva marad, amíg egyszer meg nem adod a PIN-t – utána nyitott lesz
    try { await doBackup(false); } catch (e) { console.warn('Frissítés előtti mentés:', e); }
    await exec('UPDATE items SET lk = 1 WHERE page_id IN (SELECT id FROM pages WHERE locked = 1)');
    await exec('UPDATE pages SET locked = 0');
    await setS({ mig_unlock: '1' });
  }
  await exec('CREATE INDEX IF NOT EXISTS idx_items_page ON items(page_id, done, sort)');
  await exec('CREATE INDEX IF NOT EXISTS idx_items_due ON items(due_at)');
  await exec('CREATE INDEX IF NOT EXISTS idx_items_parent ON items(parent_id)');
  if (!(await qVal('SELECT COUNT(*) FROM pages'))) {
    const now = Date.now();
    await batch(DEFAULT_PAGES.map(([icon, name], i) => ({
      sql: 'INSERT INTO pages (name, icon, sort, locked, created, updated) VALUES (?, ?, ?, 0, ?, ?)', params: [name, icon, i + 1, now, now],
    })));
  }
  await loadPages();
  applyCssVars();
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
  pages = (await q('SELECT id, name, icon, sort, locked, fg, bd FROM pages ORDER BY sort, id'))
    .map(r => ({ id: r[0], name: r[1], icon: r[2] || '', sort: r[3], locked: !!r[4], fg: r[5] || '', bd: r[6] || '' }));
}

function rowToItem(r) {
  const [id, page_id, title, note, links, images, enc, due_at, lead_min, renotify_min, recur, recur_n, anchor_day,
    done, done_at, parked_until, sort, created, updated, parent_id, kind, shown, fg, bd, lk] = r;
  let L = [], I = [], SH = [];
  try { L = JSON.parse(links || '[]'); } catch { L = []; }
  try { I = JSON.parse(images || '[]'); } catch { I = []; }
  try { SH = shown ? JSON.parse(shown) : []; } catch { SH = []; }
  return { id, page_id, title: title || '', note: note || '', links: normLinks(L), images: I, enc: enc || '', due: due_at || null,
    lead_min, renotify_min, recur: recur || '', recur_n: recur_n || 1, anchor_day, done: !!done, done_at, parked_until, sort: sort || 0,
    created, updated, parent_id: parent_id || null, kind: kind || '', shown: Array.isArray(SH) ? SH : [], fg: fg || '', bd: bd || '', lk: !!lk };
}
const normLinks = L => (Array.isArray(L) ? L : []).map(l => (typeof l === 'string' ? { url: l, name: '' } : { url: l.url || '', name: l.name || '' })).filter(l => l.url);

/**
 * Zárt bejegyzés (vagy zárt bejegyzés sora) visszafejtése, ha fel van oldva.
 * Feloldás nélkül csak a nyílt cím látszik (bejegyzésnél mindig, sornál ha időzített) – it.hidden = true.
 */
async function openItem(it) {
  if (!it.enc) return it;
  if (!SEC.isUnlocked()) { it.hidden = true; if (!it.title) it.title = '🔒 Zárt bejegyzés'; return it; }
  try {
    const d = await SEC.decryptJSON(it.enc);
    Object.assign(it, { title: d.title || it.title || '', note: d.note || '', links: normLinks(d.links || []), images: d.images || [] });
  } catch (e) { it.hidden = true; it.title = '⚠ Nem visszafejthető'; }
  return it;
}
async function openAll(rows) { const out = []; for (const r of rows) out.push(await openItem(rowToItem(r))); return out; }

async function getItem(id) {
  const r = await q(`SELECT ${ICOLS} FROM items WHERE id = ?`, [id]);
  return r.length ? openItem(rowToItem(r[0])) : null;
}
async function pageItems(pid) { return openAll(await q(`SELECT ${ICOLS} FROM items WHERE page_id = ? AND parent_id IS NULL ORDER BY sort, id DESC`, [pid])); }
async function rowsOf(parentId) { return openAll(await q(`SELECT ${ICOLS} FROM items WHERE parent_id = ? ORDER BY sort, id`, [parentId])); }
async function allPageItems(pid) { return openAll(await q(`SELECT ${ICOLS} FROM items WHERE page_id = ?`, [pid])); }
async function rowCounts(pid) {
  const m = new Map();
  for (const [p, n, d] of await q('SELECT parent_id, COUNT(*), SUM(done) FROM items WHERE page_id = ? AND parent_id IS NOT NULL GROUP BY parent_id', [pid])) m.set(p, { n, done: d || 0 });
  return m;
}

/**
 * Mentés. Zárt bejegyzésnél (és a sorainál) a jegyzet, linkek, képek és a cím titkosítva kerül az `enc` mezőbe;
 * nyíltan csak a bejegyzés címe, illetve az időzített sor címe marad (a ⏰ oldalhoz és az értesítéshez).
 */
async function saveItem(it) {
  const now = Date.now();
  if (it.hidden) {                                   // nincs feloldva: csak a nem titkos mezők változhatnak
    await run(`UPDATE items SET page_id=?, due_at=?, lead_min=?, renotify_min=?, recur=?, recur_n=?, anchor_day=?, done=?, done_at=?,
        parked_until=?, sort=?, updated=?, parent_id=?, fg=?, bd=? WHERE id=?`,
    [it.page_id, it.due, it.lead_min, it.renotify_min, it.recur, it.recur_n, it.anchor_day, it.done ? 1 : 0, it.done_at,
      it.parked_until, it.sort, now, it.parent_id, safeColor(it.fg), safeColor(it.bd), it.id]);
    return;
  }
  let title = it.title, note = it.note, links = JSON.stringify(it.links || []), images = JSON.stringify(it.images || []), enc = '';
  if (it.lk) {
    enc = await SEC.encryptJSON({ title: it.title, note: it.note, links: it.links || [], images: it.images || [] });
    title = it.parent_id ? (it.due ? it.title : '') : it.title;
    note = ''; links = '[]'; images = '[]';
  }
  await run(`UPDATE items SET page_id=?, title=?, note=?, links=?, images=?, enc=?, due_at=?, lead_min=?, renotify_min=?,
      recur=?, recur_n=?, anchor_day=?, done=?, done_at=?, parked_until=?, sort=?, updated=?, parent_id=?, kind=?, shown=?, fg=?, bd=?, lk=? WHERE id=?`,
  [it.page_id, title, note, links, images, enc, it.due, it.lead_min, it.renotify_min, it.recur, it.recur_n, it.anchor_day,
    it.done ? 1 : 0, it.done_at, it.parked_until, it.sort, now, it.parent_id, it.kind || '', JSON.stringify(it.shown || []),
    safeColor(it.fg), safeColor(it.bd), it.lk ? 1 : 0, it.id]);
}

async function newItem(pid, title, { parent = null, kind = '', shown = [] } = {}) {
  const now = Date.now();
  let sort;
  if (parent) sort = num(await qVal('SELECT MAX(sort) FROM items WHERE parent_id = ?', [parent]), 0) + 1;      // sor: a végére
  else sort = num(await qVal('SELECT MIN(sort) FROM items WHERE page_id = ? AND parent_id IS NULL', [pid]), 1) - 1;   // bejegyzés: felülre
  const lk = parent ? num(await qVal('SELECT lk FROM items WHERE id = ?', [parent]), 0) : 0;   // a sor a bejegyzés zárolását követi
  if (lk && !SEC.isUnlocked()) throw new Error('Zárt bejegyzés – előbb oldd fel (🔒)');
  const r = await run('INSERT INTO items (page_id, title, sort, created, updated, parent_id, kind, lk) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [pid, '', sort, now, now, parent, kind, lk]);
  const it = await getItem(r.id);
  it.title = title;
  it.kind = kind;
  it.shown = shown;
  await saveItem(it);
  return it;
}

async function parentTitle(it) {
  if (!it.parent_id) return '';
  const p = await getItem(it.parent_id);
  return p ? p.title : '';
}
async function notifInfo(it) {
  const p = pageById(it.page_id);
  const pt = await parentTitle(it);
  return { id: it.id, due: it.due, lead: lead(it), renotify: renot(it), done: it.done, title: pt ? `${pt} › ${it.title}` : it.title, note: it.note,
    pageName: pageLabel(p), lockedHidden: false };
}
async function resyncAll() {
  const items = (await q(`SELECT ${ICOLS} FROM items WHERE due_at IS NOT NULL AND done = 0`)).map(rowToItem);   // zárt bejegyzés: csak a nyílt cím kell
  const pids = [...new Set(items.filter(i => i.parent_id).map(i => i.parent_id))];
  const titles = new Map();
  for (let i = 0; i < pids.length; i += 500) {
    const chunk = pids.slice(i, i + 500);
    for (const [id, t] of await q(`SELECT id, title FROM items WHERE id IN (${chunk.map(() => '?').join(',')})`, chunk)) titles.set(id, t);
  }
  return rescheduleAll(items.map(it => {
    const p = pageById(it.page_id);
    const pt = titles.get(it.parent_id);
    return { id: it.id, due: it.due, lead: lead(it), renotify: renot(it), done: false, title: pt ? `${pt} › ${it.title}` : it.title,
      note: it.note, pageName: pageLabel(p), lockedHidden: false };
  }));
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
  if (it.done) await cancelItem(it.id); else await rescheduleItem(await notifInfo(it));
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
const recText = it => (it.recur ? ` · ↻ ${it.recur === 'ndays' ? `${it.recur_n} naponta` : RECUR_LABEL[it.recur]}` : '');
const colorStyle = it => [safeColor(it.bd) ? `border-color:${it.bd};border-width:2px` : '', ''].filter(Boolean).join(';');
const fgStyle = it => (safeColor(it.fg) ? ` style="color:${it.fg}"` : '');
const pgStyle = p => (p ? [safeColor(p.bd) ? `border-color:${p.bd};border-width:2px` : '', safeColor(p.fg) ? `color:${p.fg}` : ''].filter(Boolean).join(';') : '');
/** Egyetlen színválasztó (keret és betű ugyanaz): paletta + hexa kód mező. A gombok: data-col="#rrggbb" / "" */
const colorPicker = cur => {
  const sw = c => `<button class="sw${(cur || '') === c ? ' on' : ''}" data-col="${c}" style="${c ? `background:${c}` : ''}">${c ? '' : '∅'}</button>`;
  return `<div class="sws grid">${COLOR_ROWS.map(r => r.map(sw).join('')).join('')}</div>
    <div class="sws" style="margin-top:6px">${sw('')}<span class="hint" style="align-self:center">alap</span>${sw('#ffffff')}<span class="hint" style="align-self:center">fehér</span></div>
    <div class="hrow" style="margin-top:8px"><input data-f="hex" placeholder="#3fa7d6" value="${esc(cur || '')}" autocapitalize="off" spellcheck="false" style="width:130px;font-family:monospace">
      <span class="sw" style="${cur ? `background:${cur}` : ''};pointer-events:none"></span><button data-act="hex">✔ Alkalmaz</button></div>`;
};

function dueLine(it) {
  if (!it.due) return '';
  const parked = isParked(it);
  return parked ? `<div class="sub">${cdHtml(it)}${recText(it)}</div>`
    : `<div class="sub">${it.done ? '' : cdHtml(it) + ' · '}${esc(fmtDateTime(it.due, false))}${recText(it)}</div>`;
}

function extraLine(it, rc) {
  const parts = [];
  if (it.kind === 'img' && it.images.length) {
    const plain = it.images.filter(n => !n.endsWith('.enc')).slice(0, 4);
    if (plain.length) return `<div class="thumbs">${plain.map(n => `<img class="th" loading="lazy" src="${esc(fileSrc(`${P.img}/${n}`))}" alt="">`).join('')}${it.images.length > plain.length ? `<span class="chip">+${it.images.length - plain.length}</span>` : ''}</div>`;
    parts.push(`🖼 ${it.images.length} kép`);
  } else if (it.kind === 'link' && it.links.length) {
    parts.push(`🔗 ${it.links.length} link`);
  } else {
    if (it.note) parts.push('📝');
    if (it.links.length) parts.push('🔗' + (it.links.length > 1 ? it.links.length : ''));
    if (it.images.length) parts.push('🖼' + (it.images.length > 1 ? it.images.length : ''));
  }
  return parts.length ? `<div class="ic">${parts.join(' ')}</div>` : '';
}

/** Egy bejegyzés vagy sor a listában. o: {sorting, rc (sorok száma), sub (ez egy sor)} */
function rowHtml(it, o = {}) {
  const parked = isParked(it);
  const canSort = o.sorting && !it.done && !parked;
  const rc = o.rc;
  const n = rc ? rc.n : 0;
  const exp = !o.sub && (n || it.kind === 'list' || expanded.has(it.id)) ? `<button class="exp" data-act="exp">${expanded.has(it.id) ? '▾' : '▸'} ${n} sor${rc && rc.done ? ` (${rc.done} kész)` : ''}</button>` : '';
  return `<div class="row${o.sub ? ' sub' : ''}${it.done ? ' done' : ''}${parked ? ' parked' : ''}" data-id="${it.id}"${it.lk ? ' data-lk="1"' : ''} style="${colorStyle(it)}">
    <button class="chk" data-act="chk">✓</button>
    <div class="body" data-act="${o.sub ? 'open' : 'tap'}"><div class="t"${fgStyle(it)}>${o.sub ? '' : (KINDS[it.kind] && it.kind ? KINDS[it.kind].icon + ' ' : '')}${esc(it.title || '(üres)')}${!o.sub && it.lk ? ' <span class="lkm">🔒</span>' : ''}</div>${dueLine(it)}${extraLine(it, rc)}${exp}</div>
    ${o.sub && !o.sorting ? '<button class="ghost dots" data-act="open">⋮</button>' : ''}
    ${o.sorting && !it.done ? `<div class="mv">${canSort ? '<button data-act="up">▲</button><span class="handle" data-act="drag">☰</span><button data-act="dn">▼</button>' : ''}<button data-act="move">⇄</button></div>` : ''}
  </div>`;
}

function splitItems(items, now = Date.now()) {
  const active = [], parked = [], done = [];
  for (const it of items) (it.done ? done : isParked(it, now) ? parked : active).push(it);
  parked.sort((a, b) => a.due - b.due);
  done.sort((a, b) => (b.done_at || 0) - (a.done_at || 0));
  return { active, parked, done };
}

async function subsHtml(parent, sorting) {
  const rows = await rowsOf(parent.id);
  const { active, parked, done } = splitItems(rows);
  return `<div class="subs" data-parent="${parent.id}">
    <div class="list" data-list="rows" data-parent="${parent.id}">${active.map(r => rowHtml(r, { sorting, sub: true })).join('')}</div>
    ${[...parked, ...done].length ? `<div class="list">${[...parked, ...done].map(r => rowHtml(r, { sorting, sub: true })).join('')}</div>` : ''}
    <div class="addrow"><textarea rows="1" placeholder="Új sor…"></textarea><button data-act="addrow">＋</button></div>
  </div>`;
}

async function renderPage(sec, p) {
  sec.innerHTML = '';
  const sorting = sortMode.has(p.id);
  const items = await pageItems(p.id);
  const rcs = await rowCounts(p.id);
  const { active, parked, done } = splitItems(items);
  const block = async (it) => {
    const rc = rcs.get(it.id);
    let h = rowHtml(it, { sorting, rc });
    if (expanded.has(it.id) && !it.hidden) h += await subsHtml(it, sorting);
    return `<div class="blk">${h}</div>`;
  };
  const many = async list => { let h = ''; for (const it of list) h += await block(it); return h; };
  sec.classList.toggle('sorting', sorting);
  sec.innerHTML = `<div class="ph"${safeColor(p.bd) ? ` style="border-bottom:3px solid ${p.bd};padding-bottom:6px"` : ''}><span class="pt"${fgStyle(p)}>${esc(pageLabel(p))}</span>
      <span class="switch${sorting ? ' on' : ''}" data-act="sort">↕ Rendezés: ${sorting ? 'BE' : 'KI'}</span></div>
    <div class="quick"><input placeholder="Új bejegyzés…" enterkeyhint="done"><button data-act="quick">＋</button></div>
    <div class="list" data-list="items">${(await many(active)) || '<div class="empty">Nincs bejegyzés. Írj fent egyet, vagy nyomd meg a ＋ gombot.</div>'}</div>
    ${parked.length ? `<div class="sep">Kész ebben a körben (ismétlődő)</div><div class="list">${await many(parked)}</div>` : ''}
    ${done.length ? `<div class="sep">Kész <button class="ghost" data-act="cleardone" style="font-size:12px;padding:2px 6px;color:var(--txt3)">🗑 készek törlése</button></div><div class="list">${await many(done)}</div>` : ''}`;
}

async function renderHome(sec) {
  const n = Math.max(1, num(S.cd_count, 5));
  const items = await openAll(await q(`SELECT ${ICOLS} FROM items WHERE due_at IS NOT NULL AND done = 0 ORDER BY due_at LIMIT ?`, [n]));
  let html = '';
  for (const it of items) {
    const p = pageById(it.page_id);
    const parked = isParked(it);
    const pt = await parentTitle(it);
    const fg = safeColor(it.fg);
    html += `<div class="crow${fg ? ' colored' : ''}" data-id="${it.id}" style="${colorStyle(it)}${fg ? `;color:${fg}` : ''}">
        <div data-act="cdmode">${cdHtml(it, true)}</div>
        <div class="ct" data-act="open">${pt ? `<span class="pt2">${esc(pt)} ›</span> ` : ''}${esc(it.title || '(üres)')}</div>
        <div class="cm" data-act="open"><span>${esc(fmtDateTime(it.due))}</span>${p ? `<span class="chip">${esc(pageLabel(p))}</span>` : ''}${it.recur ? '<span class="chip">↻</span>' : ''}${parked ? '<span class="chip next">kész ebben a körben</span>' : ''}</div>
      </div>`;
  }
  sec.innerHTML = `<div class="ph"><span class="pt">⏰ Visszaszámláló</span></div>
    <div class="list">${html || '<div class="empty">Nincs időzített bejegyzés.<br>Egy bejegyzés vagy sor megnyitásakor a ⏰ Időzítés résznél állíthatsz be időpontot.</div>'}</div>
    ${items.length ? `<div class="cdmode">Nézet: <b>${CD_LABEL[S.cd_mode] || 'vegyes'}</b> – koppints a visszaszámlálóra a váltáshoz</div>` : ''}`;
}

// ── oldalválasztó (felül középen, lenyíló rács) ───────────────────────────────
const allTabs = () => [{ icon: '⏰', name: 'Visszaszámláló' }, ...pages];
function renderPageBtn() {
  const t = allTabs()[curIdx] || allTabs()[0];
  $('pagebtn').innerHTML = `${esc(t.icon)} ${esc(t.name)} <span class="car">▾</span>`;
  $('pagebtn').style.cssText = pgStyle(t);
}
function openPageGrid(onPick = null, title = '') {
  closePageGrid();
  const wrap = document.createElement('div');
  wrap.className = 'pgwrap';
  wrap.id = 'pgwrap';
  const top = onPick ? 80 : $('pbar').getBoundingClientRect().bottom + 4;
  const tabs = onPick ? pages : allTabs();
  wrap.innerHTML = `<div class="pgrid" style="top:${top}px">${title ? `<div class="pgt">${esc(title)}</div>` : ''}${tabs.map((p, i) => {
    const idx = onPick ? i + 1 : i;
    return `<button class="pgi${!onPick && idx === curIdx ? ' on' : ''}" data-idx="${idx}" style="${pgStyle(p)}">${esc(p.icon)} ${esc(p.name)}</button>`;
  }).join('')}</div>`;
  const m = { el: wrap, close: () => closePageGrid() };
  wrap.onclick = e => {
    const b = e.target.closest('.pgi');
    if (!b) { if (e.target === wrap) closePageGrid(); return; }
    const idx = Number(b.dataset.idx);
    closePageGrid();
    if (onPick) onPick(pages[idx - 1]); else goTo(idx, false);
  };
  modalStack.push(m);
  document.body.appendChild(wrap);
}
function closePageGrid() {
  const w = $('pgwrap');
  if (!w) return;
  w.remove();
  const i = modalStack.findIndex(m => m.el === w);
  if (i >= 0) modalStack.splice(i, 1);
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
  anyLocked = num(await qVal('SELECT COUNT(*) FROM items WHERE lk = 1'), 0) > 0;
  renderPageBtn();
  updateLockBtn();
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
  renderPageBtn();
  updateFab();
}
function updateFab() {
  const p = pages[curIdx - 1];
  $('fab').style.display = curIdx === 0 ? 'none' : '';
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
    const u = urgencyClass(due, red, now);
    el.classList.toggle('cd-red', u === 'cd-red');
    el.classList.toggle('cd-over', u === 'cd-over');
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
  if (r === 'ok') { toast('🔓 Feloldva'); await finishMigration(); await renderAll(); return true; }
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
      if (ok) { await finishMigration(); await renderAll(); }
      resolve(ok);
    };
  });
}

/** Egy bejegyzés zárolása / feloldása a soraival és képeivel együtt (titkosítás vagy visszafejtés). */
async function setItemLocked(id, lock) {
  if (lock && !SEC.securityReady(S)) { if (!(await setupSecurityFlow())) return false; }
  if (!(await unlockFlow())) return false;
  const it = await getItem(id);
  if (!lock && !confirm(`A(z) „${it.title}” bejegyzés tartalma titkosítás nélkül kerül vissza az adatbázisba. Folytatod?`)) return false;
  toast(lock ? '🔒 Titkosítás…' : '🔓 Visszafejtés…', 5000);
  for (const x of [it, ...(await rowsOf(id))]) {
    x.images = await convertImages(x.images, lock);
    x.lk = lock;
    await saveItem(x);
  }
  await resyncAll();
  toast(lock ? '🔒 A bejegyzés zárolva és titkosítva' : '🔓 A bejegyzés zárolása megszüntetve');
  return true;
}

/** v1.4 átállás: a régi zárt oldalak tartalma az első PIN-megadás után nyitott lesz. */
async function finishMigration() {
  if (S.mig_unlock !== '1' || !SEC.isUnlocked()) return;
  const list = await openAll(await q(`SELECT ${ICOLS} FROM items WHERE lk = 1`));
  for (const x of list) {
    if (x.hidden) continue;
    x.images = await convertImages(x.images, false);
    x.lk = false;
    await saveItem(x);
  }
  await setS({ mig_unlock: '0' });
  await resyncAll();
  toast('🔓 A régi zárt oldal tartalma mostantól nyitott. A titkos bejegyzéseket egyenként zárolhatod (⚙ Egyéb → 🔒 Zárolás).', 6000);
}

/** Képfájlok titkosítása (toLocked=true) vagy visszafejtése; visszatér az új fájlnevekkel. */
async function convertImages(names, toLocked) {
  const out = [];
  for (const name of names) {
    const path = `${P.img}/${name}`;
    try {
      if (toLocked && !name.endsWith('.enc')) {
        await writeBytes(`${path}.enc`, await SEC.encryptBytes(await readBytes(path)));
        await N.deleteFile({ path });
        out.push(name + '.enc');
      } else if (!toLocked && name.endsWith('.enc')) {
        const plain = name.slice(0, -4);
        await writeBytes(`${P.img}/${plain}`, await SEC.decryptBytes(await readBytes(path)));
        await N.deleteFile({ path });
        out.push(plain);
      } else out.push(name);
    } catch (e) { out.push(name); console.warn(e); }
  }
  return out;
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
  const locked = !!it.lk;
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

/** Törlés a képekkel együtt; bejegyzésnél a sorai is törlődnek. */
async function deleteItemFully(it) {
  if (it.hidden || (it.lk && !SEC.isUnlocked())) {        // a képfájlok nevei titkosítva vannak – PIN nélkül nem törölhetők rendesen
    if (!(await unlockFlow())) throw new Error('A zárt bejegyzés törléséhez PIN kell');
    it = await getItem(it.id);
  }
  const list = [it];
  if (!it.parent_id) list.push(...(await rowsOf(it.id)));
  for (const x of list) {
    for (const name of x.images) { try { await N.deleteFile({ path: `${P.img}/${name}` }); } catch { /* nem végzetes */ } }
    await run('DELETE FROM items WHERE id = ?', [x.id]);
    await cancelItem(x.id);
  }
}

// ── áthelyezés ────────────────────────────────────────────────────────────────
/**
 * Bejegyzés vagy sor áthelyezése. targetParent = null → önálló bejegyzés az oldalon;
 * egyébként sor lesz a megadott bejegyzés alatt. A sorai, képei, időzítői vele mennek.
 */
async function moveItemTo(it, targetPid, targetParent) {
  if (targetParent && targetParent === it.id) throw new Error('Önmaga alá nem tehető');
  const rows = it.parent_id ? [] : await rowsOf(it.id);
  if (targetParent && rows.length) throw new Error('Ennek a bejegyzésnek vannak sorai, ezért nem tehető sorként egy másik alá (legfeljebb 3 szint)');
  // sorként a bejegyzés zárolását követi; önálló bejegyzésként megtartja a sajátját
  const toLk = targetParent ? !!num(await qVal('SELECT lk FROM items WHERE id = ?', [targetParent]), 0) : !!it.lk;
  if (toLk !== !!it.lk) {
    if (!(await unlockFlow())) throw new Error('A zárt bejegyzéshez PIN kell');
    if (it.hidden) it = await getItem(it.id);
    it.images = await convertImages(it.images, toLk);
    it.lk = toLk;
  }
  for (const x of [it, ...rows]) x.page_id = targetPid;
  it.parent_id = targetParent || null;
  if (targetParent) {
    it.kind = '';
    it.sort = num(await qVal('SELECT MAX(sort) FROM items WHERE parent_id = ?', [targetParent]), 0) + 1;
    expanded.add(targetParent);
  } else {
    it.sort = num(await qVal('SELECT MIN(sort) FROM items WHERE page_id = ? AND parent_id IS NULL', [targetPid]), 1) - 1;
  }
  for (const x of [it, ...rows]) await saveItem(x);
  await resyncAll();
}

function moveFlow(it) {
  return new Promise(resolve => {
    const pickPage = async (p) => {
      if (!p) return resolve(false);
      if (it.hidden) { if (!(await unlockFlow())) return resolve(false); it = await getItem(it.id); }
      const cand = (await pageItems(p.id)).filter(x => x.id !== it.id && !x.done);
      const hasRows = !it.parent_id && num(await qVal('SELECT COUNT(*) FROM items WHERE parent_id = ?', [it.id]), 0) > 0;
      const m = modal(`⇄ Áthelyezés: ${esc(pageLabel(p))}`, `
        <p class="hint">„${esc(it.title || '(üres)')}”</p>
        <button class="pri" data-to="" style="width:100%;margin-bottom:12px">📄 Önálló bejegyzésként ide</button>
        <div class="lbl">…vagy sorként egy bejegyzés alá:</div>
        ${hasRows ? '<p class="hint">Ennek a bejegyzésnek vannak sorai, ezért csak önálló bejegyzésként helyezhető át (legfeljebb 3 szint).</p>'
    : (cand.map(x => `<button class="mvt" data-to="${x.id}">${x.kind ? KINDS[x.kind].icon + ' ' : '📄 '}${esc(x.title || '(üres)')}</button>`).join('') || '<p class="hint">Ezen az oldalon nincs bejegyzés.</p>')}`,
      { onClose: () => resolve(false) });
      m.el.addEventListener('click', async e => {
        const b = e.target.closest('[data-to]');
        if (!b) return;
        try {
          await moveItemTo(it, p.id, b.dataset.to ? Number(b.dataset.to) : null);
          m.close();
          toast(`⇄ Áthelyezve: ${pageLabel(p)}`);
          resolve(true);
        } catch (er) { toast('❌ ' + errText(er), 4000); }
      });
    };
    openPageGrid(pickPage, 'Hová kerüljön?');
  });
}

// ── bejegyzés / sor részletei ─────────────────────────────────────────────────
const unitOpts = sel => ['min', 'hour', 'day'].map(u => `<option value="${u}"${u === sel ? ' selected' : ''}>${{ min: 'perc', hour: 'óra', day: 'nap' }[u]}</option>`).join('');

async function openDetail(id, { onClosed = null } = {}) {
  let it = await getItem(id);
  if (!it) return;
  if (it.hidden) { if (!(await unlockFlow())) return; it = await getItem(id); }
  const isRow = !!it.parent_id;
  const parent = isRow ? await getItem(it.parent_id) : null;
  let rowList = isRow ? [] : await rowsOf(it.id);
  let dirty = false, deleted = false, moved = false;

  const has = {
    time: () => !!it.due, note: () => !!it.note, links: () => it.links.length > 0, imgs: () => it.images.length > 0,
    rows: () => rowList.length > 0, colors: () => !!(it.fg || it.bd),
  };
  const allowed = isRow ? ['time', 'note', 'links', 'imgs', 'colors'] : ['time', 'note', 'links', 'imgs', 'rows', 'colors'];
  const visible = s => has[s]() || it.shown.includes(s);
  const order = () => {
    const first = (KINDS[it.kind] || KINDS['']).first;
    return [first, ...allowed.filter(s => s !== first)].filter(s => allowed.includes(s));
  };

  const titleHtml = isRow
    ? `<textarea data-f="title" rows="2" placeholder="Sor szövege (Enter = új sor)" class="ttl">${esc(it.title)}</textarea>`
    : `<input data-f="title" value="${esc(it.title)}" placeholder="Cím" class="ttl">`;
  const m = modal(titleHtml, '', {
    full: true,
    onClose: async () => {
      await flush();
      freeBlobs();
      if (!deleted && !moved && !it.title && !it.note && !it.links.length && !it.images.length && !it.due && !rowList.length) {
        await deleteItemFully(it);        // üresen hagyott új bejegyzés / sor: nem marad meg
      }
      if (onClosed) await onClosed(); else await renderAll();
    },
  });
  const body = m.el.querySelector('.mb');
  m.el.querySelector('.mh [data-x]').insertAdjacentHTML('beforebegin', '<button class="ghost" data-add="colors" style="font-size:20px;padding:6px 8px" title="Színek">🎨</button>');
  const jump = document.createElement('div');
  jump.className = 'jump';
  m.el.querySelector('.mh').after(jump);
  const f = k => m.el.querySelector(`[data-f=${k}]`);

  const secHtml = {
    time: () => {
      const [lv, lu] = splitMinutes(lead(it));
      const [rv, ru] = splitMinutes(renot(it));
      const base = it.due || (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.getTime(); })();
      return `<div class="fld"><label><input type="checkbox" data-f="timed"${it.due ? ' checked' : ''}> Időzített (értesítéssel)</label></div>
      <div data-timed${it.due ? '' : ' style="display:none"'}>
        <div class="fld hrow"><input type="date" data-f="date" value="${toDateInput(base)}" style="width:auto"><input type="time" data-f="time" value="${toTimeInput(base)}" style="width:auto"></div>
        <div class="fld"><label>Előre jelzés (ennyivel előtte)</label><div class="hrow"><input type="number" min="0" data-f="lv" value="${lv}"><select data-f="lu">${unitOpts(lu)}</select>
          <label class="hint"><input type="checkbox" data-f="ldef"${it.lead_min == null ? ' checked' : ''}> alapérték (${fmtMinutes(num(S.def_lead, 1440))})</label></div></div>
        <div class="fld"><label>Újrajelzés, amíg ki nem pipálod (0 = nincs)</label><div class="hrow"><input type="number" min="0" data-f="rv" value="${rv}"><select data-f="ru">${unitOpts(ru)}</select>
          <label class="hint"><input type="checkbox" data-f="rdef"${it.renotify_min == null ? ' checked' : ''}> alapérték (${fmtMinutes(num(S.def_renotify, 120))})</label></div></div>
        <div class="fld"><label>Ismétlődés</label><div class="hrow"><select data-f="recur">${Object.entries(RECUR_LABEL).map(([k, v]) => `<option value="${k}"${k === it.recur ? ' selected' : ''}>${v}</option>`).join('')}</select>
          <span data-ndays${it.recur === 'ndays' ? '' : ' style="display:none"'}>N = <input type="number" min="1" data-f="rn" value="${it.recur_n || 1}"></span></div></div>
        <div class="hint" data-prev></div>
      </div>`;
    },
    note: () => `<textarea data-f="note" placeholder="Jegyzet…">${esc(it.note)}</textarea>`,
    links: () => `<div data-links></div>
      <div class="fld"><input data-f="newlink" placeholder="https://… (link beillesztése)" inputmode="url"></div>
      <div class="hrow"><input data-f="newname" placeholder="Rövid név (nem kötelező)" style="flex:1"><button data-act="addlink">➕ Link</button></div>`,
    imgs: () => `<div class="hrow" style="margin-bottom:10px"><button data-act="cam">📷 Kamera</button><button data-act="gal">🖼 Galéria</button></div>
      <div class="imgs${it.kind === 'img' ? ' grid' : ''}" data-imgs></div>
      <input type="file" accept="image/*" capture="environment" data-f="camfile" hidden><input type="file" accept="image/*" multiple data-f="galfile" hidden>`,
    rows: () => `<div data-rows></div>
      <div class="addrow"><textarea data-f="newrow" rows="2" placeholder="Új sor… (Enter = új sor a szövegen belül)"></textarea><button data-act="addrow">＋</button></div>`,
    colors: () => `<p class="hint">A keret és a betű ugyanazt a színt kapja.</p>${colorPicker(it.bd || it.fg)}
      <div class="row prevrow" style="margin-top:12px;${colorStyle(it)}"><div class="body"><div class="t"${fgStyle(it)}>${esc(it.title || 'Minta')}</div></div></div>`,
  };

  const draw = async () => {
    const vis = order().filter(visible);
    const hidden = allowed.filter(s => !visible(s));
    const where = isRow ? `📁 ${esc(pageLabel(pageById(it.page_id)))} › 📄 ${esc(parent ? parent.title : '')}` : `📁 ${esc(pageLabel(pageById(it.page_id)))}`;
    body.innerHTML = vis.map((s, i) => `<section data-s="${s}"${i ? ' class="sec"' : ''}><h3>${SECTIONS[s]}</h3>${secHtml[s]()}</section>`).join('') +
      (hidden.length ? `<div class="addbar"><span class="lbl">＋ Hozzáadás:</span>${hidden.map(s => `<button data-add="${s}">${SECTIONS[s]}</button>`).join('')}</div>` : '') +
      `<section class="sec"><h3>⚙ Egyéb</h3><p class="hint">Hely: ${where}${it.lk ? ' · 🔒 zárt' : ''}</p>
        <div class="hrow">${isRow ? '' : `<button data-act="lock">${it.lk ? '🔓 Zárolás megszüntetése' : '🔒 Zárolás'}</button>`}<button data-act="move">⇄ Áthelyezés</button><button class="dng" data-act="del">🗑 ${isRow ? 'Sor' : 'Bejegyzés'} törlése</button></div></section>`;
    jump.innerHTML = vis.length > 1 ? vis.map(s => `<button data-j="${s}">${SECTIONS[s]}</button>`).join('') : '';
    jump.style.display = vis.length > 1 ? '' : 'none';
    if (visible('time')) preview();
    if (visible('links')) drawLinks();
    if (visible('rows')) drawRows();
    if (visible('imgs')) await drawImgs();
    for (const k of ['camfile', 'galfile']) {
      const el = f(k);
      if (el) {
        el.onchange = async e => {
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
  };

  const readTime = () => {
    if (!f('timed')) return;
    if (!f('timed').checked) { it.due = null; it.parked_until = null; return; }
    const due = fromInputs(f('date').value, f('time').value);
    if (due && due !== it.due) { it.due = due; it.parked_until = null; it.anchor_day = new Date(due).getDate(); }
    it.lead_min = f('ldef').checked ? null : Math.max(0, num(f('lv').value, 0)) * UNIT_MIN[f('lu').value];
    it.renotify_min = f('rdef').checked ? null : Math.max(0, num(f('rv').value, 0)) * UNIT_MIN[f('ru').value];
    it.recur = f('recur').value;
    it.recur_n = Math.max(1, num(f('rn').value, 1));
    if (it.done && it.due && it.due > Date.now()) { it.done = false; it.done_at = null; }
  };
  const collect = () => {
    if (f('title')) it.title = isRow ? f('title').value.replace(/\s+$/, '') : f('title').value.trim();
    if (f('note')) it.note = f('note').value;
    readTime();
  };
  function preview() {
    const el = m.el.querySelector('[data-prev]');
    if (!el) return;
    if (!it.due) { el.textContent = ''; return; }
    const first = it.due - lead(it) * 60e3;
    el.innerHTML = `Esedékes: <b>${esc(fmtDateTime(it.due))}</b> (${esc(countdownText(it.due, 'mix'))})<br>Első értesítés: ${esc(fmtDateTime(first))}` +
      (renot(it) ? `, utána ${fmtEvery(renot(it))}, amíg ki nem pipálod` : '');
  }
  let tmr = null;
  async function flush() {
    clearTimeout(tmr);
    if (!dirty || deleted || moved) return;
    dirty = false;
    collect();
    await saveItem(it);
    await rescheduleItem(await notifInfo(it));
  }
  const touch = () => { dirty = true; clearTimeout(tmr); tmr = setTimeout(flush, 600); };

  function drawLinks() {
    const box = m.el.querySelector('[data-links]');
    if (!box) return;
    box.innerHTML = it.links.map((l, i) => `<div class="link"><a href="#" data-open="${i}">${l.name ? `<b>${esc(l.name)}</b><br><small>${esc(l.url)}</small>` : esc(l.url)}</a>
      <button data-edl="${i}">✏</button><button data-rml="${i}">✕</button></div>`).join('') || '<div class="hint">Nincs link.</div>';
  }
  async function drawImgs() {
    const box = m.el.querySelector('[data-imgs]');
    if (!box) return;
    box.innerHTML = it.images.length ? '' : '<div class="hint">Nincs kép.</div>';
    for (let i = 0; i < it.images.length; i++) {
      const w = document.createElement('div');
      w.className = 'imgw';
      let src = '';
      try { src = await imgSrc(it.images[i]); } catch (e) { console.warn(e); }
      w.innerHTML = `<img src="${esc(src)}" data-view="${i}" alt="kép"><button data-rmi="${i}">✕</button>`;
      box.appendChild(w);
    }
  }
  function drawRows() {
    const box = m.el.querySelector('[data-rows]');
    if (!box) return;
    const { active, parked, done } = splitItems(rowList);
    const one = (r, sortable) => `<div class="drow${r.done ? ' done' : ''}${isParked(r) ? ' parked' : ''}" data-rid="${r.id}" style="${colorStyle(r)}">
        <button class="chk" data-rchk="${r.id}">✓</button>
        <div class="dt" data-ropen="${r.id}"><div${fgStyle(r)}>${esc(r.title || '(üres)')}</div>${dueLine(r)}${extraLine(r)}</div>
        ${sortable ? `<button data-rup="${r.id}">▲</button><button data-rdn="${r.id}">▼</button>` : ''}<button class="ghost dots" data-ropen="${r.id}">⋮</button></div>`;
    box.innerHTML = active.map(r => one(r, true)).join('') + [...parked, ...done].map(r => one(r, false)).join('') || '<div class="hint">Nincs sor.</div>';
  }
  const reloadRows = async () => { rowList = await rowsOf(it.id); drawRows(); };

  const addLink = async () => {
    const raw = f('newlink').value.trim();
    const urls = extractUrls(raw);
    const list = urls.length ? urls : (raw ? [/^https?:\/\//i.test(raw) ? raw : 'https://' + raw] : []);
    if (!list.length) { f('newlink').focus(); return; }
    const name = f('newname').value.trim();
    list.forEach((u, i) => it.links.push({ url: u, name: i === 0 ? name : '' }));
    f('newlink').value = ''; f('newname').value = '';
    drawLinks(); dirty = true; await flush();
  };
  const addRow = async () => {
    const t = f('newrow').value.replace(/\s+$/, '');
    if (!t.trim()) { f('newrow').focus(); return; }
    await flush();
    await newItem(it.page_id, t, { parent: it.id });
    f('newrow').value = '';
    expanded.add(it.id);
    await reloadRows();
    f('newrow').focus();
  };

  m.el.addEventListener('input', e => {
    const k = e.target.dataset.f;
    if (!k || ['newlink', 'newname', 'newrow', 'camfile', 'galfile', 'hex'].includes(k)) return;
    if (k === 'lv' || k === 'lu') f('ldef').checked = false;
    if (k === 'rv' || k === 'ru') f('rdef').checked = false;
    if (k === 'timed') m.el.querySelector('[data-timed]').style.display = f('timed').checked ? '' : 'none';
    if (k === 'recur') m.el.querySelector('[data-ndays]').style.display = f('recur').value === 'ndays' ? '' : 'none';
    collect(); preview(); touch();
  });
  m.el.addEventListener('click', async e => {
    const j = e.target.closest('[data-j]');
    if (j) { const s = body.querySelector(`[data-s=${j.dataset.j}]`); if (s) s.scrollIntoView({ behavior: 'smooth' }); return; }
    const t = e.target.closest('[data-act],[data-open],[data-edl],[data-rml],[data-rmi],[data-view],[data-add],[data-col],[data-rchk],[data-ropen],[data-rup],[data-rdn]');
    if (!t) return;
    try {
      if (t.dataset.add) {
        collect();
        if (!it.shown.includes(t.dataset.add)) it.shown.push(t.dataset.add);
        dirty = true; await flush(); await draw();
        const s = body.querySelector(`[data-s=${t.dataset.add}]`);
        if (s) s.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (t.dataset.col != null || t.dataset.act === 'hex') {
        collect();
        const c = t.dataset.col != null ? t.dataset.col : normHex(f('hex').value);
        if (t.dataset.act === 'hex' && !c && f('hex').value.trim()) { toast('Hibás színkód – pl. #3fa7d6'); return; }
        it.bd = c; it.fg = c;
        if (!it.shown.includes('colors')) it.shown.push('colors');
        dirty = true; await flush(); await draw();
        return;
      }
      if (t.dataset.open != null) { e.preventDefault(); await N.openUrl({ url: it.links[+t.dataset.open].url }); return; }
      if (t.dataset.edl != null) {
        const l = it.links[+t.dataset.edl];
        const nn = prompt('A link rövid neve:', l.name || '');
        if (nn === null) return;
        l.name = nn.trim(); drawLinks(); dirty = true; await flush(); return;
      }
      if (t.dataset.rml != null) { if (confirm('Törlöd a linket?')) { it.links.splice(+t.dataset.rml, 1); drawLinks(); dirty = true; await flush(); } return; }
      if (t.dataset.rmi != null) {
        if (!confirm('Törlöd a képet?')) return;
        const [name] = it.images.splice(+t.dataset.rmi, 1);
        try { await N.deleteFile({ path: `${P.img}/${name}` }); } catch { /* nem végzetes */ }
        dirty = true; await flush(); await drawImgs(); return;
      }
      if (t.dataset.view != null) {
        const srcs = [...m.el.querySelectorAll('[data-imgs] img')].map(x => x.getAttribute('src'));
        viewImages(srcs, +t.dataset.view); return;
      }
      if (t.dataset.rchk) { const r = rowList.find(x => x.id === +t.dataset.rchk); if (r) { await toggleDone(r); await reloadRows(); } return; }
      if (t.dataset.ropen) { await flush(); await openDetail(+t.dataset.ropen, { onClosed: reloadRows }); return; }
      if (t.dataset.rup || t.dataset.rdn) {
        const ids = splitItems(rowList).active.map(r => r.id);
        const id = +(t.dataset.rup || t.dataset.rdn);
        const i = ids.indexOf(id), k = i + (t.dataset.rup ? -1 : 1);
        if (i < 0 || k < 0 || k >= ids.length) return;
        [ids[i], ids[k]] = [ids[k], ids[i]];
        await persistOrderIds(ids); await reloadRows(); return;
      }
      switch (t.dataset.act) {
        case 'addlink': await addLink(); break;
        case 'addrow': await addRow(); break;
        case 'cam': pickingFile = true; f('camfile').click(); break;
        case 'gal': pickingFile = true; f('galfile').click(); break;
        case 'move': {
          collect(); dirty = true; await flush();
          if (await moveFlow(it)) { moved = true; await m.close(); }
          break;
        }
        case 'lock': {
          collect(); dirty = true; await flush();
          if (await setItemLocked(it.id, !it.lk)) {
            it = await getItem(it.id);
            rowList = await rowsOf(it.id);
            await draw();
          }
          break;
        }
        case 'del':
          if (!confirm(isRow ? 'Biztosan törlöd ezt a sort (a képeivel együtt)?' : `Biztosan törlöd ezt a bejegyzést${rowList.length ? ` és a ${rowList.length} sorát` : ''} (a képekkel együtt)?`)) return;
          dirty = false;
          deleted = true;
          await deleteItemFully(it);
          await m.close();
          toast('🗑 Törölve');
          break;
        default:
      }
    } catch (er) { toast('❌ ' + errText(er), 4000); }
  });
  m.el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.f === 'newlink') addLink(); });
  await draw();
  return m;
}

function viewImages(srcs, start) {
  let i = start;
  const v = document.createElement('div');
  v.className = 'viewer';
  const draw = () => {
    v.innerHTML = `<img src="${esc(srcs[i])}" alt="">${srcs.length > 1 ? `<button class="vnav l" data-d="-1">‹</button><button class="vnav r" data-d="1">›</button><div class="vcnt">${i + 1} / ${srcs.length}</div>` : ''}`;
  };
  const m = { el: v, close: () => { v.remove(); const k = modalStack.indexOf(m); if (k >= 0) modalStack.splice(k, 1); } };
  let x0 = null;
  v.addEventListener('pointerdown', e => { x0 = e.clientX; });
  v.addEventListener('pointerup', e => {
    const b = e.target.closest('[data-d]');
    if (b) { i = (i + Number(b.dataset.d) + srcs.length) % srcs.length; draw(); x0 = null; return; }
    if (x0 != null && Math.abs(e.clientX - x0) > 50 && srcs.length > 1) { i = (i + (e.clientX < x0 ? 1 : -1) + srcs.length) % srcs.length; draw(); }
    else if (x0 != null) m.close();
    x0 = null;
  });
  draw();
  modalStack.push(m);
  document.body.appendChild(v);
}

// ── új elem (＋ gomb) ─────────────────────────────────────────────────────────
function newMenu() {
  const p = pages[curIdx - 1];
  if (!p) return;
  const m = modal(`＋ Új – ${esc(pageLabel(p))}`, `<div class="newgrid">${Object.entries(KINDS).map(([k, v]) =>
    `<button data-kind="${k}"><span class="ni">${v.icon}</span>${v.name}</button>`).join('')}</div>`);
  m.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-kind]');
    if (!b) return;
    const kind = b.dataset.kind;
    await m.close();
    const it = await newItem(p.id, '', { kind, shown: [KINDS[kind].first] });
    if (kind === 'list') expanded.add(it.id);
    await renderPage($('pager').children[curIdx], p);
    await openDetail(it.id);
    setTimeout(() => { const t = document.querySelector('.ov [data-f=title]'); if (t) t.focus(); }, 150);
  });
}

// ── rendezés (▲▼ és húzás) ────────────────────────────────────────────────────
async function persistOrderIds(ids) {
  await batch(ids.map((id, i) => ({ sql: 'UPDATE items SET sort = ? WHERE id = ?', params: [i + 1, id] })));
}
function listIds(list) { return [...list.children].filter(c => c.matches('.blk,.row')).map(c => Number((c.matches('.row') ? c : c.querySelector('.row')).dataset.id)); }

async function moveRow(list, id, dir) {
  const ids = listIds(list);
  const i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await persistOrderIds(ids);
}

function startDrag(list, row, ev, onDone) {
  const unit = row.parentElement.classList.contains('blk') ? row.parentElement : row;   // bejegyzés a sorait is viszi
  const units = [...list.children].filter(c => c.matches('.blk,.row'));
  const startY = ev.clientY;
  const h = unit.getBoundingClientRect().height + 8;
  const from = units.indexOf(unit);
  let to = from;
  unit.classList.add('drag');
  const handle = ev.target;
  handle.setPointerCapture(ev.pointerId);
  const onMove = e => {
    const dy = e.clientY - startY;
    unit.style.transform = `translateY(${dy}px)`;
    to = Math.max(0, Math.min(units.length - 1, from + Math.round(dy / h)));
    units.forEach((r, i) => {
      if (r === unit) return;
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
    units.forEach(r => { r.style.transform = ''; });
    unit.classList.remove('drag');
    if (to !== from) {
      const ids = listIds(list);
      const [x] = ids.splice(from, 1);
      ids.splice(to, 0, x);
      await persistOrderIds(ids);
      await onDone();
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
      if (idx !== curIdx) { curIdx = idx; renderPageBtn(); updateFab(); }
    }, 80);
  });
  $('pagebtn').addEventListener('click', () => { if ($('pgwrap')) closePageGrid(); else openPageGrid(); });

  // hosszú nyomás a bejegyzésen → megnyitás; rövid koppintás → sorok ki/be
  let hold = null;
  const endHold = () => { if (hold) { clearTimeout(hold.t); hold.row.classList.remove('holding'); hold = null; } };
  pager.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-act=tap]');
    if (!b || e.target.closest('.exp')) return;
    endHold();
    const row = b.closest('.row');
    hold = { row, x: e.clientX, y: e.clientY, fired: false };
    row.classList.add('holding');
    hold.t = setTimeout(async () => {
      if (!hold) return;
      hold.fired = true;
      row.classList.remove('holding');
      suppressClick = Date.now();
      try { await openDetail(Number(row.dataset.id)); } catch (er) { toast('❌ ' + errText(er), 4000); }
    }, Math.max(0.3, num(S.hold_sec, 2)) * 1000);
  });
  pager.addEventListener('pointermove', e => { if (hold && !hold.fired && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 12) endHold(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) pager.addEventListener(ev, () => { if (hold && !hold.fired) endHold(); else hold = null; });
  pager.addEventListener('scroll', endHold, true);
  pager.addEventListener('contextmenu', e => { if (e.target.closest('[data-act=tap]')) e.preventDefault(); });

  pager.addEventListener('pointerdown', e => {
    const h = e.target.closest('[data-act=drag]');
    if (!h) return;
    e.preventDefault();
    const sec = h.closest('.page');
    startDrag(h.closest('[data-list]'), h.closest('.row'), e, () => renderPage(sec, pageById(Number(sec.dataset.pid))));
  });

  pager.addEventListener('click', async e => {
    if (Date.now() - suppressClick < 1500) { suppressClick = 0; return; }   // a hosszú nyomás utáni „click”
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const sec = t.closest('.page');
    const row = t.closest('[data-id]');
    const id = row ? Number(row.dataset.id) : null;
    const pid = sec && sec.dataset.pid ? Number(sec.dataset.pid) : null;
    const rerender = () => renderPage(sec, pageById(pid));
    try {
      switch (t.dataset.act) {
        case 'open': if (id) await openDetail(id); break;
        case 'exp': case 'tap': {
          if (expanded.has(id)) { expanded.delete(id); await rerender(); break; }
          if (t.closest('.row').dataset.lk && !SEC.isUnlocked() && !(await unlockFlow())) break;   // zárt bejegyzés sorai: PIN kell
          expanded.add(id);
          await rerender();
          break;
        }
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
          await rerender();
          break;
        case 'up': await moveRow(t.closest('[data-list]'), id, -1); await rerender(); break;
        case 'dn': await moveRow(t.closest('[data-list]'), id, +1); await rerender(); break;
        case 'move': {
          const it = await getItem(id);
          if (it && await moveFlow(it)) await renderAll();
          break;
        }
        case 'quick': await quickAdd(sec); break;
        case 'addrow': {
          const box = t.closest('.subs');
          const ta = box.querySelector('textarea');
          const txt = ta.value.replace(/\s+$/, '');
          if (!txt.trim()) { ta.focus(); break; }
          await newItem(pid, txt, { parent: Number(box.dataset.parent) });
          await rerender();
          const again = sec.querySelector(`.subs[data-parent="${box.dataset.parent}"] textarea`);
          if (again) again.focus();
          break;
        }
        case 'unlock': await unlockFlow(); break;
        case 'cleardone': {
          const items = (await pageItems(pid)).filter(it => it.done);
          if (!items.length || !confirm(`Törlöd a(z) ${items.length} kész bejegyzést (a soraikkal és képeikkel együtt)?`)) break;
          for (const it of items) await deleteItemFully(it);
          await rerender();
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

$('fab').onclick = () => newMenu();

// ── beállítások ───────────────────────────────────────────────────────────────
async function openSettings() {
  const ns = await notifState();
  const [lv, lu] = splitMinutes(num(S.def_lead, 1440));
  const [rv, ru] = splitMinutes(num(S.def_renotify, 120));
  const backups = await listBackups();
  const secReady = SEC.securityReady(S);
  const m = modal('⚙️ Beállítások', `
    <h3>⏰ Visszaszámláló</h3>
    <div class="fld"><label>Főoldalon látható bejegyzések</label><div class="hrow"><input type="number" min="1" max="100" data-f="cd_count" value="${esc(S.cd_count)}"><button data-save="cd_count">✔ Alkalmaz</button></div></div>
    <div class="fld"><label>Piros, ha kevesebb idő van hátra, mint (óra)</label><div class="hrow"><input type="number" min="0" data-f="red_hours" value="${esc(S.red_hours)}"><button data-save="red_hours">✔ Alkalmaz</button></div></div>
    <div class="sec"><h3>🖥 Megjelenés</h3>
      <div class="fld"><label>Oldalválasztó gombok magassága (képpont)</label><div class="hrow"><input type="number" min="28" max="120" data-f="tab_h" value="${esc(S.tab_h)}"><button data-save="tab_h">✔ Alkalmaz</button></div></div>
      <div class="fld"><label>Bejegyzés megnyitása: ennyi másodpercig kell nyomva tartani</label><div class="hrow"><input type="number" min="0.3" max="5" step="0.1" data-f="hold_sec" value="${esc(S.hold_sec)}"><button data-save="hold_sec">✔ Alkalmaz</button></div>
        <p class="hint">Rövid koppintás: a sorok lenyitása / visszacsukása.</p></div>
      <div class="fld"><label>Képgyűjteményben ennyi kép egymás mellett</label><div class="hrow"><input type="number" min="1" max="6" data-f="img_cols" value="${esc(S.img_cols)}"><button data-save="img_cols">✔ Alkalmaz</button></div></div></div>
    <div class="sec"><h3>🔔 Alapértékek az időzítéshez</h3>
      <div class="fld"><label>Előre jelzés</label><div class="hrow"><input type="number" min="0" data-f="lv" value="${lv}"><select data-f="lu">${unitOpts(lu)}</select><button data-save="lead">✔ Alkalmaz</button></div></div>
      <div class="fld"><label>Újrajelzés, amíg ki nem pipálod (0 = nincs)</label><div class="hrow"><input type="number" min="0" data-f="rv" value="${rv}"><select data-f="ru">${unitOpts(ru)}</select><button data-save="renot">✔ Alkalmaz</button></div></div>
      <p class="hint">Csak azokra hat, amelyeknél „alapérték” van bejelölve.</p></div>
    <div class="sec"><h3>📑 Oldalak</h3><div class="plist" data-plist></div><button data-act="newpage">➕ Új oldal</button></div>
    <div class="sec"><h3>🔒 Zárolás</h3>${secReady ? `
      <p class="hint">A zárt bejegyzések tartalma titkosítva van. A kulcsot a telefon biztonsági chipje őrzi, a 6 jegyű PIN nyitja. Bejegyzést a megnyitásakor, a ⚙ Egyéb résznél zárolhatsz.</p>
      <div class="fld"><label>Automatikus visszazárás ennyi perc tétlenség után (0 = azonnal, amikor kilépsz az appból)</label><div class="hrow"><input type="number" min="0" max="1440" data-f="lock_min" value="${esc(S.lock_min)}"><button data-save="lock_min">✔ Alkalmaz</button></div></div>
      <p class="hint">Kézzel a felső sorban, a ⚙️ melletti 🔓 gombbal zárhatod.</p>
      <div class="hrow"><button data-act="chpin">PIN módosítása</button><button data-act="recover">🔑 Helyreállító kóddal</button></div>`
    : '<p class="hint">Még nincs beállítva. Az első bejegyzés zárolásakor (megnyitás → ⚙ Egyéb → 🔒 Zárolás) kérem a PIN-t, és kapsz egy helyreállító kódot.</p>'}</div>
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
    mq(m, '[data-plist]').innerHTML = pages.map((p, i) => `<div class="pi" data-pid="${p.id}" style="${pgStyle(p)}"><span class="pn">${esc(pageLabel(p))}</span>
      <button data-pa="up"${i === 0 ? ' disabled' : ''}>▲</button><button data-pa="dn"${i === pages.length - 1 ? ' disabled' : ''}>▼</button>
      <button data-pa="ren">✏</button><button data-pa="del">🗑</button></div>`).join('');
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
        else {
          const lim = { red_hours: [0, 100000], tab_h: [28, 120], img_cols: [1, 6], hold_sec: [0.3, 5], lock_min: [0, 1440] }[k] || [1, 1000];
          await setS({ [k]: String(Math.min(lim[1], Math.max(lim[0], num(f(k).value, lim[0])))) });
          f(k).value = S[k];
        }
        applyCssVars();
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
          case 'del': {
            const cnt = await qVal('SELECT COUNT(*) FROM items WHERE page_id = ? AND parent_id IS NULL', [pid]);
            if (!confirm(`Törlöd a(z) „${p.name}” oldalt${cnt ? ` és a rajta lévő ${cnt} bejegyzést (sorokkal, képekkel együtt)` : ''}? Ez nem vonható vissza.`)) return;
            if (num(await qVal('SELECT COUNT(*) FROM items WHERE page_id = ? AND lk = 1', [pid]), 0) && !(await unlockFlow())) return;
            for (const it of await pageItems(pid)) await deleteItemFully(it);
            await run('DELETE FROM items WHERE page_id = ?', [pid]);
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
    let bd = p ? p.bd : '', fg = p ? p.fg : '';
    const m = modal(p ? '✏ Oldal szerkesztése' : '➕ Új oldal', `
      <div class="fld"><label>Ikon</label><div class="hrow"><input data-f="icon" value="${esc(p ? p.icon : '')}" maxlength="8" style="width:80px;font-size:22px;text-align:center"><span class="hint">Válassz lent, vagy írd be a billentyűzet emoji gombjával</span></div></div>
      <div class="iconpick">${ICONS.map(ic => `<button data-ic="${esc(ic)}">${esc(ic)}</button>`).join('')}</div>
      <div class="fld" style="margin-top:12px"><label>Név</label><input data-f="name" value="${esc(p ? p.name : '')}"></div>
      <div class="lbl">Szín (keret és betű)</div><div data-sw></div>
      <div class="lbl" style="margin-top:12px">Minta</div><div style="display:flex;justify-content:center"><button class="pgi" data-prev style="min-width:50%"></button></div>`,
    { footer: '<button class="pri" data-act="ok">Mentés</button>', onClose: () => resolve() });
    const prev = () => {
      const pv = mq(m, '[data-prev]');
      pv.textContent = `${mq(m, '[data-f=icon]').value} ${mq(m, '[data-f=name]').value || 'Oldal'}`;
      pv.style.cssText = pgStyle({ bd, fg }) + ';min-width:50%';
    };
    const drawSw = () => { mq(m, '[data-sw]').innerHTML = colorPicker(bd || fg); prev(); };
    drawSw();
    m.el.addEventListener('input', e => { if (e.target.dataset.f !== 'hex') prev(); });
    m.el.addEventListener('click', e => {
      const ic = e.target.closest('[data-ic]');
      if (ic) { mq(m, '[data-f=icon]').value = ic.dataset.ic; prev(); return; }
      const sw = e.target.closest('[data-col],[data-act=hex]');
      if (!sw) return;
      const raw = mq(m, '[data-f=hex]').value;
      const c = sw.dataset.col != null ? sw.dataset.col : normHex(raw);
      if (sw.dataset.act === 'hex' && !c && raw.trim()) { toast('Hibás színkód – pl. #3fa7d6'); return; }
      bd = c; fg = c; drawSw();
    });
    mq(m, '[data-act=ok]').onclick = async () => {
      const name = mq(m, '[data-f=name]').value.trim();
      const icon = mq(m, '[data-f=icon]').value.trim();
      if (!name) { toast('Adj meg egy nevet'); return; }
      const now = Date.now();
      if (p) await run('UPDATE pages SET name = ?, icon = ?, fg = ?, bd = ?, updated = ? WHERE id = ?', [name, icon, safeColor(fg), safeColor(bd), now, p.id]);
      else {
        const mx = num(await qVal('SELECT MAX(sort) FROM pages'), 0);
        await run('INSERT INTO pages (name, icon, sort, locked, created, updated, fg, bd) VALUES (?, ?, ?, 0, ?, ?, ?, ?)', [name, icon, mx + 1, now, now, safeColor(fg), safeColor(bd)]);
      }
      m.close();
    };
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
  const avail = pages;
  const m = modal('📥 Megosztás érkezett', `
    <p class="hint">${urls.length ? `🔗 ${urls.length} link · ` : ''}${rest ? '📝 szöveg · ' : ''}${files.length ? `🖼 ${files.length} kép` : ''}</p>
    ${urls.map(u => `<div class="link"><span style="flex:1;overflow-wrap:anywhere">${esc(u)}</span></div>`).join('')}
    <div class="fld"><label>Oldal</label><select data-f="page">${avail.map(p => `<option value="${p.id}"${pages[curIdx - 1] && pages[curIdx - 1].id === p.id ? ' selected' : ''}>${esc(pageLabel(p))}</option>`).join('')}</select></div>
    <div class="fld"><label><input type="radio" name="sh" value="new" checked> Új bejegyzés</label>
      <input data-f="title" value="${esc(guessTitle)}" placeholder="Cím"></div>
    <div class="fld"><label><input type="radio" name="sh" value="old"> Meglévőhöz</label><select data-f="item"></select></div>
    <div class="fld"><label><input type="radio" name="sh" value="row"> Új sorként a fenti bejegyzés alá</label></div>`,
  { footer: '<button class="pri" data-act="save">Mentés</button>', onClose: async () => { for (const p of files) { try { await N.deleteFile({ path: p }); } catch { /* nem végzetes */ } } } });
  const f = k => mq(m, `[data-f=${k}]`);
  const fillItems = async () => {
    const items = (await pageItems(Number(f('page').value))).filter(it => !it.done);
    f('item').innerHTML = items.map(it => `<option value="${it.id}">${it.kind ? KINDS[it.kind].icon + ' ' : ''}${esc(it.title || '(üres)')}</option>`).join('') || '<option value="">(nincs bejegyzés)</option>';
  };
  f('page').onchange = fillItems;
  f('item').onfocus = () => { m.el.querySelector('input[value=old]').checked = true; };
  await fillItems();
  mq(m, '[data-act=save]').onclick = async () => {
    try {
      const pid = Number(f('page').value);
      const mode = m.el.querySelector('input[name=sh]:checked').value;
      let it;
      if (mode !== 'new' && f('item').value) {
        const target = await getItem(Number(f('item').value));
        if (target && target.lk && !(await unlockFlow())) return;
      }
      if (mode === 'old' && f('item').value) it = await getItem(Number(f('item').value));
      else if (mode === 'row' && f('item').value) {
        it = await newItem(pid, f('title').value.trim() || guessTitle, { parent: Number(f('item').value) });
        expanded.add(Number(f('item').value));
      } else it = await newItem(pid, f('title').value.trim());
      urls.forEach(u => { if (!it.links.some(l => l.url === u)) it.links.push({ url: u, name: '' }); });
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
let suppressClick = 0;
let lastAct = Date.now();       // utolsó érintés / gépelés (időzárhoz)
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
    $('pbar').style.display = 'none';
    $('pager').style.display = 'none';
    $('fab').style.display = 'none';
    return false;
  }
  $('perm').style.display = 'none';
  $('pbar').style.display = '';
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
  if (S.mig_unlock === '1') toast('🔒 Frissítés: az oldalak zárolása megszűnt. Add meg egyszer a PIN-t (felül a 🔒 gomb), és a régi zárt oldal tartalma nyitott lesz.', 7000);
  try { await handleShared(await N.getShared()); } catch (e) { console.warn(e); }
  return true;
}

$('perm-btn').onclick = () => N.openSettings();
$('btn-settings').onclick = () => { if (dbOpen) openSettings(); };

N.addListener('shared', d => { if (dbOpen) handleShared(d); });

const lockMin = () => Math.max(0, num(S.lock_min, 10));
/** A zárt oldalak visszazárása: a nyitott ablakok bezárulnak, a tartalom eltűnik. */
async function lockNow(msg = '') {
  if (!SEC.isUnlocked()) return;
  SEC.lockSession();
  while (modalStack.length) await modalStack[modalStack.length - 1].close();
  freeBlobs();
  await renderAll();
  if (msg) toast(msg);
}
function updateLockBtn() {
  const b = $('btn-lock');
  const show = dbOpen && SEC.securityReady(S) && anyLocked;
  b.style.display = show ? '' : 'none';
  b.textContent = SEC.isUnlocked() ? '🔓' : '🔒';
  b.title = SEC.isUnlocked() ? 'Zárás most' : 'Feloldás';
}
$('btn-lock').onclick = async () => {
  if (SEC.isUnlocked()) await lockNow('🔒 Zárt oldalak lezárva');
  else { await unlockFlow(); lastAct = Date.now(); updateLockBtn(); }
};
for (const ev of ['pointerdown', 'keydown', 'input']) document.addEventListener(ev, () => { lastAct = Date.now(); }, true);
setInterval(() => {
  const lm = lockMin();
  if (lm > 0 && !pickingFile && SEC.isUnlocked() && Date.now() - lastAct > lm * 60e3) lockNow('🔒 Időzár: a zárt oldalak visszazárva').catch(() => {});
}, 5000);

App.addListener('pause', () => {
  lockedOnPause = false;
  if (pickingFile) return;
  if (lockMin() === 0 && SEC.isUnlocked()) { SEC.lockSession(); lockedOnPause = true; }   // 0 perc: kilépéskor azonnal
});
App.addListener('resume', async () => {
  try {
    if (!dbOpen) { await start(); return; }
    if (pickingFile) { pickingFile = false; lastAct = Date.now(); return; }
    if (lockedOnPause) {
      lockedOnPause = false;
      while (modalStack.length) await modalStack[modalStack.length - 1].close();
      freeBlobs();
    } else if (lockMin() > 0 && SEC.isUnlocked() && Date.now() - lastAct > lockMin() * 60e3) {
      await lockNow();                     // a háttérben letelt az időzár
    }
    lastAct = Date.now();
    await renderAll();
    if (Date.now() - lastResync > 10 * 60e3) { lastResync = Date.now(); await resyncAll(); }
    await autoBackup();
  } catch (e) { toast('❌ ' + errText(e)); }
});
App.addListener('backButton', async () => {
  if (modalStack.length) { await modalStack[modalStack.length - 1].close(); return; }
  if (curIdx !== 0) { goTo(0); return; }
  askExit();
});

/** Kilépés megerősítése (vissza gomb a ⏰ oldalon). */
function askExit() {
  const m = modal('🚪 Kilépés', '<p>Kilépsz a Norbi-Jegyzetből?</p>',
    { footer: '<button data-act="no">Mégse</button><button class="pri" data-act="yes">Kilépés</button>' });
  mq(m, '[data-act=no]').onclick = () => m.close();
  mq(m, '[data-act=yes]').onclick = async () => { await m.close(); App.exitApp(); };
}

start().catch(e => { toast('❌ ' + errText(e), 6000); console.error(e); });
bindPager();
