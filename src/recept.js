// Norbi-Jegyzet – receptek (v7.4): egy receptoldal beolvasása, a mennyiségek átszámolása. Csak számol és olvas, semmit nem ment.
// Egy recept: { r: 1, n: adagszám | null, ny: 'adag' | 'db'…, time: perc | 0, diff, ing: [{ t } | { g }], steps: [{ t } | { g }], rate, cnt, site, tags }

// ── szöveg ──
const BLOCK_END = /<(?:br|hr|\/p|\/li|\/div|\/h[1-6]|\/tr|\/section|\/article|\/ul|\/ol|\/dd|\/dt)\b[^>]*>/gi;
const tidy = t => String(t || '').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b-\u200d\ufeff\u00ad]/g, '').replace(/[ \t\r\f\v]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
/** HTML-részlet → sima szöveg; a bekezdések végén új sor. */
export function plain(h) {
  let s = String(h == null ? '' : h);
  for (let i = 0; i < 2 && /<[a-z/!]|&(?:#\d+|#x[\da-f]+|[a-z]+\d*);/i.test(s); i++) {
    s = new DOMParser().parseFromString(s.replace(/\n/g, '<br>').replace(BLOCK_END, '$&\n'), 'text/html').body.textContent || '';
  }
  return tidy(s);
}
const one = h => plain(h).replace(/\n/g, ' ').trim();

// ── idő, adag ──
/** ISO 8601 (PT1H30M), szám vagy „1 óra 30 perc” → perc; 0, ha nincs. */
export function recMin(v) {
  if (v == null || v === '') return 0;
  if (Array.isArray(v)) return recMin(v[0]);
  const s = String(v).trim();
  const m = /^P(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?(?:([\d.]+)S)?)?$/i.exec(s);
  if (m) return Math.round((+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) + (+m[4] || 0) / 60);
  if (/^\d+$/.test(s)) return +s;
  const f = x => parseFloat(String(x).replace(',', '.')) || 0;
  const d = /([\d.,]+)\s*(?:nap|days?)/i.exec(s), h = /([\d.,]+)\s*(?:óra|ó\b|h\b|hours?|hrs?)/i.exec(s), p = /(\d+)\s*(?:perc|p\b|min)/i.exec(s);
  return Math.round((d ? f(d[1]) * 1440 : 0) + (h ? f(h[1]) * 60 : 0) + (p ? +p[1] : 0));
}
export function recTime(min) {
  const m = Math.round(Number(min) || 0);
  if (m <= 0) return '';
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), p = m % 60;
  return [d ? `${d} nap` : '', h ? `${h} óra` : '', p ? `${p} perc` : ''].filter(Boolean).join(' ');
}
/** „4 adag”, „4-6 fő”, „24 db”, ["4", "4 adag"] → { n, ny } */
export function recYield(v) {
  const l = (Array.isArray(v) ? v : [v]).map(x => one(x && typeof x === 'object' ? x.value || x.name || '' : x)).filter(Boolean);
  const s = l.find(x => /\d/.test(x) && /[a-záéíóöőúüű]{2}/i.test(x)) || l.find(x => /\d/.test(x)) || '';
  const m = /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+)?\s*([^\d\s(),.;]+(?:\s[^\d\s(),.;]+)?)?/.exec(s);
  const n = m ? parseFloat(m[1].replace(',', '.')) : 0;
  if (!n || n > 500) return { n: null, ny: 'adag' };
  const u = String(m[2] || '').toLowerCase();
  return { n, ny: !u || /^(fő|személy|adag|serving|portion|people|person|port)/.test(u) ? 'adag' : u };
}

