// Norbi-Jegyzet – segédfüggvények (DOM-mentes részük Node-ban is tesztelhető)

export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export const $ = id => document.getElementById(id);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');

/** Ezres-elválasztás szóközzel (magyar szokás), tizedesvesszővel. */
export function fmtNum(v, dec = 0) {
  const neg = v < 0;
  const s = Math.abs(v).toFixed(dec);
  const [i, f] = s.split('.');
  const ii = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '−' : '') + ii + (f ? ',' + f : '');
}

const HU_DAYS = ['vasárnap', 'hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat'];

/** 2026. 12. 05. (péntek) 08:00 */
export function fmtDateTime(ms, withDay = true) {
  const d = new Date(ms);
  return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())}.` +
    (withDay ? ` (${HU_DAYS[d.getDay()]})` : '') + ` ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fmtStamp(ms = Date.now()) {          // fájlnévhez: 2026-11-26_1153
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}
/** <input type=date> és <input type=time> értékei ↔ ezredmásodperc (helyi idő) */
export function toDateInput(ms) { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
export function toTimeInput(ms) { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
export function fromInputs(dateStr, timeStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
  if (!m) return null;
  const t = /^(\d{2}):(\d{2})/.exec(timeStr || '') || [0, '09', '00'];
  return new Date(+m[1], +m[2] - 1, +m[3], +t[1], +t[2], 0, 0).getTime();
}

// ── ismétlődés ────────────────────────────────────────────────────────────────
export const RECUR_LABEL = { '': 'nincs', day: 'naponta', week: 'hetente', month: 'havonta', year: 'évente', ndays: 'minden N. napon' };

function addMonthsClamped(d, n) {
  const day = d.getDate();
  const r = new Date(d.getTime());
  r.setDate(1);
  r.setMonth(r.getMonth() + n);
  const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(day, last));
  return r;
}

/**
 * Egy lépés az ismétlődésben (dir = +1 előre, -1 vissza). A hónap/év a hónap napját megtartja,
 * a hónap végére igazítva (jan. 31. → febr. 28.). A napi/heti lépés a helyi időt tartja (nyári időszámításkor is).
 */
export function stepRecur(ms, recur, n = 1, dir = 1, anchorDay = null) {
  const d = new Date(ms);
  n = Math.max(1, Math.floor(n || 1));
  switch (recur) {
    case 'day': d.setDate(d.getDate() + dir); return d.getTime();
    case 'ndays': d.setDate(d.getDate() + dir * n); return d.getTime();
    case 'week': d.setDate(d.getDate() + dir * 7); return d.getTime();
    case 'month': {
      const r = addMonthsClamped(d, dir);
      if (anchorDay) {               // az eredeti nap visszaállítása, ha a hónap engedi (jan 31 → feb 28 → márc 31)
        const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
        r.setDate(Math.min(anchorDay, last));
      }
      return r.getTime();
    }
    case 'year': {
      const r = addMonthsClamped(d, 12 * dir);
      if (anchorDay) {
        const last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
        r.setDate(Math.min(anchorDay, last));
      }
      return r.getTime();
    }
    default: return ms;
  }
}

/** A következő esedékesség: legalább egy lépés előre, és addig lép, amíg a jövőbe nem ér. */
export function nextDue(ms, recur, n, now = Date.now(), anchorDay = null) {
  if (!recur) return ms;
  let t = stepRecur(ms, recur, n, 1, anchorDay);
  let guard = 0;
  while (t <= now && guard++ < 5000) t = stepRecur(t, recur, n, 1, anchorDay);
  return t;
}

// ── visszaszámláló ────────────────────────────────────────────────────────────
export const CD_MODES = ['mix', 'sec', 'min', 'hour', 'day'];
export const CD_LABEL = { mix: 'vegyes', sec: 'másodperc', min: 'perc', hour: 'óra', day: 'nap' };

/** Naptári különbség év/hónap/nap/óra/perc/mp-ben (a → b, b > a). */
function calDiff(a, b) {
  const A = new Date(a), B = new Date(b);
  let months = (B.getFullYear() - A.getFullYear()) * 12 + (B.getMonth() - A.getMonth());
  let mid = addMonthsClamped(A, months);
  if (mid.getTime() > b) { months--; mid = addMonthsClamped(A, months); }
  let rest = b - mid.getTime();
  const days = Math.floor(rest / DAY); rest -= days * DAY;
  const hours = Math.floor(rest / HOUR); rest -= hours * HOUR;
  const mins = Math.floor(rest / MIN); rest -= mins * MIN;
  const secs = Math.floor(rest / 1000);
  return { years: Math.floor(months / 12), months: months % 12, days, hours, mins, secs };
}

function mixText(a, b) {
  const d = calDiff(a, b);
  const parts = [[d.years, 'év'], [d.months, 'hónap'], [d.days, 'nap'], [d.hours, 'óra'], [d.mins, 'perc'], [d.secs, 'mp']];
  const i = parts.findIndex(p => p[0] > 0);
  if (i < 0) return '0 mp';
  const out = [`${parts[i][0]} ${parts[i][1]}`];
  if (i + 1 < parts.length && parts[i + 1][0] > 0 && i < 5) out.push(`${parts[i + 1][0]} ${parts[i + 1][1]}`);
  return out.join(' ');
}

/** A visszaszámláló szövege az adott nézetben. Lejártnál: „⚠ lejárt 2 órája” / „−7 487 perc”. */
export function countdownText(due, mode, now = Date.now()) {
  const diff = due - now;
  if (mode === 'mix') {
    if (diff >= 0) return mixText(now, due);
    return '⚠ lejárt ' + agoText(due, now);
  }
  const s = diff / 1000;
  switch (mode) {
    case 'sec': return fmtNum(Math.trunc(s)) + ' mp';
    case 'min': return fmtNum(Math.trunc(s / 60)) + ' perc';
    case 'hour': return fmtNum(s / 3600, 1) + ' óra';
    case 'day': return fmtNum(s / 86400, 1) + ' nap';
    default: return mixText(now, due);
  }
}

/** „2 órája”, „3 napja”… (a legnagyobb egység) */
export function agoText(due, now = Date.now()) {
  const d = calDiff(due, now);
  if (d.years) return `${d.years} éve`;
  if (d.months) return `${d.months} hónapja`;
  if (d.days) return `${d.days} napja`;
  if (d.hours) return `${d.hours} órája`;
  if (d.mins) return `${d.mins} perce`;
  return 'épp most';
}

/** Szín-osztály: lejárt (szürke), kevés idő (piros), egyébként normál. */
export function urgencyClass(due, redHours, now = Date.now()) {
  if (due < now) return 'cd-over';
  if (due - now < redHours * HOUR) return 'cd-red';
  return '';
}

/** Perc → „1 nap”, „2 óra”, „30 perc” */
export function fmtMinutes(m) {
  m = Math.round(m || 0);
  if (!m) return '0 perc';
  if (m % 1440 === 0) return `${m / 1440} nap`;
  if (m % 60 === 0) return `${m / 60} óra`;
  return `${m} perc`;
}
/** Perc → „2 óránként”, „naponta”, „30 percenként” */
export function fmtEvery(m) {
  m = Math.round(m || 0);
  if (m && m % 1440 === 0) return m === 1440 ? 'naponta' : `${m / 1440} naponta`;
  if (m && m % 60 === 0) return m === 60 ? 'óránként' : `${m / 60} óránként`;
  return `${m} percenként`;
}
/** Perc → [érték, egység] a számmező+egység párhoz */
export function splitMinutes(m) {
  m = Math.round(m || 0);
  if (m && m % 1440 === 0) return [m / 1440, 'day'];
  if (m && m % 60 === 0) return [m / 60, 'hour'];
  return [m, 'min'];
}
export const UNIT_MIN = { min: 1, hour: 60, day: 1440 };

export function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/** Linkek kiszedése szövegből */
export function extractUrls(text) {
  return (String(text || '').match(/https?:\/\/[^\s<>"']+/gi) || []).map(u => u.replace(/[),.;:!?]+$/, ''));
}
