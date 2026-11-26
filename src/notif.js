// Norbi-Jegyzet – értesítések (Capacitor Local Notifications)
//
// Bejegyzésenként egy sorozat: az első jelzés (esedékesség − előre jelzés), utána az újrajelzési
// időközönként, amíg ki nem pipálod (legfeljebb PER_ITEM db előre beütemezve). Ha nincs újrajelzés,
// de van előre jelzés, az esedékesség pillanatában is szól egyet.
// Azonosító: bejegyzés-id × 50 + sorszám. Az app minden indításkor és visszatéréskor újraütemez mindent,
// így a sorozat mindig friss (a telefon újraindítása után a plugin magától visszaállítja a beütemezetteket).

import { LocalNotifications } from '@capacitor/local-notifications';
import { fmtDateTime, countdownText } from './util.js';

export const CHANNEL = 'jegyzet_ertesites';
export const ACTION_TYPE = 'JEGYZET';
const SLOTS = 50;            // azonosító-sáv bejegyzésenként
const PER_ITEM = 24;         // legfeljebb ennyi jelzés bejegyzésenként előre beütemezve
const TOTAL_MAX = 400;       // az Android ~500 időzítőt enged egy appnak
const HORIZON = 120 * 86400e3;   // ennél távolabbi első jelzést még nem ütemezünk (indításkor úgyis frissül)

let ready = false;

export async function initNotifications(onAction) {
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') await LocalNotifications.requestPermissions();
    await LocalNotifications.createChannel({
      id: CHANNEL, name: 'Emlékeztetők', description: 'A Norbi-Jegyzet időzített értesítései',
      importance: 5, visibility: 1, vibration: true, lights: true,
    });
    await LocalNotifications.registerActionTypes({
      types: [{ id: ACTION_TYPE, actions: [{ id: 'done', title: '✔ Kész' }, { id: 'open', title: 'Megnyitás' }] }],
    });
    await LocalNotifications.addListener('localNotificationActionPerformed', a => {
      const itemId = a && a.notification && a.notification.extra ? a.notification.extra.itemId : null;
      if (itemId) onAction(a.actionId, Number(itemId));
    });
    ready = true;
  } catch (e) {
    ready = false;
    console.warn('Értesítések nem érhetők el:', e);
  }
  return ready;
}

export async function notifState() {
  try {
    const p = await LocalNotifications.checkPermissions();
    let exact = 'granted';
    try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch { /* régi Android */ }
    return { display: p.display, exact };
  } catch { return { display: 'unavailable', exact: 'unavailable' }; }
}
export async function askPermissions() {
  try { await LocalNotifications.requestPermissions(); } catch { /* nincs mit tenni */ }
  try { await LocalNotifications.changeExactNotificationSetting(); } catch { /* nincs mit tenni */ }
}

/** Egy bejegyzés jelzési időpontjai (ms), a most utániak. it: {due, lead, renotify, done} – percben. */
export function fireTimes(it, now = Date.now()) {
  if (!it.due || it.done) return [];
  const lead = Math.max(0, it.lead || 0) * 60e3;
  const every = Math.max(0, it.renotify || 0) * 60e3;
  const first = it.due - lead;
  const out = [];
  if (every > 0) {
    let k = 0;
    if (first < now) k = Math.ceil((now - first) / every);
    for (let t = first + k * every; out.length < PER_ITEM; t += every) if (t > now + 1000) out.push(t);
  } else {
    if (first > now + 1000) out.push(first);
    if (lead > 0 && it.due > now + 1000) out.push(it.due);
  }
  return out.filter(t => t - now <= HORIZON || t === out[0]);
}

function buildOne(it, at, k) {
  const locked = !!it.lockedHidden;
  const title = locked ? '🔒 Zárt bejegyzés' : (it.title || '(cím nélkül)');
  const when = fmtDateTime(it.due);
  const left = it.due > at ? countdownText(it.due, 'mix', at) + ' múlva' : 'most esedékes';
  const body = `${it.pageName ? it.pageName + ' · ' : ''}${when} (${left})`;
  const n = {
    id: it.id * SLOTS + k, title, body,
    schedule: { at: new Date(at), allowWhileIdle: true },
    channelId: CHANNEL, actionTypeId: ACTION_TYPE, extra: { itemId: it.id },
    autoCancel: true,
  };
  if (!locked && it.note) n.largeBody = body + '\n\n' + String(it.note).slice(0, 400);
  return n;
}

async function cancelIds(ids) {
  for (let i = 0; i < ids.length; i += 200) {
    await LocalNotifications.cancel({ notifications: ids.slice(i, i + 200).map(id => ({ id })) });
  }
}

/** Egy bejegyzés sorozatának törlése (pl. kipipáláskor, törléskor). */
export async function cancelItem(itemId) {
  if (!ready) return;
  try {
    const ids = [];
    for (let k = 0; k < SLOTS; k++) ids.push(itemId * SLOTS + k);
    await cancelIds(ids);
  } catch (e) { console.warn(e); }
}

/** Egy bejegyzés újraütemezése (szerkesztés után). */
export async function rescheduleItem(it) {
  if (!ready) return;
  await cancelItem(it.id);
  const times = fireTimes(it);
  if (!times.length) return;
  try {
    await LocalNotifications.schedule({ notifications: times.map((t, k) => buildOne(it, t, k)) });
  } catch (e) { console.warn('Ütemezési hiba:', e); }
}

/** Minden értesítés újraütemezése (indításkor, visszatéréskor). items: az időzített, nem kész bejegyzések. */
export async function rescheduleAll(items) {
  if (!ready) return 0;
  try {
    const pend = await LocalNotifications.getPending();
    if (pend.notifications.length) await cancelIds(pend.notifications.map(n => n.id));
  } catch (e) { console.warn(e); }
  const now = Date.now();
  const all = [];
  for (const it of items) fireTimes(it, now).forEach((t, k) => all.push({ it, t, k }));
  all.sort((a, b) => a.t - b.t);
  const list = all.slice(0, TOTAL_MAX).map(x => buildOne(x.it, x.t, x.k));
  for (let i = 0; i < list.length; i += 100) {
    try { await LocalNotifications.schedule({ notifications: list.slice(i, i + 100) }); } catch (e) { console.warn('Ütemezési hiba:', e); }
  }
  return list.length;
}