// ── lépések, hozzávalók ──
const noNum = t => t.replace(/^\s*(?:(?:\d{1,2}|[ivx]{1,4})\s*[.)]\s+|[-–•*▪●]\s*|(?:lépés|step)\s*\d+\s*[.:]?\s*|\d+\.\s*lépés\s*[.:]?\s*)/i, '').trim();
/** Egybefüggő szöveg lépésekre bontva: bekezdésenként, a hosszú bekezdés mondatonként (a rövid mondatok együtt maradnak). */
export function splitSteps(text) {
  const out = [];
  for (const raw of tidy(text).split('\n')) {
    const l = noNum(raw);
    if (!l || /^\d+\.?$/.test(l)) continue;
    if (l.length <= 260) { out.push(l); continue; }
    let cur = '';
    for (const s of l.split(/(?<=[a-záéíóöőúüű0-9)°"”][.!?])\s+(?=[A-ZÁÉÍÓÖŐÚÜŰ"„])/)) {
      if (cur && cur.length + s.length > 240) { out.push(cur); cur = s; } else cur = cur ? `${cur} ${s}` : s;
    }
    if (cur) out.push(cur);
  }
  return out;
}
function stepsOf(v) {
  if (v == null) return [];
  if (typeof v === 'string') return splitSteps(plain(v)).map(t => ({ t }));
  if (Array.isArray(v)) return v.reduce((a, x) => a.concat(stepsOf(x)), []);
  const type = [].concat(v['@type'] || []).join(' ');
  if (/HowToSection/i.test(type) || (v.itemListElement && !v.text)) {
    const k = stepsOf(v.itemListElement || v.steps), g = one(v.name || '');
    return k.length ? [...(g && /HowToSection/i.test(type) ? [{ g }] : []), ...k] : [];
  }
  return splitSteps(plain(v.text || v.description || v.name || '')).map(t => ({ t }));
}
const ingLine = t => { const s = one(t).replace(/^[-–•*▪●]\s*/, '').replace(/\s+([,;:])/g, '$1').trim(); return !s || /^(undefined|null)$/i.test(s) ? null : /:$/.test(s) && !/\d/.test(s) ? { g: s.replace(/:$/, '') } : { t: s }; };
function ingsOf(v) {
  const l = (Array.isArray(v) ? v : [v]).reduce((a, x) => a.concat(x && typeof x === 'object' ? [x.text || [x.amount, x.unit, x.name].filter(Boolean).join(' ')] : plain(x).split('\n')), []);
  return l.map(ingLine).filter(Boolean);
}

// ── a receptoldal ──
/** A rendezett adat (JSON-LD) néha hibás: vezérlőjelek, megjegyzés, fölösleges vessző. */
function ldParse(t) {
  const s = String(t || '').replace(/^\s*(?:<!--|\/\/\s*<!\[CDATA\[|<!\[CDATA\[)/, '').replace(/(?:-->|\/\/\s*\]\]>|\]\]>)\s*$/, '').trim().replace(/;$/, '');
  try { return JSON.parse(s); } catch { /* javítva újra */ }
  try { return JSON.parse(s.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')); } catch { return null; }
}
function ldFind(o, out, depth = 0) {
  if (!o || typeof o !== 'object' || depth > 8) return;
  if (Array.isArray(o)) { o.forEach(x => ldFind(x, out, depth + 1)); return; }
  if ([].concat(o['@type'] || []).some(t => /(^|[/:])Recipe$/i.test(String(t)))) out.push(o);
  else Object.values(o).forEach(x => ldFind(x, out, depth + 1));
}
const imgOf = v => (!v ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(imgOf).find(Boolean) || '' : imgOf(v.url || v.contentUrl || v['@id']));
const numOf = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const wordsOf = v => (Array.isArray(v) ? v : String(v || '').split(/[,;]/)).map(one).filter(x => x && x.length <= 28);
const abs = (u, base) => { if (!u) return ''; try { const x = new URL(u, base); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
/** Ugyanaz az oldal-e két cím: a követőkódok, a www. és a záró perjel nem számít. */
export function urlKey(u) {
  try {
    const x = new URL(u);
    const q = [...x.searchParams].filter(([k]) => !/^(utm_|fbclid|gclid|ref$|amp$|print)/i.test(k)).map(([k, v]) => `${k}=${v}`).sort().join('&');
    return `${x.hostname.replace(/^(www|m|amp)\./, '')}${x.pathname.replace(/\/(amp\/?)?$/, '')}${q ? '?' + q : ''}`.toLowerCase();
  } catch { return String(u || '').toLowerCase(); }
}
/** Magyar-e a szöveg. */
export const isHu = t => (String(t).match(/(?<![\p{L}])(és|egy|hogy|majd|dkg|db|ek|tk|evőkanál|teáskanál|kiskanál|csipet|gerezd|fej|só|bors|liszt|tojás|cukor|víz|vaj|olaj|hozzávalók|perc|percig|tejföl|hagyma)(?![\p{L}])/giu) || []).length >= 3;

/** html, url → { rec, text, title, img, canon, site, hu }. rec: null, ha az oldalon nincs rendezett receptadat. */
export function recFromHtml(html, url) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const meta = n => { const e = doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`); return e ? String(e.getAttribute('content') || '').trim() : ''; };
  const link = doc.querySelector('link[rel="canonical"]');
  const canon = abs((link && link.getAttribute('href')) || meta('og:url') || url, url) || url;
  const host = (() => { try { return new URL(canon).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const h1 = doc.querySelector('h1');
  const title = (h1 && one(h1.innerHTML)) || one(meta('og:title')) || one(doc.title);
  const res = { rec: null, text: '', title, img: abs(meta('og:image'), url), canon, site: host, hu: true };

  const found = [];
  for (const s of doc.querySelectorAll('script[type*="ld+json"]')) ldFind(ldParse(s.textContent), found);
  let rec = null;
  for (const o of found) {
    const ing = ingsOf(o.recipeIngredient || o.ingredients || []), steps = stepsOf(o.recipeInstructions), y = recYield(o.recipeYield || o.yield);
    const ar = [].concat(o.aggregateRating || [])[0] || {}, best = numOf(ar.bestRating) || 5, rv = numOf(ar.ratingValue);
    const t = recMin(o.totalTime) || recMin(o.prepTime) + recMin(o.cookTime);
    const x = { name: one(o.name || '') || title, img: abs(imgOf(o.image), url) || res.img, r: 1, n: y.n, ny: y.ny, time: t, diff: '', ing, steps,
      rate: rv ? Math.round((best === 5 ? rv : rv / best * 5) * 10) / 10 : 0, cnt: Math.round(numOf(ar.ratingCount) || numOf(ar.reviewCount)),
      tags: [...wordsOf(o.recipeCategory), ...wordsOf(o.recipeCuisine)], kw: wordsOf(o.keywords) };
    if (!rec || ing.length + steps.length > rec.ing.length + rec.steps.length) rec = x;
  }
  if (!rec) {                                   // régebbi oldalak: a szövegben megjelölt mezők (microdata)
    const box = doc.querySelector('[itemtype*="schema.org/Recipe"]');
    if (box) {
      const all = n => [...box.querySelectorAll(`[itemprop="${n}"]`)], val = n => { const e = all(n)[0]; return e ? e.getAttribute('content') || e.getAttribute('datetime') || one(e.innerHTML) : ''; };
      const ing = [...all('recipeIngredient'), ...all('ingredients')].reduce((a, e) => a.concat(ingsOf(e.innerHTML)), []), y = recYield(val('recipeYield'));
      const steps = all('recipeInstructions').reduce((a, e) => a.concat(stepsOf(e.innerHTML)), []), im = all('image')[0];
      rec = { name: val('name') || title, img: abs((im && (im.getAttribute('src') || im.getAttribute('content'))) || '', url) || res.img, r: 1, n: y.n, ny: y.ny,
        time: recMin(val('totalTime')) || recMin(val('prepTime')) + recMin(val('cookTime')), diff: '', ing, steps, rate: numOf(val('ratingValue')), cnt: Math.round(numOf(val('ratingCount')) || numOf(val('reviewCount'))), tags: wordsOf(val('recipeCategory')), kw: [] };
    }
  }
  const nIng = rec ? rec.ing.filter(x => x.t).length : 0, len = rec ? rec.steps.reduce((a, x) => a + (x.t || '').length, 0) : 0;
  if (rec && nIng >= 2 && len >= 40) res.rec = rec;

  doc.querySelectorAll('script,style,noscript,nav,header,footer,aside,form,iframe,svg,button,select,[class*="comment"],[id*="comment"]').forEach(e => e.remove());
  res.text = doc.body ? plain(doc.body.innerHTML.slice(0, 1500000)) : '';
  const lang = String(doc.documentElement.getAttribute('lang') || '').toLowerCase();
  res.hu = lang.startsWith('hu') || isHu(res.rec ? [...res.rec.ing, ...res.rec.steps].map(x => x.t || x.g).join(' ') : res.text);
  return res;
}
/** Hosszú oldalból a recept környéke (hogy az AI-nak ne kelljen az egész oldalt elolvasnia). */
export function recPart(text, max = 14000) {
  const t = String(text || '');
  if (t.length <= max) return t;
  const k = t.search(/hozzávaló|ingredients|zutaten|ingrédients|ingredienti/i);
  return k < 0 ? t.slice(0, max) : t.slice(Math.max(0, k - 2500), Math.max(0, k - 2500) + max);
}

// ── mennyiségek átszámolása ──
const VF = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const NUM = String.raw`(?:\d{1,3}(?:[ .]\d{3})+(?!\d)|\d+\s+\d\/\d|\d+\/\d+|\d+(?:[.,]\d+)?\s?[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])`;
const METR = 'dkg|dk|deka|kg|kiló|mg|gr|gramm|g|ml|cl|dl|liter|l';
const UNIT = `${METR}|darab|db|evőkanál|ek|teáskanál|tk|kávéskanál|kk|mokkáskanál|mk|kiskanál|nagykanál|kanál|csésze|bögre|pohár|csipet|gerezd|fej|szál|csokor|csomag|cs|csom|tasak|doboz|konzerv|szelet|marék|üveg|kocka|rúd|cm|cups?|tbsp|tsp|oz|lbs?`;
// nem mennyiség: 20%-os, 2-es, 1,5 cm-es
const NOT = String.raw`(?![\d.,/]*\d)(?!\s*%)(?!\s*(?:cm|mm)?-?(?:[aeoöá]?s)(?![\p{L}]))(?!-[\p{L}])(?!\s*(?:${UNIT})-[\p{L}])`;
const RE_HEAD = new RegExp(`^(\\s*(?:(?:kb|cca|ca|kbelül|körülbelül|legalább|min|max)\\.?\\s*)?)(${NUM})(?:(\\s*[-–]\\s*)(${NUM}))?${NOT}`, 'iu');
const RE_MID = new RegExp(`(^|[\\s:,–-])(${NUM})(?:(\\s*[-–]\\s*)(${NUM}))?(?=\\s*(?:${UNIT})(?![\\p{L}-]))`, 'iu');
function qVal(s) {
  const t = String(s).trim();
  if (/^\d{1,3}(?:[ .]\d{3})+$/.test(t)) return +t.replace(/[ .]/g, '');
  const mix = /^(\d+)\s+(\d)\/(\d)$/.exec(t);
  if (mix) return +mix[1] + mix[2] / mix[3];
  const fr = /^(\d+)\/(\d+)$/.exec(t);
  if (fr) return fr[1] / fr[2];
  const v = t.slice(-1) in VF ? VF[t.slice(-1)] : 0, r = v ? t.slice(0, -1).trim() : t;
  return (r ? parseFloat(r.replace(',', '.')) : 0) + v;
}
const dec = (v, d) => String(+v.toFixed(d)).replace('.', ',');
function qTxt(v, metric) {
  if (v >= 20) return String(Math.round(v));
  if (Math.abs(v - Math.round(v)) < 0.03 && v >= 0.97) return String(Math.round(v));
  if (!metric) {
    const w = Math.floor(v), f = v - w, hit = Object.entries(VF).find(([, x]) => Math.abs(x - f) < 0.03);
    if (hit) return w ? `${w} ${hit[0]}` : hit[0];
  }
  return v >= 10 ? dec(v, 1) : v >= 0.1 ? dec(v, 2) : dec(v, 3);
}
/** Egy hozzávaló sora f-szeres mennyiségre. Visszatérés: { t, ch } – ch: változott-e. A bizonytalan sor változatlan marad. */
export function recScale(text, f) {
  const s = String(text || '');
  if (!f || Math.abs(f - 1) < 1e-6) return { t: s, ch: false };
  const metric = rest => new RegExp(`^\\s*(?:${METR})(?![\\p{L}])`, 'iu').test(rest);
  const put = (a, sep, b, rest) => { const mt = metric(rest); return qTxt(qVal(a) * f, mt) + (b ? sep + qTxt(qVal(b) * f, mt) : ''); };
  const h = RE_HEAD.exec(s);
  if (h && qVal(h[2]) > 0) { const rest = s.slice(h[0].length); return { t: `${h[1]}${put(h[2].trim(), h[3], h[4], rest)}${/^\s*$/.test(rest) || /^\s/.test(rest) || !/\s$/.test(h[0]) ? '' : ' '}${rest}`, ch: true }; }
  const np = s.replace(/\([^)]*\)/g, x => '('.padEnd(x.length, '_'));       // a zárójelben álló szám a csomag mérete, azt nem számolja
  const m = RE_MID.exec(np);
  if (m && qVal(m[2]) > 0) { const k = m.index + m[1].length, e = m.index + m[0].length, rest = s.slice(e); return { t: `${s.slice(0, k)}${put(m[2].trim(), m[3], m[4], rest)}${/^\s/.test(rest) || !/\s$/.test(m[0]) ? '' : ' '}${rest}`, ch: true }; }
  return { t: s, ch: false };
}

// ── besorolás blokkba (név és kategória alapján) ──
// [kulcs, ikon, alapnév, ráismerés az étel nevére, ráismerés a blokk nevére]
export const REC_BLOCKS = [
  ['leves', '🍲', 'Levesek', /leves|gulyás(?!os|hús)|halászlé|húslé|soup/i, /leves/i],
  ['hus', '🥩', 'Húsételek', /hús|csirke|marha|sertés|pörkölt|paprikás|kacsa|liba|pulyka|fasír|kolbász|bárány|oldalas|tarja|karaj|steak|csülök|nyúl|vadas|töltött|tokány|pecseny|flekken|stroganoff/i, /hús/i],
  ['hal', '🐟', 'Halételek', /(^|[^\p{L}])hal(?!o|á|v)|lazac|ponty|tonhal|harcsa|pisztráng|keszeg|garnél|fogas(?!kerék)/iu, /(^|[^\p{L}])hal/iu],
  ['fozelek', '🥔', 'Főzelékek, köretek', /főzelék|köret|püré|rizottó|rizs|krumpli|burgonya|lecsó|zöldség|rakott|tócsni|lapcsánka/i, /főzel|köret/i],
  ['teszta', '🍝', 'Tészták', /tészta|spagetti|lasagne|makaróni|penne|nokedli|galuska|gnocchi|carbonara|bolognai|csusza|pasta/i, /tészt/i],
  ['salata', '🥗', 'Saláták, hidegtálak', /saláta|hidegtál|szendvics|körözött|hummusz|pástétom|mártogatós|tojáskrém/i, /salát|hideg/i],
  ['sos', '🥐', 'Sós sütemények, pékáruk', /pogácsa|kenyér|kifli|zsemle|pizza|lángos|bagett|focaccia|perec|pékár|sós(?!k)|sajtos rúd|stangli|péksüt/i, /sós|pék|kenyér/i],
  ['edes', '🍰', 'Sütemények, desszertek', /desszert|sütemény|süti|torta|keksz|muffin|palacsinta|édes|krémes|piskóta|bejgli|fagylalt|fagyi|puding|csoki|csokol|brownie|pite|rétes|fánk|kalács|szelet|golyó|gombóc|tiramisu|kuglóf|linzer|cake|cookie/i, /sütem|dessz|édes|torta/i],
  ['befozes', '🫙', 'Befőzés, savanyúság', /lekvár|befőtt|savanyúság|savanyú ubork|kovászos ubork|befőz|dzsem|csatni|ecetes/i, /befőz|savany/i],
  ['ital', '🥤', 'Italok', /limonádé|szörp|koktél|smoothie|turmix|puncs|(^|[^\p{L}])(tea|kávé|ital|likőr)($|[^\p{L}])/iu, /ital/i],
];
const ORDER = ['befozes', 'leves', 'ital', 'sos', 'salata', 'edes', 'hal', 'teszta', 'hus', 'fozelek'];
/** A legjobban illő blokk kulcsa; '' ha nem dönthető el. Előbb az étel neve, utána az oldal saját kategóriái. */
export function recKind(name, tags = []) {
  for (const t of [name, ...tags]) for (const k of ORDER) if (REC_BLOCKS.find(x => x[0] === k)[3].test(String(t || ''))) return k;
  return '';
}

/** A recept olvasható szövegként (kereséshez, áthelyezéshez, AI-kérdéshez). */
export function recText(r, { steps = true, head = true } = {}) {
  const l = [];
  if (head) { const a = [recTime(r.time), r.n ? `${r.n} ${r.ny || 'adag'}` : '', r.diff].filter(Boolean).join(' · '); if (a) l.push(a); l.push('Hozzávalók:'); }
  for (const x of r.ing || []) l.push(x.g ? `${x.g}:` : `– ${x.t}`);
  if (steps) { l.push('Elkészítés:'); let n = 0; for (const x of r.steps || []) l.push(x.g ? `${x.g}:` : `${++n}. ${x.t}`); if (r.my) l.push(`Megjegyzésem: ${r.my}`); }
  return l.join('\n');
}
/** Az AI által rendezett recept számai szerepelnek-e az oldal szövegében? Visszatérés: a kérdéses sorok. */
export function recCheck(rec, src) {
  const norm = t => String(t || '').toLowerCase().replace(/(\d)\s*([½¼¾⅓⅔⅛])/g, '$1 $2').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').replace(/⅓/g, '1/3').replace(/⅔/g, '2/3').replace(/⅛/g, '1/8').replace(/(\d)[.,](\d)/g, '$1,$2');
  const s = norm(src), nums = new Set(s.match(/\d+(?:[,/]\d+)?/g) || []);
  return (rec.ing || []).filter(x => x.t && (norm(x.t).match(/\d+(?:[,/]\d+)?/g) || []).some(n => !nums.has(n))).map(x => x.t);
}
