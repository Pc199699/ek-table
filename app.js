/* Ek Table prototype v2 · app.js (built from v2build/src/*.js) · plain vanilla JS, no dependencies */
(function () {
'use strict';

/* ---- src/01_core.js ---- */
/* ===== 01 core: utils, i18n, storage, clock, event store, reducer ===== */
const D = window.EK_DATA || { menu: { items: [], combos: [], settings: {}, externalOffers: [], restaurantOffers: [], restaurant: {} }, strings: { strings: {}, _meta: { languages: {}, status: {} } }, extra: {} };
const MENU = D.menu;
const byId = {}; MENU.items.forEach(i => { byId[i.id] = i; });
const LANGS = ['en', 'hi', 'kn', 'ta', 'te'];
const LANG_NAMES = Object.assign({ en: 'English', hi: 'हिन्दी', kn: 'ಕನ್ನಡ', ta: 'தமிழ்', te: 'తెలుగు' }, (D.strings._meta || {}).languages || {});
const WAITER = 'Ravi', TABLE = 12, MANAGER = 'Mr. Kumar', CASHIER = 'Lakshmi', CHEF = 'Shankar';
const REST = MENU.restaurant || {};
const MIN = 60000;
// T+0 = Friday 4 Dec 2026, 8:00 pm IST (14:30 UTC)
const T0 = Date.UTC(2026, 11, 4, 14, 30);

let CUR_LANG = 'en';
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function t(key, vars, lang) {
  lang = lang || CUR_LANG;
  const e = (D.strings.strings || {})[key] || (D.extra || {})[key];
  let s = e ? (e[lang] || e.en) : key;
  const v = Object.assign({ waiter: WAITER, table: TABLE, restaurant: REST.name || 'Swaad Family Kitchen', area: 'Indiranagar' }, vars || {});
  return s.replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
}
// T(): escaped for HTML (vars may hold user text)
function T(key, vars, lang) {
  const safe = {}; if (vars) for (const k in vars) safe[k] = vars[k]; return esc(t(key, safe, lang));
}
function hasKey(key) { return !!((D.strings.strings || {})[key] || (D.extra || {})[key]); }
function isMT(lang) { const st = ((D.strings._meta || {}).status || {})[lang]; return lang !== 'en' && st !== 'reviewed'; }
function dishName(id, lang) { const it = byId[id]; if (!it) return id; lang = lang || CUR_LANG; return (it.names && it.names[lang]) || it.name; }
function uid(p) { return (p || 'e') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'; }
const INR = (() => { try { return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 }); } catch (e) { return { format: n => String(n) }; } })();
function rs(paise) {
  const neg = paise < 0; const p = Math.abs(Math.round(paise));
  const r = Math.floor(p / 100), d = p % 100;
  return (neg ? '−' : '') + '₹' + INR.format(r) + (d ? '.' + String(d).padStart(2, '0') : '');
}
function fmtTime(ms, lang) {
  lang = lang || CUR_LANG;
  try { return new Intl.DateTimeFormat((lang || 'en') + '-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(ms)); }
  catch (e) { const d = new Date(ms + 5.5 * 3600000); let h = d.getUTCHours() % 12 || 12; return h + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }
}
function tPlus(ms) { const m = Math.floor((ms - T0) / MIN); return 'T' + (m < 0 ? '−' + (-m) : '+' + m); }
function whenOf(ms) { // for combo/offer validity
  const d = new Date(ms + 5.5 * 3600000); const dow = d.getUTCDay() || 7;
  return { dow, hhmm: String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') };
}
function mins(ms) { return Math.max(0, Math.floor(ms / MIN)); }

/* ---- storage, all wrapped ---- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const SS = {
  get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};
let BC = null; try { BC = new BroadcastChannel('ek2'); } catch (e) { BC = null; }
function bcPost(msg) { try { if (BC) BC.postMessage(msg); } catch (e) { } }
const K = { log: 'ek2.log', devs: 'ek2.devs', clock: 'ek2.clock', pres: 'ek2.pres' };

/* ---- demo clock (shared by all tabs) ---- */
let CLOCK = LS.get(K.clock, null) || { baseReal: Date.now(), baseSim: T0 - 4 * MIN, speed: 1, paused: false };
function now() { return CLOCK.paused ? CLOCK.baseSim : CLOCK.baseSim + (Date.now() - CLOCK.baseReal) * CLOCK.speed; }
function setClock(patch) {
  const cur = now();
  CLOCK = Object.assign({}, CLOCK, { baseReal: Date.now(), baseSim: cur }, patch);
  if (patch.baseSim != null) CLOCK.baseSim = patch.baseSim;
  LS.set(K.clock, CLOCK); bcPost({ k: 'clock' }); scheduleRender();
}
function jumpTo(simMs) { if (simMs > now() || true) setClock({ baseSim: simMs }); }

/* ---- event store ---- */
let LOG = []; let IDS = new Set(); let VERSION = 0;
function sortLog() { LOG.sort((a, b) => a.at - b.at || a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); }
function mergeIn(evts) {
  let n = 0;
  for (const e of evts || []) if (e && e.id && !IDS.has(e.id)) { LOG.push(e); IDS.add(e.id); n++; }
  if (n) { sortLog(); VERSION++; }
  return n;
}
function loadLog() { LOG = []; IDS = new Set(); mergeIn(LS.get(K.log, [])); VERSION++; }
function persistLog() { LS.set(K.log, LOG); }
let LAST_TS = 0;
function mkEv(type, p, by, opt) {
  opt = opt || {};
  LAST_TS = Math.max(Date.now() * 1000, LAST_TS + 1);   // monotonic tie-break for events at the same sim time
  return { id: opt.id || uid('ev'), type, at: opt.at != null ? opt.at : Math.round(now()), ts: LAST_TS, by: by || {}, p: p || {} };
}
function appendEvents(evts) {
  mergeIn(LS.get(K.log, []));                 // pick up anything another tab wrote
  const fresh = evts.filter(e => !IDS.has(e.id));
  // Within one batch, also drop repeated ids (double tap)
  const seen = new Set(); const uniq = fresh.filter(e => !seen.has(e.id) && seen.add(e.id));
  if (!uniq.length) return 0;
  mergeIn(uniq); persistLog(); bcPost({ k: 'ev', evts: uniq }); scheduleRender();
  return uniq.length;
}

/* ---- device-local storage (each simulated phone has its own) ---- */
const DEVICES = [
  { id: 'priya', kind: 'guest', label: "Priya's iPhone", owner: 'Priya', short: 'Priya' },
  { id: 'rahul', kind: 'guest', label: "Rahul's Android", owner: 'Rahul', short: 'Rahul' },
  { id: 'karthik', kind: 'guest', label: "Karthik's Android · incognito", owner: 'Karthik', short: 'Karthik', incognito: true },
  { id: 'murugan', kind: 'guest', label: "Murugan's Android · weak signal", owner: 'Murugan', short: 'Murugan' },
  { id: 'hh', kind: 'hh', label: "Ravi's handheld", short: 'Ravi HH' },
  { id: 'mgr', kind: 'mgr', label: 'Manager · Mr. Kumar', short: 'Kumar' },
  { id: 'kds', kind: 'kds', label: 'Kitchen display · Shankar', short: 'Kitchen' },
  { id: 'pos', kind: 'pos', label: 'Counter POS · Lakshmi', short: 'Counter' },
];
const DEV = {}; DEVICES.forEach(d => { DEV[d.id] = d; });
function defaultDev(id) {
  return { token: null, lang: 'en', size: 1, contrast: false, easy: false, power: 'on', offAt: null, online: true, offlineAt: null,
    queue: [], drafts: [], scanned: null, tab: 'menu', closingSeen: null, usual: null, sessionSeen: 0, lastSid: 0 };
}
let DEVS = LS.get(K.devs, {}) || {};
function dev(id) { if (!DEVS[id]) DEVS[id] = defaultDev(id); return DEVS[id]; }
function saveDevs() { LS.set(K.devs, DEVS); bcPost({ k: 'devs' }); scheduleRender(); }
function devUpdate(id, fn) { const fresh = LS.get(K.devs, null); if (fresh) DEVS = fresh; fn(dev(id)); saveDevs(); }
function devPatch(id, patch) { devUpdate(id, d => Object.assign(d, patch)); }

/* ---- reducer ---- */
function freshSession(sid) {
  return { status: 'closed', sid: sid || 0, openedAt: null, openedBy: null, party: null, openNeeds: [], openRequested: null,
    persons: {}, porder: [], tokens: {}, items: {}, iorder: [], seq: 0, rounds: [], tickets: [], requests: [], claims: [],
    offersShown: [], honoured: null, sc: null, scLog: [], payments: [], lock: null, feedback: [], receipts: [], notices: [],
    history: [], delays: [], mgrOverride: null, posQueueSynced: 0 };
}
function freshState() {
  return { sim: { autopilot: true, posOnline: true, printerOnline: true, waiterBusy: false, payMode: 'success', mapError: false, soldOut: {}, prices: {} },
    s: freshSession(0), sidCounter: 0, lastClosing: null, browsing: {} };
}
const H = {};   // handlers: H[type](st, e)
let STATE_CACHE = { v: -1, st: null };
function getState() {
  if (STATE_CACHE.v === VERSION) return STATE_CACHE.st;
  const st = reduce(LOG); STATE_CACHE = { v: VERSION, st }; return st;
}
function reduce(log) {
  const st = freshState();
  for (const e of log) { const h = H[e.type]; if (h) { try { h(st, e); } catch (err) { console.warn('reducer', e.type, err); } } }
  return st;
}
function hist(s, e, text) { s.history.push({ at: e.at, text }); }
function byName(e) { return (e.by && e.by.name) || (e.p && e.p.byName) || ''; }

H['sim.set'] = (st, e) => { st.sim[e.p.key] = e.p.value; };
H['menu.soldout'] = (st, e) => { if (e.p.on) st.sim.soldOut[e.p.menuId] = e.at; else delete st.sim.soldOut[e.p.menuId]; };
H['menu.price'] = (st, e) => { if (e.p.price == null) delete st.sim.prices[e.p.menuId]; else st.sim.prices[e.p.menuId] = e.p.price; };
H['table.openRequest'] = (st, e) => { if (st.s.status !== 'open') st.s.openRequested = { at: e.at, by: byName(e) }; };
H['table.open'] = (st, e) => {
  if (st.s.status === 'open') return;
  const sid = ++st.sidCounter; const s = freshSession(sid); st.s = s;
  s.status = 'open'; s.openedAt = e.at; s.openedBy = byName(e) || WAITER; s.party = e.p.party || null; s.openNeeds = e.p.needs || [];
  if (s.openNeeds.includes('high_chair')) s.requests.push({ id: 'rq-hc-' + sid, kind: 'high_chair', sub: null, byName: WAITER, staff: true, askedAt: e.at, status: 'asked', nudges: 0 });
  hist(s, e, 'Table opened by ' + s.openedBy);
};
H['table.clear'] = (st, e) => {
  const s = st.s; if (s.status !== 'open') return;
  st.lastClosing = closingSummary(s, e.at);
  st.s = freshSession(s.sid); st.s.closedAt = e.at; st.s.closedSid = s.sid;
};
H['person.add'] = (st, e) => {
  const s = st.s; if (s.status !== 'open' || s.persons[e.p.id]) return;
  const p = { id: e.p.id, name: e.p.name, addedBy: e.p.addedBy || null, addedByStaff: !!e.p.staff, hasDevice: !!e.p.hasDevice, needs: Object.assign({ allergies: [] }, e.p.needs || {}),
    prefs: e.p.prefs || null, joinedAt: e.at, order: s.porder.length, waiterOrders: false };
  s.persons[p.id] = p; s.porder.push(p.id);
  hist(s, e, p.name + (p.hasDevice ? ' joined' : ' added by ' + (p.addedBy || '?')));
};
H['person.update'] = (st, e) => {
  const p = st.s.persons[e.p.id]; if (!p) return;
  if (e.p.needs) p.needs = Object.assign({ allergies: [] }, p.needs, e.p.needs);
  if (e.p.prefs) p.prefs = Object.assign({}, p.prefs || {}, e.p.prefs);
  if (e.p.name) p.name = e.p.name;
  if (e.p.waiterOrders != null) p.waiterOrders = e.p.waiterOrders;
};
H['token.bind'] = (st, e) => {
  const s = st.s; const { token, deviceId, personId, mode } = e.p; const p = s.persons[personId]; if (!p || s.status !== 'open') return;
  for (const tk of Object.values(s.tokens)) {
    if (tk.token !== token && tk.personIds.includes(personId)) {
      tk.personIds = tk.personIds.filter(x => x !== personId);
      if (tk.active === personId) tk.active = tk.personIds[0] || null;
      tk.lost = tk.lost || []; if (!tk.lost.includes(personId)) tk.lost.push(personId);
    }
  }
  const tk = s.tokens[token] || (s.tokens[token] = { token, deviceId, personIds: [], active: null, owner: null, createdAt: e.at, lost: [] });
  if (!tk.personIds.includes(personId)) tk.personIds.push(personId);
  tk.lost = (tk.lost || []).filter(x => x !== personId);
  tk.active = personId; tk.deviceId = deviceId;
  if (mode === 'join' || mode === 'claim') { p.hasDevice = true; if (!tk.owner) tk.owner = personId; }
  p.token = token; p.lastActiveAt = e.at;
  if (mode === 'claim') hist(s, e, p.name + ' reclaimed on ' + (DEV[deviceId] ? DEV[deviceId].label : deviceId));
};
H['token.active'] = (st, e) => { const tk = st.s.tokens[e.p.token]; if (tk && tk.personIds.includes(e.p.personId)) tk.active = e.p.personId; };
H['claim.request'] = (st, e) => { st.s.claims.push({ id: e.p.id, personId: e.p.personId, token: e.p.token, deviceId: e.p.deviceId, status: 'pending', at: e.at }); };
H['claim.resolve'] = (st, e) => {
  const c = st.s.claims.find(x => x.id === e.p.id); if (!c || c.status !== 'pending') return;
  c.status = e.p.ok ? 'approved' : 'denied'; c.by = byName(e);
  if (e.p.ok) H['token.bind'](st, { at: e.at, p: { token: c.token, deviceId: c.deviceId, personId: c.personId, mode: 'claim' } });
};
H['claim.cancel'] = (st, e) => { const c = st.s.claims.find(x => x.id === e.p.id); if (c && c.status === 'pending') c.status = 'cancelled'; };

function priceNow(st, menuId) { const o = st.sim.prices[menuId]; return o != null ? o : byId[menuId].price; }
H['item.add'] = (st, e) => {
  const s = st.s; if (s.status !== 'open') return; const m = byId[e.p.menuId]; if (!m) return;
  const it = { id: e.p.id || e.id, menuId: m.id, qty: Math.max(1, e.p.qty || 1), portion: e.p.portion === 'half' && m.half ? 'half' : 'full', mods: Object.assign({}, e.p.mods || {}),
    forWhom: e.p.forWhom || 'TABLE', byPid: e.p.byPid || null, byName: byName(e), via: e.p.via || (e.by && e.by.device) || null, staff: !!e.p.staff,
    addedAt: e.at, seq: ++s.seq, course: m.course, status: 'draft', round: null, fire: null, kept: e.p.kept || [], needsOk: !!e.p.needsOk,
    billable: true, editedBy: null, preOpen: !!e.p.preOpen, note: e.p.note || '', priceAtAdd: priceNow(st, m.id) };
  if (s.items[it.id]) return;
  s.items[it.id] = it; s.iorder.push(it.id);
};
H['item.edit'] = (st, e) => {
  const it = st.s.items[e.p.id]; if (!it || !(it.status === 'draft' || it.status === 'sent')) return;
  const ch = e.p.changes || {};
  if (ch.qty != null) { if (ch.qty <= 0) { it.status = 'cancelled'; it.removedBy = byName(e); return; } it.qty = ch.qty; }
  if (ch.portion) it.portion = ch.portion === 'half' && byId[it.menuId].half ? 'half' : 'full';
  if (ch.mods) it.mods = Object.assign({}, it.mods, ch.mods);
  if (ch.menuId && byId[ch.menuId]) { it.menuId = ch.menuId; it.course = byId[ch.menuId].course; it.kept = []; }
  if (ch.forWhom) it.forWhom = ch.forWhom;
  if (ch.kept) it.kept = ch.kept;
  it.editedBy = byName(e); it.editedAt = e.at;
};
H['item.remove'] = (st, e) => {
  const s = st.s; const it = s.items[e.p.id]; if (!it || !(it.status === 'draft' || it.status === 'sent')) return;
  it.status = 'cancelled'; it.removedBy = byName(e);
  if (it.byPid && e.by && e.by.pid !== it.byPid) s.notices.push({ id: e.id, to: it.byPid, by: byName(e), menuId: it.menuId, qty: it.qty, at: e.at });
};
H['item.allow'] = (st, e) => { const it = st.s.items[e.p.id]; if (it && it.status === 'draft') { it.needsOk = false; it.allowedBy = byName(e); } };

function roundOf(s, n) { return s.rounds.find(r => r.n === n); }
H['round.send'] = (st, e) => {
  const s = st.s; if (s.status !== 'open') return; const n = e.p.n;
  if (roundOf(s, n)) return;                                    // already sent: idempotent
  const items = s.iorder.map(id => s.items[id]).filter(it => it.status === 'draft' && !it.needsOk && !st.sim.soldOut[it.menuId]);
  if (!items.length) return;
  const r = { n, status: 'sent', sentAt: e.at, sentBy: byName(e), sentByPid: e.by.pid || null, holdMains: !!e.p.holdMains, eldersFirst: !!e.p.eldersFirst,
    itemIds: items.map(i => i.id), confirmedAt: null, confirmedBy: null, ack: {} };
  items.forEach(it => { it.status = 'sent'; it.round = n; it.unitPaise = (it.portion === 'half' ? byId[it.menuId].half : priceNow(st, it.menuId)) * 100; });
  s.rounds.push(r); hist(s, e, 'Round ' + n + ' sent by ' + r.sentBy);
};
H['round.setHold'] = (st, e) => { const r = roundOf(st.s, e.p.n); if (r && r.status === 'sent') r.holdMains = !!e.p.holdMains; };
function groupRange(items) { // mains + breads fired together arrive together
  const lo = Math.max(...items.map(i => byId[i.menuId].prep[0])), hi = Math.max(...items.map(i => byId[i.menuId].prep[1]));
  return [lo, hi];
}
function startItems(s, items, at) {
  const mainsGroup = items.filter(i => i.course === 'mains' || i.course === 'breads');
  const hasMain = mainsGroup.some(i => i.course === 'mains');
  const gr = hasMain && mainsGroup.length ? groupRange(mainsGroup) : null;
  for (const it of items) {
    it.status = 'cooking'; it.startAt = at;
    it.range = (gr && (it.course === 'mains' || it.course === 'breads')) ? gr.slice() : byId[it.menuId].prep.slice();
  }
}
function ticketLines(s, items) {
  return items.map(it => ({ itemId: it.id, menuId: it.menuId, qty: it.qty, portion: it.portion, mods: Object.assign({}, it.mods), forWhom: it.forWhom, course: it.course, station: byId[it.menuId].station, fire: it.fire }));
}
function printVia(st) { return st.sim.posOnline ? 'pos' : (st.sim.printerOnline ? 'local' : 'readout'); }
function addTicket(st, t) {
  const s = st.s; t.printedVia = t.printedVia || printVia(st); t.posSynced = st.sim.posOnline; t.bumped = false;
  s.tickets.push(t); return t;
}
H['round.confirm'] = (st, e) => {
  const s = st.s; const r = roundOf(s, e.p.n); if (!r || r.status !== 'sent') return;   // compare-and-set
  r.status = 'confirmed'; r.confirmedAt = e.at; r.confirmedBy = byName(e); r.confirmRole = e.by.role; r.ack = e.p.ack || {};
  const items = r.itemIds.map(id => s.items[id]).filter(it => it && it.status === 'sent');
  const onlyDesserts = items.every(i => i.course === 'desserts');
  const hasMains = items.some(i => i.course === 'mains');
  const now_ = [], held = [];
  for (const it of items) {
    let hold = false;
    if (it.course === 'desserts') hold = !onlyDesserts && !e.p.fireDesserts;
    else if ((it.course === 'mains' || (it.course === 'breads' && hasMains)) && r.holdMains) hold = true;
    it.fire = hold ? 'held' : 'now'; it.confirmedAt = e.at;
    it.allergyAck = !!r.ack[it.id];
    if (hold) { it.status = 'held'; held.push(it); } else now_.push(it);
  }
  startItems(s, now_, e.at);
  const kitchen = items.filter(i => byId[i.menuId].station !== 'bar'), bar = items.filter(i => byId[i.menuId].station === 'bar');
  let firedOld = [];
  if (e.p.fireDesserts) {
    s.requests.filter(q => q.kind === 'ready_course' && q.sub === 'desserts' && q.status !== 'done').forEach(q => { q.status = 'done'; q.doneAt = e.at; q.doneBy = byName(e); });
    firedOld = Object.values(s.items).filter(i => i.status === 'held' && i.course === 'desserts' && i.round !== r.n);
    firedOld.forEach(i => { i.fire = 'fired'; i.firedAt = e.at; });
    startItems(s, firedOld, e.at);
  }
  if (kitchen.length || firedOld.length) addTicket(st, { id: 'T12-R' + r.n + '-K', kind: 'NEW', station: 'kitchen', round: r.n, at: e.at, by: r.confirmedBy, lines: ticketLines(s, kitchen), fireHeld: ticketLines(s, firedOld) });
  if (bar.length) addTicket(st, { id: 'T12-R' + r.n + '-B', kind: 'NEW', station: 'bar', round: r.n, at: e.at, by: r.confirmedBy, lines: ticketLines(s, bar) });
  hist(s, e, 'Round ' + r.n + ' confirmed by ' + r.confirmedBy);
};
H['round.fire'] = (st, e) => {
  const s = st.s; const course = e.p.course;
  const held = Object.values(s.items).filter(i => i.status === 'held' && (course === 'desserts' ? i.course === 'desserts' : (i.course === 'mains' || i.course === 'breads')) && (e.p.n == null || i.round === e.p.n));
  if (!held.length) return;
  held.forEach(i => { i.fire = 'fired'; i.firedAt = e.at; });
  startItems(s, held, e.at);
  const rounds = [...new Set(held.map(i => i.round))];
  addTicket(st, { id: 'T12-FIRE-' + course + '-R' + rounds.join('-'), kind: 'FIRE', station: 'kitchen', round: rounds[0], course, at: e.at, by: byName(e), lines: ticketLines(s, held) });
  s.requests.filter(q => q.kind === 'ready_course' && q.sub === course && q.status !== 'done').forEach(q => { q.status = 'done'; q.doneAt = e.at; q.doneBy = byName(e); });
  hist(s, e, 'Fired ' + course + ' by ' + byName(e));
};
function modsText(it, mods) {
  mods = mods || it.mods || {}; const out = [];
  if (it.portion === 'half') out.push('HALF');
  if (mods.jain) out.push('JAIN'); if (mods.noCashew) out.push('NO CASHEW'); if (mods.noGhee) out.push('NO GHEE'); if (mods.lessSalt) out.push('LESS SALT');
  if (mods.spice && mods.spice !== 'chef') out.push({ none: 'NO SPICE', mild: 'LESS SPICY', hot: 'EXTRA SPICY' }[mods.spice] || '');
  if (mods.serveFirst) out.push('SERVE FIRST');
  return out.filter(Boolean);
}
H['item.change'] = (st, e) => {
  const s = st.s; const it = s.items[e.p.id]; if (!it || ['draft', 'cancelled', 'served', 'returned'].includes(it.status)) return;
  if (it.status === 'sent') { H['item.edit'](st, e); return; }
  const house = byId[it.menuId].spicy >= 2 ? 'MEDIUM' : byId[it.menuId].spicy === 1 ? 'MILD' : 'NO SPICE';   // the kitchen's usual level, as Ravi describes it
  const before = modsText(it).join(' ') || house;
  const ch = e.p.changes || {};
  if (ch.mods) it.mods = Object.assign({}, it.mods, ch.mods);
  if (ch.qty) it.qty = ch.qty;
  const after = modsText(it).join(' ');
  it.changedAfter = byName(e); it.changedAt = e.at; it.changeText = before + ' → ' + after;
  addTicket(st, { id: 'T12-CHANGE-' + it.id + '-' + e.id.slice(-4), kind: 'CHANGE', station: byId[it.menuId].station === 'bar' ? 'bar' : 'kitchen', round: it.round, at: e.at, by: byName(e),
    lines: ticketLines(s, [it]), change: { before, after, held: it.status === 'held' } });
};
H['item.void'] = (st, e) => {
  const s = st.s; const it = s.items[e.p.id]; if (!it || ['draft', 'sent', 'cancelled'].includes(it.status)) return;
  it.status = 'cancelled'; it.voidedBy = byName(e); it.voidReason = e.p.reason || '';
  addTicket(st, { id: 'T12-VOID-' + it.id, kind: 'VOID', station: byId[it.menuId].station === 'bar' ? 'bar' : 'kitchen', round: it.round, at: e.at, by: byName(e), lines: ticketLines(s, [it]), reason: e.p.reason || '' });
};
H['item.ready'] = (st, e) => { for (const id of e.p.ids || []) { const it = st.s.items[id]; if (it && it.status === 'cooking') { it.status = 'ready'; it.readyAt = e.at; } } };
H['item.serve'] = (st, e) => {
  const s = st.s;
  for (const id of e.p.ids || []) {
    const it = s.items[id]; if (!it || !['cooking', 'ready'].includes(it.status)) continue;
    it.status = 'served'; it.servedAt = e.at; it.servedBy = byName(e); if (!it.readyAt) it.readyAt = e.at;
    if ((e.p.readBack || []).includes(id)) it.readBack = true;
    if (it.remakeOf) { const o = s.items[it.remakeOf]; if (o && o.problem) { o.problem.status = 'resolved'; o.problem.resolvedAt = e.at; } }
  }
};
H['item.stuck'] = (st, e) => { const it = st.s.items[e.p.id]; if (it) it.stuck = !!e.p.on; };
H['item.ack'] = (st, e) => { const it = st.s.items[e.p.id]; if (it) it.lateAck = e.at; };
H['item.problem'] = (st, e) => {
  const s = st.s; const it = s.items[e.p.id]; if (!it || it.problem) return;
  it.problem = { reason: e.p.reason, came: e.p.came || null, by: byName(e), at: e.at, status: 'open' };
  s.requests.push({ id: 'rq-pb-' + it.id, kind: 'problem', sub: e.p.reason, itemId: it.id, came: e.p.came || null, byName: byName(e), byPid: e.by.pid || null, askedAt: e.at, status: 'asked', nudges: 0 });
};
H['item.remake'] = (st, e) => {
  const s = st.s; const it = s.items[e.p.id]; if (!it || !it.problem || it.problem.status !== 'open') return;
  it.problem.status = 'remaking'; it.problem.remakeAt = e.at;
  if (it.problem.came) {
    const wid = 'wrong-' + it.id;
    s.items[wid] = { id: wid, menuId: it.problem.came, qty: 1, portion: 'full', mods: {}, forWhom: it.forWhom, byPid: null, byName: 'kitchen', addedAt: e.at, seq: ++s.seq, course: byId[it.problem.came].course,
      status: 'returned', round: it.round, billable: false, wrongFor: it.id, kept: [] };
    s.iorder.push(wid);
  }
  const rid = 'remake-' + it.id;
  const r = { id: rid, menuId: it.menuId, qty: 1, portion: it.portion, mods: Object.assign({}, it.mods), forWhom: it.forWhom, byPid: it.byPid, byName: it.byName, addedAt: e.at, seq: ++s.seq, course: it.course,
    status: 'cooking', round: it.round, billable: false, remakeOf: it.id, priority: true, fire: 'now', kept: [] };
  s.items[rid] = r; s.iorder.push(rid); startItems(s, [r], e.at);
  addTicket(st, { id: 'T12-REMAKE-' + it.id, kind: 'REMAKE', station: 'kitchen', round: it.round, at: e.at, by: byName(e), lines: ticketLines(s, [r]), wrong: it.problem.came });
  s.requests.filter(q => q.itemId === it.id && q.status !== 'done').forEach(q => { q.status = 'done'; q.doneAt = e.at; q.doneBy = byName(e); });
};
H['request.add'] = (st, e) => {
  const s = st.s; if (s.status !== 'open') return;
  const open = s.requests.find(q => q.kind === e.p.kind && (q.sub || null) === (e.p.sub || null) && (q.forPid || null) === (e.p.forPid || null) && q.status !== 'done');
  if (open) { open.nudges = (open.nudges || 0) + 1; open.lastNudgeAt = e.at; if (e.p.note) open.note = (open.note ? open.note + ' · ' : '') + e.p.note; return; }
  s.requests.push({ id: e.p.id || e.id, kind: e.p.kind, sub: e.p.sub || null, forPid: e.p.forPid || null, note: e.p.note || '', byName: byName(e), byPid: e.by.pid || null, staff: !!e.p.staff, askedAt: e.at, status: 'asked', nudges: 0, menuId: e.p.menuId || null });
  if (e.p.kind === 'order_for' && e.p.forPid && s.persons[e.p.forPid]) s.persons[e.p.forPid].waiterOrders = true;
};
H['request.remind'] = (st, e) => { const q = st.s.requests.find(x => x.id === e.p.id); if (q && q.status !== 'done') { q.nudges = (q.nudges || 0) + 1; q.lastNudgeAt = e.at; } };
H['request.seen'] = (st, e) => { const q = st.s.requests.find(x => x.id === e.p.id); if (q && q.status === 'asked') { q.status = 'seen'; q.seenAt = e.at; q.seenBy = byName(e); } };
H['request.done'] = (st, e) => {
  const q = st.s.requests.find(x => x.id === e.p.id); if (!q || q.status === 'done') return;
  if (!q.seenAt) q.seenAt = e.at; q.status = 'done'; q.doneAt = e.at; q.doneBy = byName(e);
  if (q.kind === 'order_for' && q.forPid && st.s.persons[q.forPid]) st.s.persons[q.forPid].waiterOrders = false;
};
H['offer.shown'] = (st, e) => { const s = st.s; if (!s.offersShown.find(o => o.comboId === e.p.comboId)) s.offersShown.push({ comboId: e.p.comboId, at: e.at, units: e.p.units, saving: e.p.saving }); };
H['offer.honour'] = (st, e) => { st.s.honoured = { at: e.at, by: byName(e) }; };
H['sc.set'] = (st, e) => {
  const s = st.s; if (s.lock && s.lock.channel !== 'counter') return;
  if (!e.p.pct && !e.p.amount) { s.sc = null; s.scLog.push({ at: e.at, by: byName(e), text: 'none' }); return; }
  s.sc = { pct: e.p.pct || null, amount: e.p.amount || null, chosenBy: byName(e), at: e.at }; s.scLog.push({ at: e.at, by: byName(e), text: e.p.pct ? e.p.pct + '%' : '₹' + e.p.amount });
};
H['sc.remove'] = (st, e) => { const s = st.s; if (!s.sc) return; s.scLog.push({ at: e.at, by: byName(e), text: 'removed (' + (e.p.reason || "guest's choice") + ')', role: e.by.role }); s.scRemoved = { at: e.at, by: byName(e), role: e.by.role, was: s.sc }; s.sc = null; };
H['pay.lock'] = (st, e) => {
  const s = st.s; if (s.lock) { s.lockFails = (s.lockFails || 0) + 1; return; }   // compare-and-set
  const pay = { id: e.p.id, channel: e.p.channel, method: e.p.method || null, payer: e.p.payer || byName(e), payerPid: e.p.payerPid || null, amount: e.p.amount, covers: e.p.covers || { kind: 'rest' },
    status: 'in_progress', startedAt: e.at, by: byName(e), place: e.p.channel };
  s.payments.push(pay); s.lock = { id: pay.id, channel: pay.channel, holder: pay.payer, at: e.at, due: e.p.due };
};
H['pay.update'] = (st, e) => { const p = st.s.payments.find(x => x.id === e.p.id); if (p && p.status === 'in_progress') { if (e.p.amount != null) p.amount = e.p.amount; if (e.p.method) p.method = e.p.method; } };
H['pay.result'] = (st, e) => {
  const s = st.s; const p = s.payments.find(x => x.id === e.p.id); if (!p || ['success', 'failed', 'cancelled', 'declined', 'not_received'].includes(p.status)) return;
  p.status = e.p.status; p.endedAt = e.at; p.ref = e.p.ref || p.ref; if (e.p.method) p.method = e.p.method;
  if (e.p.cashGiven != null) { p.cashGiven = e.p.cashGiven; p.change = e.p.cashGiven - p.amount; }
  if (e.p.status === 'pending') { p.pendingAt = e.at; return; }
  if (s.lock && s.lock.id === p.id) s.lock = null;
};
H['pay.cancel'] = (st, e) => { const s = st.s; const p = s.payments.find(x => x.id === e.p.id); if (!p || !['in_progress', 'pending'].includes(p.status)) return; p.status = e.p.notReceived ? 'not_received' : 'cancelled'; p.endedAt = e.at; p.cancelBy = byName(e); if (s.lock && s.lock.id === p.id) s.lock = null; };
H['receipt.send'] = (st, e) => { st.s.receipts.push({ at: e.at, masked: e.p.masked, offers: !!e.p.offers, by: byName(e) }); };
H['feedback'] = (st, e) => { st.s.feedback.push({ at: e.at, easy: e.p.easy, stars: e.p.stars, note: e.p.note || '' }); };
H['delay.add'] = (st, e) => { st.s.delays.push({ station: e.p.station, min: e.p.min, at: e.at, reason: e.p.reason || 'busy' }); };
H['pos.sync'] = (st, e) => { st.s.tickets.forEach(t => { if (!t.posSynced) { t.posSynced = true; t.syncedAt = e.at; } }); };
H['mgr.override'] = (st, e) => { st.s.mgrOverride = { at: e.at, reason: e.p.reason || '' }; };
H['notice.seen'] = (st, e) => { const n = st.s.notices.find(x => x.id === e.p.id); if (n) n.seen = true; };
H['remake.comp'] = (st, e) => { const it = st.s.items[e.p.id]; if (it) it.comped = { at: e.at, by: byName(e) }; };

function closingSummary(s, at) {
  const people = s.porder.map(id => s.persons[id]);
  const items = Object.values(s.items).filter(i => !['cancelled', 'draft'].includes(i.status) && !i.remakeOf && i.status !== 'returned');
  const food = items.filter(i => byId[i.menuId].course !== 'drinks');
  const jainPeople = people.filter(p => p.needs.jain).map(p => ({ name: p.name, n: food.filter(i => i.forWhom === p.id).reduce((a, i) => a + i.qty, 0) + food.filter(i => i.forWhom === 'TABLE' && i.mods.jain).reduce((a, i) => a + i.qty, 0) }));
  const allergyPeople = people.filter(p => (p.needs.allergies || []).length).map(p => ({ name: p.name, allergy: p.needs.allergies[0] }));
  return { at, sid: s.sid, people: people.length, rounds: s.rounds.filter(r => r.status === 'confirmed').length, everyone: people.every(p => items.some(i => i.forWhom === p.id)), jain: jainPeople, allergy: allergyPeople,
    usual: items.filter(i => i.billable !== false).map(i => ({ menuId: i.menuId, qty: i.qty, mods: i.mods })) };
}

/* ---- src/02_pricing.js ---- */
/* ===== 02 pricing: lifted from /home/claude/sim/pricing_v2_check.mjs (integer paise) =====
   Changes from the reference: unitPrice() uses the price locked at send (l.unitPaise) when present,
   and a 'preview' flag lets Table check include draft lines. Everything else is as written. */
const unitPrice = (l) => (l.unitPaise != null ? l.unitPaise : (l.portion === 'half' ? byId[l.menuId].half : byId[l.menuId].price) * 100);
const billable = (l) => l.billable !== false && l.status !== 'cancelled' && l.status !== 'returned' && (l.status !== 'draft' || l.preview);

function comboValid(c, when) { return c.valid.days.includes(when.dow) && when.hhmm >= c.valid.from && when.hhmm <= c.valid.to; }

function bestPrice(lines, when, combos = MENU.combos) {
  const units = [];
  for (const l of lines) if (billable(l) && !byId[l.menuId].mrp && l.portion !== 'half') for (let q = 0; q < l.qty; q++) units.push({ lineId: l.id, menuId: l.menuId, personId: l.forWhom, seq: l.seq, q });
  units.sort((a, b) => a.seq - b.seq || a.q - b.q);
  const active = combos.filter(c => comboValid(c, when));
  const keyOf = (c, u) => c.samePerson ? u.menuId + '@' + u.personId : u.menuId;
  const pool = {};
  for (const u of units) for (const c of active) { const k = keyOf(c, u); (pool[c.id + '|' + k] ||= []).push(u); }
  const used = new Set(); const memo = new Map();
  const persons = [...new Set(units.map(u => u.personId))];
  function options(c) {
    const groups = c.samePerson ? persons : [null]; const out = [];
    for (const p of groups) {
      let partial = [[]];
      for (const comp of c.components) {
        const next = [];
        for (const pick of partial) for (const id of comp.ids) {
          const free = (pool[c.id + '|' + (p ? id + '@' + p : id)] || []).filter(u => !used.has(u) && !pick.includes(u));
          if (free.length >= comp.qty) next.push([...pick, ...free.slice(0, comp.qty)]);
        }
        partial = next; if (!partial.length) break;
      }
      out.push(...partial);
    }
    return out;
  }
  const saving = (c, us) => { const sep = us.reduce((s, u) => s + byId[u.menuId].price * 100, 0); return c.type === 'fixed_price' ? sep - c.price * 100 : Math.min(c.amountOff * 100, sep); };
  function search() {
    const key = [...used].map(u => u.lineId + ':' + u.q).sort().join(',');
    if (memo.has(key)) return memo.get(key);
    let best = { save: 0, picks: [] };
    for (const c of active) for (const us of options(c)) {
      const s = saving(c, us); if (s <= 0) continue;
      us.forEach(u => used.add(u)); const r = search(); us.forEach(u => used.delete(u));
      const total = s + r.save;
      if (total > best.save || (total === best.save && r.picks.length + 1 < best.picks.length)) best = { save: total, picks: [{ comboId: c.id, units: us, saving: s }, ...r.picks] };
    }
    memo.set(key, best); return best;
  }
  return search();
}

function allocate(best) {
  const off = new Map();
  for (const p of best.picks) {
    const tot = p.units.reduce((s, u) => s + byId[u.menuId].price * 100, 0);
    const raw = p.units.map(u => p.saving * byId[u.menuId].price * 100 / tot);
    const fl = raw.map(Math.floor); let rem = p.saving - fl.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - fl[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rem).forEach(([, i]) => fl[i]++);
    p.units.forEach((u, i) => { const k = u.lineId; off.set(k, (off.get(k) || 0) + fl[i]); });
  }
  return off;
}

const pct = (base, r) => Math.round(base * r);
function billFor(session, when) {
  const lines = session.items.filter(billable);
  const best = bestPrice(session.items, when);
  const items = lines.filter(l => !byId[l.menuId].mrp).reduce((s, l) => s + unitPrice(l) * l.qty, 0);
  const mrp = lines.filter(l => byId[l.menuId].mrp).reduce((s, l) => s + unitPrice(l) * l.qty, 0);
  const foodAfter = items - best.save;
  const gst = pct(foodAfter, MENU.settings.gstRate);
  const sc = session.serviceCharge ? (session.serviceCharge.amount != null ? session.serviceCharge.amount * 100 : pct(foodAfter, session.serviceCharge.pct / 100)) : 0;
  const scGst = pct(sc, MENU.settings.gstRate);
  const exact = foodAfter + gst + mrp + sc + scGst;
  const total = Math.floor((exact + 50) / 100) * 100;
  const paid = (session.payments || []).filter(p => p.status === 'success').reduce((s, p) => s + p.amount, 0);
  return { items, offers: best.save, picks: best.picks, foodAfter, gst, mrp, sc, scGst, exact, roundOff: total - exact, total, paid, due: total - paid, best };
}

function notFor(it, line, p) {
  if (p.veg && !it.veg) return 'vegetarian';
  if (p.jain && !(it.jain === 'yes' || (it.jain === 'can' && line.mods?.jain))) return 'Jain';
  if ((p.allergies || []).some(a => (it.allergens.includes(a) && !(line.mods && line.mods.noCashew && a === 'cashew')) || (a === 'cashew' && it.mayContain.includes('nuts')))) return 'allergy';
  if (p.kidNoSpice && it.spicy >= 2) return 'no spice';
  if (p.diabetic && it.course === 'desserts' && !it.sugarFree) return 'diabetic';
  return null;
}

// Per-person shares in paise (unrounded), the core of splitByPerson().
function personShares(session, when, people) {
  const b = billFor(session, when); const off = allocate(bestPrice(session.items, when));
  const share = Object.fromEntries(people.map(p => [p.id, 0]));
  for (const l of session.items.filter(billable)) {
    const it = byId[l.menuId]; let v = unitPrice(l) * l.qty - (off.get(l.id) || 0);
    if (!it.mrp) v = v + pct(v, MENU.settings.gstRate) + (b.sc ? Math.round(v * b.sc / b.foodAfter * 1.05) : 0);
    let who = l.forWhom === 'TABLE' ? (l.sharers || people.filter(p => !notFor(it, l, p)).map(p => p.id)) : [l.forWhom];
    who = who.filter(id => id in share); if (!who.length) who = people.map(p => p.id);
    const each = Math.floor(v / who.length); let rem = v - each * who.length;
    who.forEach(id => { share[id] += each + (rem-- > 0 ? 1 : 0); });
  }
  return { share, bill: b };
}
function splitByPerson(session, when, people) {
  const { share, bill: b } = personShares(session, when, people);
  const ids = people.map(p => p.id); const r = {};
  let acc = 0; ids.forEach((id, i) => { r[id] = i < ids.length - 1 ? Math.round(share[id] / 100) * 100 : b.total - acc; acc += r[id]; });
  return r;
}
// By-item part payment: discounted value + 5% GST on food lines, MRP as is; service charge stays with the remainder.
function byItemAmount(session, when, lineIds) {
  const off = allocate(bestPrice(session.items, when)); let food = 0, mrp = 0;
  for (const l of session.items.filter(billable)) if (lineIds.includes(l.id)) {
    const v = unitPrice(l) * l.qty - (off.get(l.id) || 0);
    if (byId[l.menuId].mrp) mrp += v; else food += v;
  }
  return Math.round((food + pct(food, 0.05) + mrp) / 100) * 100;
}
function offerStatus(o, when, b) {
  if (!o.accepted) return { ok: false, reason: o.scope };
  const w = o.valid.find(v => v.days.includes(when.dow) && when.hhmm >= v.from && when.hhmm < v.to);
  if (!w) return { ok: false, reason: 'Not valid tonight' };
  if (o.kind === 'percent_off_food') return { ok: true, saving: pct(b.items, o.percent / 100), comboSaving: b.offers };
  return { ok: true };
}

/* ---- src/03_domain.js ---- */
/* ===== 03 domain: people, conflicts, timing, alerts, bill views ===== */
function people(s) { return s.porder.map(id => s.persons[id]).filter(Boolean); }
function pName(s, pid) { if (pid === 'TABLE') return t('common.for_table'); const p = s.persons[pid]; return p ? p.name : '?'; }
function findPerson(s, name) { const n = String(name).trim().toLowerCase(); return people(s).find(p => p.name.toLowerCase() === n || p.name.toLowerCase().split(' ')[0] === n.split(' ')[0] && n.length > 2 && p.name.toLowerCase().startsWith(n)); }
function isKid(p) { return !!(p && p.needs && p.needs.kid); }
function isUnder6(p) { return isKid(p) && p.needs.ageBand === 'under6'; }
function splitPerson(p) { const n = p.needs || {}; return { id: p.id, veg: !!(n.vegetarian || n.jain), jain: !!n.jain, allergies: n.allergies || [], kidNoSpice: !!(n.kid || n.noSpice), diabetic: !!n.diabetic }; }
function liveItems(s) { return s.iorder.map(id => s.items[id]).filter(i => i && i.status !== 'cancelled'); }
function draftItems(s) { return liveItems(s).filter(i => i.status === 'draft'); }
function nextRoundN(s) { return s.rounds.length + 1; }
function qtyOf(items) { return items.reduce((a, i) => a + i.qty, 0); }

/* allergen codes in menu vocabulary → strings */
function allergenLabel(a) {
  const map = { dairy: 'allergen.milk', cashew: 'allergen.cashew', peanut: 'allergen.peanut', nuts: 'allergen.tree_nuts', gluten: 'allergen.gluten', egg: 'mark.egg', fish: 'x.fish' };
  return t(map[a] || a);
}
function ingredientLabel(c) { return c === 'onion_garlic' ? t('ingredient.onion_garlic') : c === 'root_veg' ? t('ingredient.root_veg') : t('x.not_listed'); }
function allergyMatch(m, a) { return m.allergens.includes(a) || ((a === 'cashew' || a === 'nuts') && (m.mayContain || []).includes('nuts')) || (a === 'nuts' && m.allergens.includes('cashew')); }

/* Conflict engine: check(menuId, mods, person) → [{need, level, text, fix, swap}] */
function conflicts(menuId, mods, p, s, lineCtx) {
  const m = byId[menuId]; const n = (p && p.needs) || {}; const out = []; mods = mods || {};
  if (!m || !p) return out;
  if ((n.vegetarian || n.jain) && !m.veg) out.push({ need: 'vegetarian', level: 'conflict', text: t('needs.vegetarian') + ' · ' + t('mark.nonveg') });
  if (n.jain) {
    if (m.jain === 'can' && !mods.jain) out.push({ need: 'jain', level: 'fixable', text: t('warn.conflict', { need: 'Jain', ingredient: ingredientLabel('onion_garlic') }), fix: { jain: true }, fixLabel: t('sheet.make_jain') });
    else if (m.jain === 'no') out.push({ need: 'jain', level: 'conflict', text: t('mark.jain_no') + ' (' + m.jainWhy.map(ingredientLabel).join(', ') + ')' });
  }
  if (n.noOnionGarlic && m.jain === 'no' && m.jainWhy.includes('onion_garlic')) out.push({ need: 'noOnionGarlic', level: 'conflict', text: t('needs.no_onion_garlic') });
  if (n.diabetic && !m.sugarFree && (m.course === 'drinks' || m.course === 'desserts')) {
    const swap = m.course === 'drinks' ? 'masala_chaas' : 'kulfi_no_sugar';
    out.push({ need: 'diabetic', level: m.sugarFreeOption ? 'fixable' : 'conflict', text: t('warn.conflict', { need: t('needs.diabetic'), ingredient: t('mark.has_sugar').toLowerCase() }), swap: menuId === swap ? null : swap });
  }
  if ((n.kid || n.noSpice) && m.spicy >= 1 && mods.spice !== 'none') {
    if (m.spiceAdjustable) out.push({ need: 'noSpice', level: 'fixable', text: t('sheet.spice_none') + ' · ' + t('mark.spicy'), fix: { spice: 'none' }, fixLabel: t('sheet.spice_none') });
    else if (m.spicy >= 2) out.push({ need: 'noSpice', level: 'conflict', text: t('needs.kid') + ' · ' + t('mark.spicy') });
  }
  for (const a of (n.allergies || [])) {
    if (typeof a !== 'string') continue;
    if (!allergyMatch(m, a)) continue;
    const removable = (m.removable || []).includes(a);
    if (removable && ((a === 'cashew' && mods.noCashew) || (a === 'dairy' && mods.noGhee))) out.push({ need: 'allergy', allergen: a, level: 'removed', text: t('x.allergy_caps') + ': ' + allergenLabel(a).toUpperCase() + ' · ' + (a === 'cashew' ? t('sheet.no_cashew') : t('sheet.no_ghee')) });
    else if (removable) out.push({ need: 'allergy', allergen: a, level: 'fixable', text: t('mark.contains', { allergens: allergenLabel(a) }), fix: a === 'cashew' ? { noCashew: true } : { noGhee: true }, fixLabel: a === 'cashew' ? t('sheet.no_cashew') : t('sheet.no_ghee') });
    else out.push({ need: 'allergy', allergen: a, level: 'conflict', text: t('mark.contains', { allergens: allergenLabel(a) }) });
  }
  // kid already has a drink (S09)
  if (isKid(p) && m.course === 'drinks' && s) {
    const other = liveItems(s).find(i => i.forWhom === p.id && byId[i.menuId].course === 'drinks' && i.menuId !== menuId && (!lineCtx || i.id !== lineCtx.id) && !byId[i.menuId].mrp);
    if (other) out.push({ need: 'kid_drink', level: 'conflict', text: t('x.kid_drink', { name: p.name, dish: dishName(other.menuId) }) });
  }
  return out;
}
function autoMods(menuId, p) {
  const m = byId[menuId]; const n = (p && p.needs) || {}; const mods = {};
  if (!m || !p) return mods;
  if (n.jain && m.jain === 'can') mods.jain = true;
  if ((n.kid || n.noSpice) && m.spiceAdjustable) mods.spice = 'none';
  if ((n.allergies || []).includes('cashew') && (m.removable || []).includes('cashew')) mods.noCashew = true;
  if (isUnder6(p) && m.kid && (m.course === 'starters' || m.course === 'drinks')) mods.serveFirst = true;
  return mods;
}
/* Shared plates: who it is not for, and whether they have their own */
function sharedNotFor(s, it) {
  const m = byId[it.menuId]; const out = [];
  if (it.forWhom !== 'TABLE') return out;
  for (const p of people(s)) {
    const r = notFor(m, it, splitPerson(p));
    if (r) out.push({ pid: p.id, name: p.name, reason: r });
  }
  return out;
}
function notForText(m, r) {
  if (r === 'Jain') return m.jain === 'no' ? m.jainWhy.map(ingredientLabel).join(', ') : t('mark.jain_can');
  if (r === 'allergy') return m.allergens.filter(a => a !== 'dairy').map(allergenLabel).join(', ') || allergenLabel('nuts');
  if (r === 'vegetarian') return t('mark.nonveg');
  if (r === 'diabetic') return t('mark.has_sugar');
  if (r === 'no spice') return t('mark.spicy');
  return r;
}
function ownSuitable(s, pid, reason) {
  const p = s.persons[pid];
  return liveItems(s).filter(i => i.forWhom === pid && !i.remakeOf && i.status !== 'returned' && !notFor(byId[i.menuId], i, splitPerson(p)));
}
/* Line flags shown on every surface */
function lineFlags(s, it) {
  const m = byId[it.menuId]; const f = []; const p = s.persons[it.forWhom];
  if (it.portion === 'half') f.push({ k: 'half', text: t('sheet.half', { price: m.half }).split('·')[0].trim() });
  if (it.mods.jain || (p && p.needs.jain && m.jain === 'yes')) f.push({ k: 'jain', text: (it.status === 'served' ? t('mark.jain_yes') + ' ✓' : t('mark.jain_yes')) });
  if (it.mods.spice && it.mods.spice !== 'chef') f.push({ k: 'spice', text: { none: t('sheet.spice_none'), mild: t('sheet.spice_mild'), hot: t('sheet.spice_hot') }[it.mods.spice] });
  if (it.mods.lessSalt) f.push({ k: 'mod', text: t('sheet.less_salt') });
  if (it.mods.noGhee) f.push({ k: 'mod', text: t('sheet.no_ghee') });
  if (it.mods.noCashew) f.push({ k: 'allergy', text: t('x.allergy_caps') + ': ' + allergenLabel('cashew').toUpperCase() + ' · ' + t('sheet.no_cashew') + (it.status === 'served' && it.readBack ? ' ✓' : '') });
  if (it.mods.serveFirst) f.push({ k: 'first', text: t('status.kids_first') });
  if (p) for (const a of (p.needs.allergies || [])) if (typeof a === 'string' && allergyMatch(m, a) && !(a === 'cashew' && it.mods.noCashew)) f.push({ k: 'allergy', text: t('x.allergy_caps') + ': ' + allergenLabel(a).toUpperCase() });
  for (const k of (it.kept || [])) { const tx = { diabetic: t('needs.diabetic').split('·')[0].trim() + ' · ' + t('mark.has_sugar'), kid_drink: t('people.kid_tag') + ' · ' + t('x.course_drinks'), jain: t('mark.jain_no'), vegetarian: t('mark.nonveg'), noSpice: t('mark.spicy'), allergy: 'ALLERGY', noOnionGarlic: t('ingredient.onion_garlic') }[k]; if (tx) f.push({ k: 'kept', text: tx }); }
  if (p && p.needs.diabetic && m.id === 'kulfi_no_sugar') f.push({ k: 'mod', text: t('x.milk_sugars') });
  if (m.mrp) f.push({ k: 'mrp', text: t('mark.mrp') });
  if (it.note) f.push({ k: 'note', text: '“' + it.note + '”' });
  return f;
}
function itemNeedsCount(items, s) {
  const c = { jain: 0, allergy: 0, kid: 0, diabetic: 0, first: 0 };
  for (const it of items) {
    const p = s.persons[it.forWhom]; const m = byId[it.menuId];
    if (it.mods.jain || (p && p.needs.jain)) c.jain += it.qty;
    if (p && (p.needs.allergies || []).some(a => allergyMatch(m, a))) c.allergy += 1;
    if (p && p.needs.kid) c.kid += it.qty;
    if (p && p.needs.diabetic) c.diabetic += 1;
    if (it.mods.serveFirst) c.first += it.qty;
  }
  return c;
}
function isAllergyLine(s, it) { const p = s.persons[it.forWhom]; const m = byId[it.menuId]; return !!(p && (p.needs.allergies || []).some(a => typeof a === 'string' && allergyMatch(m, a))); }

/* ---- timing ---- */
function delayFor(s, it) {
  if (!it.startAt) return 0; const st = byId[it.menuId].station; let d = 0;
  for (const x of s.delays) if (x.station === st && x.at >= it.startAt - 1 && (!it.readyAt || it.readyAt > x.at)) d += x.min;
  return d;
}
function rangeOf(s, it) {
  const r = it.range || byId[it.menuId].prep; const d = delayFor(s, it);
  return d ? [r[0] + Math.max(0, d - 2), r[1] + Math.max(0, d - 1)] : [r[0], r[1]];
}
function readyDue(s, it) { const [lo, hi] = rangeOf(s, it); const r = seeded(it.id); return it.startAt + (lo + r * (hi - lo)) * MIN; }
/* guest-facing status of one line (never "ready") */
function lineStatus(st, it, nowMs) {
  const s = st.s;
  if (it.status === 'draft') return { k: 'draft', text: '' };
  if (it.status === 'sent') return { k: 'sent', text: t('x.waiting_for_waiter') };
  if (it.status === 'held') return { k: 'held', text: it.course === 'desserts' ? t('kid.dessert_held') : t('course.held') };
  if (it.problem && it.problem.status === 'remaking') {
    const rm = s.items['remake-' + it.id];
    if (rm && rm.status === 'served') return { k: 'served', text: t('x.served_remake') + ' ' + fmtTime(rm.servedAt) };
    const [lo, hi] = rm ? rangeOf(s, rm) : [10, 15];
    return { k: 'remaking', text: t('status.remaking').split('·')[0].trim() + ' · ' + t('status.range', { min: lo, max: hi }) + ' · ' + (t('status.remaking').split('·')[1] || '').trim() };
  }
  if (it.status === 'served') return { k: 'served', text: t('status.served') + ' ✓ ' + fmtTime(it.servedAt) + (it.readBack ? ' · ' + t('x.read_back') : '') };
  if (it.status === 'cooking' || it.status === 'ready') {
    const [lo, hi] = rangeOf(s, it); const el = (nowMs - it.startAt) / MIN;
    const base = t('status.cooking') + ' · ';
    const from = ' (' + (it.fire === 'fired' ? t('x.fired_at', { time: fmtTime(it.startAt) }) : fmtTime(it.startAt)) + ')';
    if (el >= hi + 2) return { k: 'late', text: base + t('x.taking_longer_line') };
    if (el >= hi) return { k: 'late', text: base + t('x.a_little_late') };
    if (el >= lo) return { k: 'cooking', text: base + t('x.any_minute') };
    return { k: 'cooking', text: base + t('status.range', { min: lo, max: hi }) + from };
  }
  if (it.status === 'returned') return { k: 'returned', text: t('x.sent_by_mistake') };
  return { k: it.status, text: it.status };
}

/* ---- presence for reclaim ---- */
function tokenPresence(st, token, nowMs) {
  const tk = st.s.tokens[token]; if (!tk) return { active: false, lastSeen: 0 };
  const d = DEVS[tk.deviceId];
  if (d && d.power === 'on' && d.token === token) return { active: true, lastSeen: nowMs, deviceId: tk.deviceId };
  const last = (d && d.offAt) || tk.createdAt;
  return { active: nowMs - last < MIN, lastSeen: last, deviceId: tk.deviceId };
}
function personPhone(st, pid) { // which token holds this person
  for (const tk of Object.values(st.s.tokens)) if (tk.personIds.includes(pid)) return tk;
  return null;
}
function phoneLabel(st, tk) { const o = tk && st.s.persons[tk.owner]; return o ? o.name : '?'; }

/* ---- bills ---- */
const BILL_MEMO = new Map();
function billLines(s, mode) {
  return liveItems(s).filter(i => {
    if (i.status === 'cancelled') return false;
    if (mode === 'confirmed') return i.round && (s.rounds.find(r => r.n === i.round) || {}).status === 'confirmed';
    if (mode === 'preview') return true;
    return i.status !== 'draft';
  }).map(i => Object.assign({}, i, { forWhom: i.forWhom, preview: mode === 'preview' }, i.status === 'draft' ? { unitPaise: (i.portion === 'half' ? byId[i.menuId].half : (PRICES_NOW[i.menuId] != null ? PRICES_NOW[i.menuId] : byId[i.menuId].price)) * 100 } : {}));
}
let PRICES_NOW = {};
function billOf(st, mode, extra) {
  const s = st.s; const key = VERSION + '|' + mode + '|' + s.sid + '|' + JSON.stringify(extra || {}) + '|' + whenOf(now()).hhmm;
  if (BILL_MEMO.has(key)) return BILL_MEMO.get(key);
  PRICES_NOW = st.sim.prices || {}; const lines = billLines(s, mode);
  const sess = { items: lines, serviceCharge: extra && 'sc' in extra ? extra.sc : s.sc, payments: s.payments };
  const b = billFor(sess, whenOf(now())); b.lines = lines; b.sess = sess;
  if (BILL_MEMO.size > 60) BILL_MEMO.clear(); BILL_MEMO.set(key, b); return b;
}
function posMirror(st) { // what the POS believes: misses the combo when the mapping error is on
  const b = billOf(st, 'confirmed'); const s = st.s;
  if (!st.sim.mapError || s.honoured) return { total: b.total, diff: 0, b };
  const items = b.items; const gst = pct(items, 0.05);
  const before = items + gst + b.mrp;                     // before service charge
  const tableBefore = b.foodAfter + b.gst + b.mrp;
  return { total: before, tableBefore, diff: before - tableBefore, b, comboDiff: b.offers, gstDiff: gst - b.gst };
}
function lockPlace(lock) { return lock.channel === 'counter' ? t('pay.place_counter') : lock.channel === 'table' ? t('pay.place_table') : t('pay.place_app'); }
function payMethodLabel(p) { return { upi: 'UPI', card: t('pay.card'), card_machine: t('pay.card'), upi_qr: 'UPI QR', upi_stand: 'UPI', cash: t('x.cash') }[p.method] || p.method || ''; }

/* ---- alerts (derived from state + clock; close themselves when resolved) ---- */
function alerts(st, nowMs) {
  const s = st.s; const out = []; if (s.status !== 'open') return out;
  for (const r of s.rounds) if (r.status === 'sent') {
    const age = (nowMs - r.sentAt) / MIN;
    out.push({ id: 'round-' + r.n, rule: 'round_wait', target: 'hh', level: age >= 3 ? 'high' : 'info', ref: r.n, age,
      text: 'T12 · Round ' + r.n + ' · ' + qtyOf(r.itemIds.map(id => s.items[id]).filter(Boolean)) + ' items · waiting ' + mins(nowMs - r.sentAt) + ' min' });
    if (age >= 3) out.push({ id: 'mgr-round-' + r.n, rule: 'round_wait_mgr', target: 'mgr', level: 'high', ref: r.n,
      text: 'Table 12 · round ' + r.n + ' waiting ' + mins(nowMs - r.sentAt) + ' min' + (st.sim.waiterBusy ? ' · Ravi at Table 9' : '') });
  }
  for (const it of liveItems(s)) if ((it.status === 'cooking' || it.status === 'ready') && it.startAt) {
    const [, hi] = rangeOf(s, it); const el = (nowMs - it.startAt) / MIN;
    if (el >= hi + 2) {
      out.push({ id: 'late-' + it.id, rule: 'late', target: 'hh', level: 'high', ref: it.id, text: 'T12 · ' + dishName(it.menuId, 'en') + ' (' + pName(s, it.forWhom) + ') · no update for ' + Math.floor(el) + ' min · check the pass' });
      if ((!it.lateAck || it.lateAck < it.startAt) && el >= hi + 4) out.push({ id: 'mgr-late-' + it.id, rule: 'late_mgr', target: 'mgr', level: 'high', ref: it.id, text: 'T12 · ' + dishName(it.menuId, 'en') + ' late ' + Math.floor(el - hi) + ' min past range · Ravi has not checked the pass' });
    }
    if (it.status === 'ready' && (nowMs - it.readyAt) / MIN >= 3) out.push({ id: 'pass-' + it.id, rule: 'pass', target: 'hh', level: 'info', ref: it.id, text: 'T12 · ' + dishName(it.menuId, 'en') + ' waiting at the pass ' + mins(nowMs - it.readyAt) + ' min' });
  }
  for (const q of s.requests) if (q.status !== 'done' && q.kind !== 'problem') {
    const base = q.seenAt || q.askedAt; const age = (nowMs - base) / MIN;
    if (age >= 6) out.push({ id: 'renudge-' + q.id, rule: 'renudge', target: 'hh', level: 'info', ref: q.id, text: 'T12 · ' + reqLabel(q, 'en') + ' · asked ' + mins(nowMs - q.askedAt) + ' min ago' });
    if (age >= 12) out.push({ id: 'mgr-req-' + q.id, rule: 'request_mgr', target: 'mgr', level: 'high', ref: q.id, text: 'T12 · ' + reqLabel(q, 'en') + ' not done after ' + mins(nowMs - q.askedAt) + ' min · assign a busboy' });
  }
  if (!st.sim.posOnline) out.push({ id: 'pos-off', rule: 'pos', target: 'both', level: 'high', text: 'POS offline · ' + s.tickets.filter(x => !x.posSynced).length + ' ticket(s) printed locally · will sync' });
  if (!st.sim.printerOnline) out.push({ id: 'printer-off', rule: 'printer', target: 'both', level: 'high', text: 'Kitchen printer offline · read rounds out to the kitchen' });
  const pm = posMirror(st); if (pm.diff) out.push({ id: 'pos-mismatch', rule: 'mismatch', target: 'mgr', level: 'high', text: 'POS total ' + rs(pm.total) + ' (before service charge) ≠ table bill ' + rs(pm.tableBefore) });
  for (const p of s.payments) if (p.status === 'pending' && (nowMs - p.pendingAt) >= 2 * MIN) out.push({ id: 'pay-' + p.id, rule: 'pay_pending', target: 'mgr', level: 'high', ref: p.id, text: 'T12 · in-app payment pending ' + mins(nowMs - p.pendingAt) + ' min · ' + p.payer + ' · ' + rs(p.amount) });
  return out;
}
function reqLabel(q, lang) {
  const L = (k, v) => t(k, v, lang);
  const sub = q.sub ? ({ warm: L('ask.water_warm'), bottled: L('ask.water_bottled'), room: L('x.sub_room'), onion: L('x.sub_onion'), chutney: L('x.sub_chutney'), jug: L('x.sub_jug'), pickle: L('x.sub_pickle'), mains: L('x.course_mains'), desserts: L('x.course_desserts'),
    wrong: L('x.wrong_dish'), cold: L('x.cold'), spicy: L('x.too_spicy'), missing: L('x.missing'), other: L('x.other'), pay_card_machine: L('x.card_machine'), pay_cash: L('x.cash'), pay_upi_qr: 'UPI QR' }[q.sub] || q.sub) : '';
  const base = { water: L('ask.water'), high_chair: L('ask.high_chair'), kid_plate: L('x.kid_plate'), cutlery: L('ask.cutlery'), napkins: L('x.napkins'), refill: L('x.refill').replace(/\s*\(.*\)/, ''), help_choose: L('ask.help_choose'),
    problem: L('ask.something_wrong'), pack: L('ask.pack'), bill: L('ask.bill'), call: L('ask.call'), order_for: L('table.waiter_orders_for_me'), ready_course: q.sub === 'desserts' ? L('course.ready_dessert') : L('course.ready_mains'), change: L('table.change_request') }[q.kind] || q.kind;
  return base + (sub && q.kind !== 'ready_course' ? ' · ' + sub : '') + (q.menuId ? ' · ' + dishName(q.menuId, lang) : '');
}

/* ---- src/04_actions.js ---- */
/* ===== 04 actions: one API used by the UI, the presenter and Story mode ===== */
function byInfo(devId, st) {
  const d = DEV[devId] || {};
  if (d.kind === 'hh') return { role: 'waiter', device: 'hh', name: WAITER };
  if (d.kind === 'mgr') return { role: 'manager', device: 'mgr', name: MANAGER };
  if (d.kind === 'kds') return { role: 'kitchen', device: 'kds', name: CHEF };
  if (d.kind === 'pos') return { role: 'cashier', device: 'pos', name: CASHIER };
  if (devId === 'system') return { role: 'system', device: 'system', name: 'system' };
  st = st || viewState(devId); const dv = dev(devId); const tk = dv.token && st.s.tokens[dv.token];
  const pid = tk && tk.active; const p = pid && st.s.persons[pid];
  return { role: 'guest', device: devId, pid: pid || null, name: p ? p.name : (d.owner || 'Guest'), token: dv.token || null };
}
function emit(devId, type, p, opt) {
  const ev = mkEv(type, p, (opt && opt.by) || byInfo(devId), opt);
  const isGuest = DEV[devId] && DEV[devId].kind === 'guest';
  if (isGuest && dev(devId).online === false) { devUpdate(devId, d => { if (!d.queue.find(x => x.id === ev.id)) d.queue.push(ev); }); return { queued: true, ev }; }
  appendEvents([ev]); return { ev };
}
// state as this device sees it (offline phones see the table as of when they lost signal, plus their own queue)
const VIEW_MEMO = {};
function viewState(devId) {
  const d = DEVS[devId];
  if (!d || d.online !== false || !(DEV[devId] && DEV[devId].kind === 'guest')) return getState();
  const key = VERSION + '|' + d.offlineAt + '|' + (d.queue || []).length;
  if (VIEW_MEMO[devId] && VIEW_MEMO[devId].key === key) return VIEW_MEMO[devId].st;
  const evts = LOG.filter(e => e.at <= d.offlineAt).concat(d.queue || []).sort((a, b) => a.at - b.at || a.ts - b.ts);
  const st = reduce(evts); VIEW_MEMO[devId] = { key, st }; return st;
}
function queuedIds(devId) { const d = DEVS[devId]; return new Set(((d && d.queue) || []).filter(e => e.type === 'item.add').map(e => e.p.id)); }

const A = {
  /* ---------- guest: scan, join, identity ---------- */
  scan(devId, table) {
    const d = dev(devId); const st = getState();
    const patch = { scanned: table || TABLE, power: 'on' };
    if (d.token && !st.s.tokens[d.token]) patch.token = null;           // token from a closed session is dead
    if (st.s.status !== 'open' && st.lastClosing) patch.closingSeen = st.lastClosing.sid; // a fresh scan after close: menu only
    devPatch(devId, patch);
  },
  askOpen(devId) { emit(devId, 'table.openRequest', {}, { by: { role: 'guest', device: devId, name: DEV[devId].owner } }); },
  saveDraft(devId, draft) { devUpdate(devId, d => d.drafts.push(Object.assign({ id: uid('dr'), at: now() }, draft))); },
  removeDraft(devId, id) { devUpdate(devId, d => { d.drafts = d.drafts.filter(x => x.id !== id); }); },
  newToken(devId) { const tk = 'tk-' + devId + '-' + Math.random().toString(36).slice(2, 9); devPatch(devId, { token: tk }); return tk; },
  join(devId, o) {
    const st = getState(); const s = st.s; if (s.status !== 'open') return null;
    const d = dev(devId); const token = (d.token && s.tokens[d.token]) ? d.token : A.newToken(devId);
    const name = (o.name || '').trim() || ('Guest ' + (people(s).length + 1));
    const pid = 'p-' + slug(name) + '-' + Math.random().toString(36).slice(2, 6);
    const prefs = { lang: o.lang || d.lang || 'en', size: o.size || d.size || 1 };
    const by = { role: 'guest', device: devId, pid, name, token };
    const evs = [mkEv('person.add', { id: pid, name, hasDevice: true, prefs, needs: o.needs || {} }, by), mkEv('token.bind', { token, deviceId: devId, personId: pid, mode: 'join' }, by)];
    appendEvents(evs);
    devPatch(devId, { lastSid: s.sid, lang: prefs.lang, size: prefs.size });
    if (o.number) emit(devId, 'receipt.send', { masked: maskNumber(o.number), offers: !!o.offers, intent: 'join' });
    (o.tableNeeds || []).forEach(k => emit(devId, 'request.add', { kind: k }));
    if (o.waiterOrders) emit(devId, 'request.add', { kind: 'order_for', forPid: pid });
    A.commitDrafts(devId);
    return pid;
  },
  commitDrafts(devId) {
    const d = dev(devId); if (!d.drafts.length) return;
    const st = getState(); const me = byInfo(devId, st);
    for (const dr of d.drafts.slice()) {
      let forWhom = me.pid;
      if (dr.forName && dr.forName.toLowerCase() !== (me.name || '').toLowerCase()) {
        const ex = findPerson(getState().s, dr.forName);
        forWhom = ex ? ex.id : A.addPerson(devId, { name: dr.forName });
      }
      A.addItem(devId, { menuId: dr.menuId, forWhom, qty: dr.qty, portion: dr.portion, mods: dr.mods || {}, preOpen: true, idem: 'draft-' + dr.id });
    }
    devUpdate(devId, x => { x.drafts = []; });
  },
  claim(devId, pid) {
    const st = getState(); const s = st.s; const p = s.persons[pid]; if (!p) return { ok: false };
    const d = dev(devId); const token = (d.token && s.tokens[d.token]) ? d.token : A.newToken(devId);
    const holder = personPhone(st, pid);
    const pres = holder ? tokenPresence(st, holder.token, now()) : { active: false };
    if (holder && holder.token !== token && p.hasDevice && pres.active) {
      const id = uid('claim');
      appendEvents([mkEv('claim.request', { id, personId: pid, token, deviceId: devId }, { role: 'guest', device: devId, name: '?' })]);
      return { ok: false, pending: true, claimId: id };
    }
    appendEvents([mkEv('token.bind', { token, deviceId: devId, personId: pid, mode: 'claim' }, { role: 'guest', device: devId, pid, name: p.name, token })]);
    devPatch(devId, { lastSid: s.sid });
    return { ok: true };
  },
  approveClaim(devId, claimId, ok) { emit(devId, 'claim.resolve', { id: claimId, ok: !!ok }); },
  cancelClaim(devId, claimId) { appendEvents([mkEv('claim.cancel', { id: claimId }, { role: 'guest', device: devId })]); },
  addPerson(devId, o) {
    const pid = 'p-' + slug(o.name) + '-' + Math.random().toString(36).slice(2, 6);
    const me = byInfo(devId);
    emit(devId, 'person.add', { id: pid, name: o.name.trim(), hasDevice: false, addedBy: me.name, staff: me.role === 'waiter', needs: o.needs || {} });
    return pid;
  },
  updatePerson(devId, pid, patch) { emit(devId, 'person.update', Object.assign({ id: pid }, patch)); },
  setAdding(devId, pid) {
    const st = viewState(devId); const d = dev(devId); const tk = d.token && st.s.tokens[d.token]; if (!tk) return;
    if (tk.personIds.includes(pid)) emit(devId, 'token.active', { token: d.token, personId: pid });
    else emit(devId, 'token.bind', { token: d.token, deviceId: devId, personId: pid, mode: 'adopt' });
  },
  /* ---------- order ---------- */
  addItem(devId, o) {
    const id = o.idem || uid('it');
    emit(devId, 'item.add', { id, menuId: o.menuId, forWhom: o.forWhom, qty: o.qty || 1, portion: o.portion || 'full', mods: o.mods || {}, kept: o.kept || [], note: o.note || '', needsOk: !!o.needsOk, preOpen: !!o.preOpen,
      byPid: byInfo(devId).pid, via: devId, staff: DEV[devId] && DEV[devId].kind !== 'guest' }, { id: 'add-' + id });
    return id;
  },
  editItem(devId, id, changes) { emit(devId, 'item.edit', { id, changes }); },
  removeItem(devId, id) { emit(devId, 'item.remove', { id }); },
  allowItem(devId, id) { emit(devId, 'item.allow', { id }); },
  send(devId, o) {
    const st = viewState(devId); const s = st.s; const n = nextRoundN(s);
    const prev = s.rounds[s.rounds.length - 1];
    if (!draftItems(s).filter(i => !i.needsOk).length) return { already: prev, n: prev && prev.n };
    emit(devId, 'round.send', { n, holdMains: o && o.holdMains != null ? o.holdMains : true, eldersFirst: !!(o && o.eldersFirst) }, { id: 'send-' + s.sid + '-' + n });
    return { n };
  },
  /* ---------- staff ---------- */
  openTable(devId, o) { emit(devId, 'table.open', { party: o && o.party, needs: (o && o.needs) || [] }); },
  confirm(devId, n, ack, fireDesserts) {
    const r = roundOf(getState().s, n); if (!r) return { ok: false };
    if (r.status === 'confirmed') return { ok: false, already: r };
    emit(devId, 'round.confirm', { n, ack: ack || {}, fireDesserts: !!fireDesserts }, { id: 'confirm-' + getState().s.sid + '-' + n + '-' + devId });
    const r2 = roundOf(getState().s, n); return { ok: r2.confirmedBy === byInfo(devId).name, already: r2.confirmedBy !== byInfo(devId).name ? r2 : null };
  },
  fire(devId, course, n) { emit(devId, 'round.fire', { course, n: n == null ? null : n }); },
  ready(devId, ids) { emit(devId, 'item.ready', { ids }); },
  serve(devId, ids, readBack) { emit(devId, 'item.serve', { ids, readBack: readBack || [] }); },
  change(devId, id, changes) { emit(devId, 'item.change', { id, changes }); },
  voidItem(devId, id, reason) { emit(devId, 'item.void', { id, reason }); },
  remake(devId, id) { emit(devId, 'item.remake', { id }); },
  problem(devId, itemId, reason, came) { emit(devId, 'item.problem', { id: itemId, reason, came: came || null }); },
  request(devId, o) { const id = uid('rq'); emit(devId, 'request.add', Object.assign({ id }, o)); return id; },
  reqSeen(devId, id) { emit(devId, 'request.seen', { id }); },
  reqDone(devId, id) { emit(devId, 'request.done', { id }); },
  remind(devId, id) { emit(devId, 'request.remind', { id }); },
  scSet(devId, pctV, amount) { emit(devId, 'sc.set', { pct: pctV || null, amount: amount || null }); },
  scRemove(devId, reason) { emit(devId, 'sc.remove', { reason: reason || "guest's choice" }); },
  payLock(devId, o) {
    const st = getState(); if (st.s.lock) return { ok: false, lock: st.s.lock };
    const id = o.id || uid('pay');
    emit(devId, 'pay.lock', Object.assign({ id, due: billOf(st, 'confirmed').due }, o));
    const s2 = getState().s; return s2.lock && s2.lock.id === id ? { ok: true, id } : { ok: false, lock: s2.lock };
  },
  payResult(devId, id, status, extra) { emit(devId, 'pay.result', Object.assign({ id, status, ref: 'MOCK' + Math.random().toString(36).slice(2, 8).toUpperCase() }, extra || {}), { id: 'payres-' + id + '-' + status }); },
  payUpdate(devId, id, patch) { emit(devId, 'pay.update', Object.assign({ id }, patch)); },
  payCancel(devId, id, notReceived) { emit(devId, 'pay.cancel', { id, notReceived: !!notReceived }); },
  honour(devId) { emit(devId, 'offer.honour', {}); },
  clear(devId, override) { if (override) emit(devId, 'mgr.override', { reason: override }); emit(devId, 'table.clear', {}); },
  feedback(devId, o) { emit(devId, 'feedback', o); },
  receipt(devId, number, offers) { emit(devId, 'receipt.send', { masked: maskNumber(number), offers: !!offers }); },
  /* ---------- presenter / simulation ---------- */
  sim(key, value) { appendEvents([mkEv('sim.set', { key, value }, { role: 'presenter', name: 'presenter' })]); },
  soldOut(menuId, on) { appendEvents([mkEv('menu.soldout', { menuId, on }, { role: 'kitchen', name: CHEF })]); },
  price(menuId, price) { appendEvents([mkEv('menu.price', { menuId, price }, { role: 'manager', name: MANAGER })]); },
  delay(station, min) { appendEvents([mkEv('delay.add', { station, min }, { role: 'kitchen', name: CHEF })]); },
  stuck(id, on) { appendEvents([mkEv('item.stuck', { id, on }, { role: 'presenter', name: 'presenter' })]); },
  ack(devId, id) { emit(devId, 'item.ack', { id }); },
  power(devId, state) { devPatch(devId, { power: state, offAt: state === 'on' ? null : now() }); },
  closeTab(devId) { devPatch(devId, { token: null, scanned: null, offAt: now(), drafts: [], tab: 'menu' }); delete UI[devId]; },
  network(devId, online) {
    if (!online) { devPatch(devId, { online: false, offlineAt: now() }); return; }
    let q = []; devUpdate(devId, d => { q = d.queue.slice(); d.online = true; d.offlineAt = null; d.queue = []; });
    if (q.length) appendEvents(q);
  },
};
function maskNumber(n) { const d = String(n || '').replace(/\D/g, ''); if (d.length < 6) return '•••••'; return d.slice(0, 2) + '•••••' + d.slice(-3); }

/* ---------- the "table server" tick: every tab runs it; deterministic ids make repeats harmless ---------- */
function serverTick() {
  const st = getState(); const s = st.s; const nowMs = now(); const evs = [];
  for (const [id, d] of Object.entries(DEVS)) if (d.online !== false && d.queue && d.queue.length) devUpdate(id, x => { evs.push(...x.queue); x.queue = []; });
  if (s.status === 'open') {
    if (st.sim.autopilot) {
      for (const it of liveItems(s)) {
        if (it.status === 'cooking' && !it.stuck) { const due = readyDue(s, it); if (due <= nowMs) evs.push(mkEv('item.ready', { ids: [it.id] }, { role: 'kitchen', name: CHEF }, { id: 'auto-ready-' + it.id, at: Math.round(due) })); }
        if (it.status === 'ready' && !it.stuck) {
          const due = it.readyAt + (1 + seeded(it.id + 's') * 2) * MIN;
          if (due <= nowMs) evs.push(mkEv('item.serve', { ids: [it.id], readBack: isAllergyLine(s, it) ? [it.id] : [] }, { role: 'waiter', name: WAITER }, { id: 'auto-serve-' + it.id, at: Math.round(due) }));
        }
      }
    }
    const b = billOf(st, 'preview');
    for (const pk of b.picks) if (!s.offersShown.find(o => o.comboId === pk.comboId)) {
      const units = pk.units.map(u => { const l = s.items[u.lineId]; return dishName(u.menuId, 'en') + ' (' + (!l ? '?' : l.forWhom === 'TABLE' ? 'table' : (s.persons[l.forWhom] || {}).name) + ')'; });
      evs.push(mkEv('offer.shown', { comboId: pk.comboId, units, saving: pk.saving }, { role: 'system', name: 'system' }, { id: 'offer-' + s.sid + '-' + pk.comboId }));
    }
    if (st.sim.posOnline && s.tickets.some(x => !x.posSynced)) evs.push(mkEv('pos.sync', {}, { role: 'system', name: 'POS' }, { id: 'possync-' + s.sid + '-' + s.tickets.filter(x => x.posSynced).length + '-' + s.tickets.length }));
  }
  if (evs.length) appendEvents(evs);
}

/* ---- src/05_guest.js ---- */
/* ===== 05 guest app (mobile) ===== */
const UI = {};
function ui(devId) { return UI[devId] || (UI[devId] = { sheet: null, form: {}, q: '', f: {}, tableMode: 'person', showTo: null, toast: null, split: 'person', expand: {}, holdMains: null, eldersFirst: false, payItems: {}, family: null }); }
function toast(devId, text, ms) { ui(devId).toast = { text, until: Date.now() + (ms || 4500) }; scheduleRender(); setTimeout(scheduleRender, (ms || 4500) + 50); }
function openSheet(devId, sheet) { ui(devId).sheet = sheet; ttsStop(); pushBack(devId); scheduleRender(); }
function closeSheet(devId) { ui(devId).sheet = null; ttsStop(); scheduleRender(); }
let PHASE_ON = false;
const FRAME_ZOOM = {};   // a second guest phone at a different text size is scaled relative to the root rem
function ph(p) { return PHASE_ON ? ' <span class="phase ph-' + p.toLowerCase() + '">' + p + '</span>' : ''; }
const COURSE_ORDER = ['drinks', 'starters', 'mains', 'breads', 'desserts'];
const CATS = [['drinks', 'menu.cat_drinks', ['drinks', 'cold_drinks']], ['starters', 'menu.cat_starters', ['starters']], ['kids', 'menu.cat_kids', ['kids']], ['mains', 'menu.cat_mains', ['mains']],
  ['rice', 'x.cat_rice', ['rice']], ['breads', 'menu.cat_breads', ['breads']], ['desserts', 'menu.cat_desserts', ['desserts']], ['combos', 'menu.cat_combos', []]];

function gctx(devId) {
  const d = dev(devId); const u = ui(devId); const st = viewState(devId); const s = st.s;
  const tk = d.token && s.tokens[d.token]; const me = tk && tk.active ? s.persons[tk.active] : null;
  return { devId, d, u, st, s, tk, me, nowMs: now(), kid: isKid(me) };
}
function renderGuest(devId) {
  const d = dev(devId); CUR_LANG = d.lang || 'en';
  if (d.power === 'dead') return '<div class="dead" role="img" aria-label="Phone switched off"><div><div class="dead-ic">' + ICON.lock + '</div><p>Phone is off (battery 0%).</p><p class="sm">Presenter: “Revive phone” brings it back.</p></div></div>';
  const c = gctx(devId); const s = c.s;
  let body;
  if (!d.scanned) body = gLanding(c);
  else if (d.scanned !== TABLE) body = gWrongTable(c);
  else if (s.status !== 'open') body = (c.st.lastClosing && d.lastSid === c.st.lastClosing.sid && d.closingSeen !== c.st.lastClosing.sid) ? gClosing(c) : gMenuOnly(c);
  else if (!c.tk || !c.tk.personIds.length) body = (c.tk && c.tk.lost && c.tk.lost.length) ? gLost(c) : gJoin(c);
  else body = gApp(c);
  const u = c.u; const tst = u.toast && u.toast.until > Date.now() ? '<div class="toast" role="status">' + esc(u.toast.text) + '</div>' : '';
  const zr = FRAME_ZOOM[devId] && FRAME_ZOOM[devId] !== 1 ? ' style="zoom:' + FRAME_ZOOM[devId] + '"' : '';
  return '<div' + zr + ' class="g' + ((d.size || 1) >= 1.5 ? ' big' : '') + ((d.size || 1) >= 2 ? ' xl' : '') + (d.contrast ? ' hc' : '') + (d.easy ? ' easy' : '') + (c.kid ? ' kidmode' : '') + '" lang="' + esc(CUR_LANG) + '">' + body + tst + '</div>';
}
function mtBadge() { return CUR_LANG !== 'en' && isMT(CUR_LANG) ? '<p class="mt">' + T('common.mt_badge') + ph('MVP') + '</p>' : ''; }
function langRow(c, act) {
  return '<div class="chips langs" role="group" aria-label="' + T('join.choose_language') + '">' + LANGS.map(l => '<button class="chip" lang="' + l + '" data-a="' + (act || 'g.lang') + '" data-v="' + l + '" aria-pressed="' + (c.d.lang === l) + '">' + esc(LANG_NAMES[l]) + (l !== 'en' && isMT(l) ? ' <span class="mtdot" title="Machine translated">MT</span>' : '') + '</button>').join('') + '</div>';
}
/* ---------- landing / wrong table / menu-only / closing ---------- */
function gLanding(c) {
  return '<div class="land"><p class="brand">' + esc(REST.name) + '<br><span>Indiranagar, Bengaluru</span></p>' +
    '<div class="tent">' + qrSvg('t12') + '<b>' + T('x.order_together') + '</b><span>Table 12</span></div>' +
    '<h1 class="h2">' + T('x.order_together') + '</h1><p class="mut">' + T('x.scan_sub') + '</p>' +
    '<button class="btn pri" data-a="g.scan" data-v="12">' + ICON.qr + T('x.scan') + '</button>' +
    '<button class="btn line" data-a="g.scan" data-v="13">Scan the QR on Table 13 (wrong table)</button>' + langRow(c) + '</div>';
}
function gWrongTable(c) {
  const n = c.d.scanned;
  return '<div class="land"><h1 class="h2">' + T('join.title', { table: n }) + '</h1><div class="banner warn" role="alert">' + ICON.warn + '<div><b>This is Table ' + n + '.</b> ' + T('x.wrong_table_q', { table: TABLE }) + '</div></div>' +
    '<button class="btn pri" data-a="g.scan" data-v="12">' + T('x.scan_again', { table: TABLE }) + '</button>' +
    '<button class="btn line" data-a="g.t13">' + T('x.im_at', { table: n }) + '</button><p class="sm mut">Nothing is added to Table ' + n + ' until you confirm.</p></div>';
}
function gMenuOnly(c) {
  const { d, st } = c; const req = st.s.openRequested;
  const closedNote = st.lastClosing && d.lastSid === st.lastClosing.sid ? '<p class="sm">' + T('x.last_closed') + '</p>' : '';
  const head = '<header class="g-top"><div class="g-title"><h1>' + esc(REST.name) + '</h1><p class="sub">Table 12</p></div>' + hdrButtons(c, true) + '</header>' + mtBadge() +
    '<div class="banner info" role="status"><div><b>' + T('join.menu_only_title') + '.</b> ' + T('join.menu_only_sub') + closedNote + '</div></div>';
  const big = (d.size || 1) >= 1.5;
  let h = (big ? '' : head) + '<main class="g-main" data-scroll="menu">' + (big ? '<div class="inscroll">' + head + '</div>' : '');
  if (d.drafts.length) {
    h += '<section class="card"><h2 class="h3">' + T('x.drafts_here', { n: d.drafts.length }) + '</h2>' + d.drafts.map(dr => '<div class="ln"><div class="ln-main">' + vegMark(byId[dr.menuId].veg) + '<b>' + esc(dishName(dr.menuId)) + '</b> ×' + dr.qty + '<div class="meta">' + esc(dr.forName || '') + '</div></div><button class="btn sm line" data-a="g.rmDraft" data-v="' + esc(dr.id) + '">' + T('x.remove') + '</button></div>').join('') +
      '<p class="sm mut">' + T('x.draft_saved') + '</p></section>';
  }
  if (d.usual) h += '<section class="card"><h2 class="h3">' + T('x.usual_saved') + '</h2><p class="sm">' + d.usual.map(u => esc(dishName(u.menuId)) + ' ×' + u.qty).join(' · ') + '</p><p class="sm mut">Show this to Ravi next time. No number needed.</p></section>';
  h += req ? '<p class="banner ok">' + ICON.check + T('x.asked_open') + '</p>' : '<button class="btn sec" data-a="g.askOpen">' + T('x.ask_open') + '</button>';
  h += menuList(c, true) + '</main>';
  h += c.u.sheet ? gSheet(c) : '';
  return h;
}
function gClosing(c) {
  const L = c.st.lastClosing;
  const jain = L.jain.map(j => T('x.closing_jain', { name: j.name, n: j.n })).join(' · ');
  const al = L.allergy.map(a => esc(a.name) + ': ' + esc(t('mark.contains', { allergens: allergenLabel(a.allergy) })).replace(/^/, '') + ' ✗').join(' · ');
  return '<div class="land closing"><p class="mut">' + T('x.closed_thanks') + '</p><div class="ccard"><p class="cc-k">Table 12</p><h1 class="h2">' + T('x.closing_card', { table: TABLE, people: L.people, rounds: L.rounds }) + '</h1>' +
    (jain ? '<p>' + jain + '</p>' : '') + (L.allergy.length ? '<p>' + L.allergy.map(a => T('x.closing_allergy', { name: a.name, allergen: allergenLabel(a.allergy).toLowerCase() })).join(' · ') + '</p>' : '') +
    '<p>' + T('x.thank_together') + '</p><p class="sm">— ' + esc(WAITER) + ' · ' + esc(REST.name) + '</p></div>' + ph('Later') +
    '<div class="card"><p>' + T('x.save_usual') + '</p><div class="row2"><button class="btn pri" data-a="g.saveUsual">' + T('x.save_phone') + '</button><button class="btn line" data-a="g.closingDone">' + T('x.no_thanks') + '</button></div></div></div>';
}
/* ---------- join / reclaim ---------- */
function gJoin(c) {
  const { s, d, u, st } = c; const ps = people(s); const nowMs = c.nowMs; const f = u.form;
  const pend = s.claims.find(x => x.token === d.token && x.status === 'pending');
  let h = '<main class="g-main" data-scroll="join"><div class="inscroll"><header class="g-top"><div class="g-title"><h1>' + T('join.title', { table: TABLE }) + '</h1><p class="sub">' + T('common.header', { table: TABLE }).split('·')[1] + '</p></div>' + hdrButtons(c, true) + '</header>' + mtBadge() + '</div>';
  if (ps.length) h += '<p class="mut">' + T('x.people_here', { names: ps.map(p => p.name).join(', ') }) + '</p>';
  if (pend) {
    const p = s.persons[pend.personId];
    return h + '<div class="banner warn" role="status">' + T('x.waiting_approve', { name: p.name }) + '</div><button class="btn line" data-a="g.cancelClaim" data-v="' + esc(pend.id) + '">' + T('common.cancel') + '</button></main>';
  }
  const phones = ps.filter(p => p.hasDevice), nophone = ps.filter(p => !p.hasDevice);
  if (u.guard) {
    const p = s.persons[u.guard];
    h += '<div class="banner warn" role="alert"><div>' + T('reclaim.needs_ok', { name: p.name }) + '<div class="row2"><button class="btn sm pri" data-a="g.askApprove" data-v="' + esc(p.id) + '">' + T('x.ask_approve', { name: p.name }) + '</button><button class="btn sm line" data-a="g.guardCancel">' + T('common.cancel') + '</button></div></div></div>';
  }
  if (u.sameName) {
    const p = s.persons[u.sameName];
    h += '<div class="banner warn" role="alert"><div>' + T('x.same_name', { name: p.name, by: p.addedBy || '?' }) + '<div class="row2"><button class="btn sm pri" data-a="g.claim" data-v="' + esc(p.id) + '">' + T('x.yes_me') + '</button><button class="btn sm line" data-a="g.joinAnyway">' + T('x.different', { name: p.name }) + '</button></div></div></div>';
  }
  if (phones.length || nophone.length) {
    h += '<section aria-labelledby="rc"><h2 class="h3" id="rc">' + T('reclaim.title') + '</h2><p class="sm mut">' + T('reclaim.sub') + '</p><ul class="plist">';
    for (const p of phones) {
      const tk = personPhone(st, p.id); const pr = tk ? tokenPresence(st, tk.token, nowMs) : { active: false, lastSeen: p.joinedAt };
      const stx = pr.active ? t('reclaim.on_other_phone') : t('reclaim.last_seen', { min: Math.max(1, mins(nowMs - pr.lastSeen)) });
      h += '<li><button class="prow" data-a="g.claim" data-v="' + esc(p.id) + '"><span class="av">' + esc(p.name[0]) + '</span><span><b>' + esc(p.name) + '</b><span class="meta">' + esc(stx) + '</span></span></button></li>';
    }
    h += '</ul>';
    if (nophone.length) h += '<h3 class="h4">' + T('x.no_phone_people') + '</h3><ul class="plist">' + nophone.map(p => '<li><button class="prow" data-a="g.claim" data-v="' + esc(p.id) + '"><span class="av">' + esc(p.name[0]) + '</span><span><b>' + esc(p.name) + '</b><span class="meta">' + T('people.no_phone_tag') + ' · ' + T('common.added_by', { name: p.addedBy || '' }) + ' · ' + T('x.is_this_you') + '</span></span></button></li>').join('') + '</ul>';
    h += '</section><h2 class="h3">' + T('reclaim.new') + '</h2>';
  }
  h += '<p class="lbl">' + T('join.choose_language') + '</p>' + langRow(c);
  h += '<p class="lbl">' + T('a11y.text_size') + '</p><div class="chips">' + [[1, 'a11y.size_normal'], [1.5, 'a11y.size_large'], [2, 'a11y.size_xl']].map(([v, k]) => '<button class="chip" data-a="g.size" data-v="' + v + '" aria-pressed="' + (d.size === v) + '">' + T(k) + '</button>').join('') + '</div>';
  h += '<label class="field"><span>' + T('join.name_label') + '</span><input class="input" data-f="name" autocomplete="given-name" value="' + esc(f.name || '') + '" placeholder="' + esc(t('x.name')) + '"></label>';
  h += '<details class="opt"' + (f.numOpen ? ' open' : '') + '><summary data-a="g.numToggle">' + T('x.bill_number') + '</summary><label class="field"><span>' + T('x.number_label') + '</span><input class="input" data-f="number" type="tel" inputmode="numeric" autocomplete="tel-national" value="' + esc(f.number || '') + '"></label>' +
    '<label class="tick"><input type="checkbox" data-f="consent"' + (f.consent ? ' checked' : '') + '> ' + T('bill.whatsapp_consent') + '</label><label class="tick"><input type="checkbox" data-f="offers"' + (f.offers ? ' checked' : '') + '> ' + T('x.offers_optin') + '</label><p class="sm mut">' + T('x.no_number_needed') + '</p></details>';
  h += '<p class="lbl">' + T('join.needs_title') + '</p><div class="chips">' + [['high_chair', 'ask.high_chair'], ['kid_plate', 'x.kid_plate']].map(([k, key]) => '<button class="chip" data-a="g.joinNeed" data-v="' + k + '" aria-pressed="' + !!(f.needs && f.needs[k]) + '">' + T(key) + '</button>').join('') + '</div>';
  const badNum = f.number && !f.consent;
  h += '<button class="btn pri" data-a="g.join"' + (badNum ? ' disabled' : '') + '>' + T('join.join_button') + '</button>' + (badNum ? '<p class="sm warn-t">' + T('bill.whatsapp_consent') + ' ✓</p>' : '');
  h += '<button class="btn sec" data-a="g.joinWaiter">' + T('x.ravi_order_btn') + '</button><p class="sm mut">' + T('join.no_phone_help') + '</p><p class="sm mut">' + T('reclaim.order_safe') + '</p></main>';
  return h;
}
function gLost(c) {
  const { s, tk } = c; const pid = tk.lost[tk.lost.length - 1]; const p = s.persons[pid]; const now_ = personPhone(c.st, pid);
  return '<div class="land"><h1 class="h2">' + T('x.now_other_phone', { name: phoneLabel(c.st, now_) }) + '</h1><p class="mut">' + esc(p ? p.name : '') + '</p>' +
    '<button class="btn pri" data-a="g.claim" data-v="' + esc(pid) + '">' + T('x.use_this_phone') + '</button><button class="btn line" data-a="g.forget">' + T('reclaim.not_me') + '</button></div>';
}
/* ---------- app shell ---------- */
function hdrButtons(c, slim) {
  const n = people(c.s).length;
  return '<button class="ib" data-a="g.sheet" data-v="aa" aria-label="' + T('a11y.text_size') + '">' + ICON.aa + '</button>' +
    '<button class="ib" data-a="g.sheet" data-v="lang" aria-label="' + T('common.language') + ': ' + esc(LANG_NAMES[CUR_LANG]) + '">' + ICON.globe + '<span class="ib-t" lang="' + CUR_LANG + '">' + esc(LANG_NAMES[CUR_LANG].slice(0, 2)) + '</span></button>' +
    (slim ? '' : '<button class="ib" data-a="g.sheet" data-v="people" aria-label="' + T('people.title') + ' (' + n + ')">' + ICON.people + '<span class="ib-t">' + n + '</span></button>');
}
function gApp(c) {
  const { d, u, s } = c; const tab = d.tab || 'menu';
  const head = '<header class="g-top"><div class="g-title"><h1>' + T('common.header', { table: TABLE }) + '</h1><p class="sub">' + esc(REST.name) + '</p></div>' + hdrButtons(c) + '</header>' + mtBadge() + gBanners(c);
  const big = (d.size || 1) >= 1.5;
  let h = (big ? '' : head) + '<main class="g-main" data-scroll="' + tab + '" id="main-' + c.devId + '">' + (big ? '<div class="inscroll">' + head + '</div>' : '');
  if ((d.size || 1) >= 2) { c.chipOnly = true; h += gDock(c); c.chipOnly = false; }
  h += tab === 'menu' ? gMenu(c) : tab === 'table' ? gTable(c) : tab === 'ask' ? gAsk(c) : gBill(c);
  h += '</main>' + gDock(c);
  if (u.showTo) h += gShowTo(c);
  if (u.sheet) h += gSheet(c);
  return h;
}
function gBanners(c) {
  const { s, st, d, u, tk, me, nowMs } = c; let h = '';
  if (d.online === false) h += '<div class="banner warn" role="status">' + ICON.wifi + '<div>' + T('x.offline_as_of', { table: TABLE, time: fmtTime(d.offlineAt) }) + '</div></div>';
  const ng = {}; for (const n of s.notices) if (!n.seen && tk.personIds.includes(n.to) && now() - n.at < 3 * MIN) { const k = n.by + '|' + n.menuId; (ng[k] ||= { by: n.by, menuId: n.menuId, qty: 0, ids: [] }); ng[k].qty += n.qty; ng[k].ids.push(n.id); }
  for (const g of Object.values(ng)) h += '<div class="banner info" role="status"><div>' + T('x.removed_your', { name: g.by, dish: (g.qty > 1 ? g.qty + ' × ' : '') + dishName(g.menuId) }) + '</div><button class="btn sm line" data-a="g.noticeSeen" data-v="' + esc(g.ids.join(',')) + '">' + T('common.close') + '</button></div>';
  for (const cl of s.claims) if (cl.status === 'pending' && tk.personIds.includes(cl.personId) && cl.token !== d.token) h += '<div class="banner warn" role="alert"><div>' + T('x.someone_wants', { name: s.persons[cl.personId].name }) + '<div class="row2"><button class="btn sm pri" data-a="g.approve" data-v="' + esc(cl.id) + '">' + T('x.thats_me') + '</button><button class="btn sm line" data-a="g.deny" data-v="' + esc(cl.id) + '">' + T('x.not_me') + '</button></div></div></div>';
  if (u.welcome && u.welcome.until > Date.now()) h += '<div class="banner ok" role="status">' + ICON.check + '<div>' + T('reclaim.welcome_back', { name: u.welcome.name }) + ' ' + T('reclaim.order_safe').split('.')[1] + '</div></div>';
  if (u.settingsPrompt) { const sp = u.settingsPrompt; h += '<div class="banner info" role="status"><div>' + T('x.use_settings', { name: sp.name, lang: LANG_NAMES[sp.lang], size: t(sp.size >= 2 ? 'a11y.size_xl' : sp.size >= 1.5 ? 'a11y.size_large' : 'a11y.size_normal') }) + '<div class="row2"><button class="btn sm pri" data-a="g.useSettings">' + T('x.yes') + '</button><button class="btn sm line" data-a="g.noSettings">' + T('x.no') + '</button></div></div></div>'; }
  if (s.lock) { const L = s.lock; h += '<div class="banner warn" role="alert">' + ICON.lock + '<div>' + T('x.locked_banner', { name: L.channel === 'table' ? WAITER : L.holder, place: lockPlace(L) }) + '</div></div>'; }
  if (!c.kid && me) for (const it of draftItems(s).filter(i => i.needsOk)) {
    const kidP = s.persons[it.forWhom];
    h += '<div class="banner warn"><div><b>' + esc(kidP ? kidP.name : '') + ': ' + esc(dishName(it.menuId)) + '</b> · ' + T('kid.needs_ok') + '<div class="row2"><button class="btn sm pri" data-a="g.allow" data-v="' + esc(it.id) + '">' + T('kid.allow') + '</button><button class="btn sm line" data-a="g.rm" data-v="' + esc(it.id) + '">' + T('kid.not_now') + '</button></div></div></div>';
  }
  if (st.sim.waiterBusy && !s.rounds.some(r => r.status === 'confirmed') && !s.rounds.some(r => r.status === 'sent')) h += '<p class="line-note" role="status">' + T('x.waiter_busy_first') + '</p>';
  const waitR = s.rounds.find(r => r.status === 'sent');
  if (waitR) { const age = (nowMs - waitR.sentAt) / MIN; h += '<p class="line-note" role="status">' + (age >= 2 ? T('x.longer_confirm') : T('x.waiting_waiter')) + '</p>'; }
  return h;
}
function gDock(c) {
  const { d, s, tk, me } = c; const tab = d.tab || 'menu';
  const drafts = draftItems(s).length; const openReq = s.requests.filter(q => q.status !== 'done').length;
  const owner = tk && s.persons[tk.owner];
  const onPhone = me && owner && owner.id !== me.id ? ' <span class="ad-sub">· ' + T('x.on_phone_of', { name: owner.name }) + '</span>' : '';
  const chip = me ? '<button class="adding' + (c.kid ? ' kid' : '') + '" data-a="g.adding"' + (c.kid ? ' data-hold="1"' : '') + ' aria-label="' + T('adding.as') + ': ' + esc(me.name) + '. ' + T('adding.switch') + '">' + T('adding.as') + ': <b>' + esc(me.name) + '</b> ▾' + onPhone + (c.kid ? '<span class="ad-sub">' + T('kid.exit') + '</span>' : '') + '</button>' : '';
  const tabs = [['menu', ICON.menu, 'tab.menu', 0], ['table', ICON.table, 'tab.table', drafts], ['ask', ICON.ask, 'tab.ask', openReq], ['bill', ICON.bill, 'tab.bill', 0]];
  if (c.chipOnly) return chip;
  return '<div class="dock">' + liveBar(c) + ((d.size || 1) >= 2 ? '' : chip) + '<nav class="tabs" aria-label="Sections">' + tabs.map(([k, ic, key, b]) => '<button data-a="g.tab" data-v="' + k + '"' + (tab === k ? ' aria-current="page"' : '') + '>' + ic + '<span>' + T(key) + '</span>' + (b ? '<span class="badge" aria-label="' + b + '">' + b + '</span>' : '') + '</button>').join('') + '</nav></div>';
}
/* ---------- search ---------- */
function normQ(s) {
  s = String(s || '').normalize('NFC').toLowerCase().replace(/[\s\-]+/g, '');
  if (/[a-z]/.test(s)) {
    s = s.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/dh/g, 'd').replace(/th/g, 't').replace(/bh/g, 'b').replace(/kh/g, 'k').replace(/ph/g, 'p').replace(/sh/g, 's').replace(/w/g, 'v').replace(/z/g, 'j');
    s = s.replace(/([bcdfghjklmnpqrstvxyz])\1+/g, '$1');
  }
  return s.replace(/[़಼्್்్]/g, '').replace(/[ाीूಾೀೂாீூాీూ]/g, m => ({ 'ा': '', 'ी': 'ि', 'ू': 'ु', 'ಾ': '', 'ೀ': 'ಿ', 'ೂ': 'ು', 'ா': '', 'ீ': 'ி', 'ூ': 'ு', 'ా': '', 'ీ': 'ి', 'ూ': 'ు' }[m]));
}
function lev1(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; }
function qMatch(q, cand) { const c = normQ(cand); if (!q) return true; return c.includes(q) || c.startsWith(q) || (q.length >= 5 && (lev1(q, c) || lev1(q, c.slice(0, q.length)) || lev1(q, c.slice(0, q.length + 1)))); }
const CONCEPT = { paneer: m => /paneer/.test(m.id), dal: m => /dal/.test(m.id), phulka: m => /phulka|roti/.test(m.id), naan: m => /naan/.test(m.id), lassi: m => /lassi/.test(m.id), chaas: m => /chaas/.test(m.id), curd_rice: m => /curd_rice/.test(m.id),
  dosa: m => /dosa/.test(m.id), biryani: m => /biryani/.test(m.id), chicken: m => /chicken/.test(m.id), mutton: m => /mutton/.test(m.id), fish: m => /fish/.test(m.id), mango: m => /mango/.test(m.id), water: m => /water/.test(m.id),
  ice_cream: m => /ice_cream|sundae|kulfi/.test(m.id), gulab_jamun: m => /gulab/.test(m.id), jain: m => m.jain === 'yes' || m.jain === 'can', no_sugar: m => m.sugarFree && (m.course === 'drinks' || m.course === 'desserts'), fries: m => /fries/.test(m.id), tikka: m => /tikka/.test(m.id) };
function searchMenu(q) {
  const nq = normQ(q); if (!nq) return null; const hit = new Set();
  for (const m of MENU.items) if (Object.values(m.names).some(n => qMatch(nq, n))) hit.add(m.id);
  for (const [k, al] of Object.entries(D.strings.search_aliases || {})) if (al.some(a => qMatch(nq, a)) && CONCEPT[k]) MENU.items.filter(CONCEPT[k]).forEach(m => hit.add(m.id));
  return hit;
}
/* ---------- menu ---------- */
function dishMarks(m, compact) {
  const mk = [];
  mk.push('<span class="mk ' + (m.veg ? 'veg' : 'nv') + '">' + vegMark(m.veg) + T(m.veg ? 'mark.veg' : 'mark.nonveg') + '</span>');
  if (m.allergens.includes('egg')) mk.push('<span class="mk">' + T('mark.egg') + '</span>');
  if (m.jain === 'yes') mk.push('<span class="mk jain"><span class="jb" aria-hidden="true">J</span>' + T('mark.jain_yes') + '</span>');
  else if (m.jain === 'can') mk.push('<span class="mk jain"><span class="jb" aria-hidden="true">J</span>' + T('mark.jain_can') + '</span>');
  else if (m.jain === 'no' && !compact) mk.push('<span class="mk">' + T('mark.jain_no') + '</span>');
  const al = m.allergens.filter(a => a !== 'egg').map(allergenLabel).concat((m.mayContain || []).map(a => '(' + allergenLabel(a) + '?)'));
  if (al.length) mk.push('<span class="mk al">' + ICON.warn + T('mark.contains', { allergens: al.join(', ') }) + '</span>');
  if (m.mrp) mk.push('<span class="mk">' + T('mark.mrp') + '</span>');
  if ((m.course === 'drinks' || m.course === 'desserts') && !m.mrp) mk.push('<span class="mk">' + (m.id === 'kulfi_no_sugar' ? T('x.milk_sugars') : m.sugarFree ? T('mark.no_added_sugar') : T('mark.has_sugar')) + '</span>');
  if (m.spicy >= 2 && !compact) mk.push('<span class="mk">' + T('mark.spicy') + '</span>');
  return '<div class="marks">' + mk.join('') + '</div>';
}
function dishCard(c, m, preOpen) {
  const st = c.st; const sold = !!st.sim.soldOut[m.id]; const price = priceNow(st, m.id);
  const who = preOpen ? '' : (c.me ? c.me.name : '');
  const en = CUR_LANG !== 'en' ? '<p class="en" lang="en">' + esc(m.name) + '</p>' : '';
  return '<article class="dish' + (sold ? ' sold' : '') + '" id="dish-' + c.devId + '-' + m.id + '">' + dishArt(m) + '<div class="dbody"><h3 class="dn">' + esc(dishName(m.id)) + '</h3>' + en + dishMarks(m, true) +
    '<p class="price"><span class="sr">' + T('a11y.price', { price: price }) + '</span><span aria-hidden="true">₹' + INR.format(price) + (m.half ? ' <span class="half">· ½ ₹' + m.half + '</span>' : '') + '</span></p>' +
    (sold ? '<p class="soldt">' + T('menu.sold_out') + '</p>' : '<button class="add" data-a="g.openAdd" data-v="' + m.id + '">' + (who ? T('x.add_for', { name: who }) : T('menu.add')) + '</button>') + '</div></article>';
}
function menuFilters(c) {
  const { u, s } = c; const f = u.f;
  const needy = people(s).filter(p => p.needs.jain || p.needs.diabetic || (p.needs.allergies || []).length || p.needs.kid || p.needs.vegetarian);
  return '<div class="chips filt" role="group" aria-label="Filters"><button class="chip" data-a="g.filt" data-v="veg" aria-pressed="' + !!f.veg + '">' + vegMark(true) + T('menu.filter_veg') + '</button><button class="chip" data-a="g.filt" data-v="jain" aria-pressed="' + !!f.jain + '">' + T('x.filter_jain') + '</button>' +
    needy.map(p => '<button class="chip" data-a="g.safe" data-v="' + esc(p.id) + '" aria-pressed="' + (f.safe === p.id) + '">' + T('menu.filter_safe_for', { name: p.name }) + '</button>').join('') + '</div>';
}
function menuList(c, preOpen) {
  const { u, s, st } = c; const f = u.f; let h = '';
  const hits = searchMenu(u.q);
  if (!(c.d.easy && !u.searchOpen)) h += '<label class="search"><span class="sr">' + T('menu.search') + '</span><input class="input" type="search" data-f="q" data-live="1" value="' + esc(u.q || '') + '" placeholder="' + esc(t('menu.search')) + '"></label><p class="sm mut tip">' + T('menu.search_tip') + '</p>';
  else h += '<button class="btn line" data-a="g.searchOpen">' + T('menu.search') + '</button>';
  if (!preOpen) h += menuFilters(c);
  h += '<nav class="cats" aria-label="Categories">' + CATS.map(([k, key]) => '<button class="chip" data-a="g.cat" data-v="' + k + '">' + T(key) + '</button>').join('') + '</nav>';
  if (!preOpen && !u.q) h += moreOf(c);
  const safeP = f.safe && s.persons[f.safe];
  let any = false;
  for (const [k, key, cats] of CATS) {
    if (k === 'combos') { if (!u.q) h += combosBlock(c); continue; }
    let list = MENU.items.filter(m => cats.includes(m.cat));
    if (hits) list = list.filter(m => hits.has(m.id));
    if (f.veg) list = list.filter(m => m.veg);
    if (f.jain) list = list.filter(m => m.jainOk);
    let unknown = [];
    if (safeP) { const ok = list.filter(m => !conflicts(m.id, autoMods(m.id, safeP), safeP).some(x => x.level === 'conflict')); list = ok; }
    if (!list.length) continue; any = true;
    h += '<section class="msec" id="sec-' + c.devId + '-' + k + '"><h2 class="h3">' + T(key) + '</h2>' + list.map(m => dishCard(c, m, preOpen)).join('') + '</section>';
  }
  if (!any) h += '<p class="empty">' + T('menu.no_results') + '</p>';
  return h;
}
function moreOf(c) {
  const s = c.s; const servedMains = liveItems(s).some(i => i.course === 'mains' && i.status === 'served');
  if (!servedMains) return '';
  const ids = [...new Set(liveItems(s).filter(i => i.status !== 'draft' && (i.course === 'breads' || /dal|rice/.test(i.menuId))).map(i => i.menuId))];
  if (!ids.length) return '';
  return '<div class="moreof"><p class="lbl">' + T('x.more_of') + ph('Later') + '</p><div class="chips">' + ids.map(id => '<button class="chip" data-a="g.openAdd" data-v="' + id + '">+ ' + esc(dishName(id)) + '</button>').join('') + '</div></div>';
}
function comboParts(cb) { return cb.components.map(k => (k.qty > 1 ? k.qty + ' × ' : '') + k.ids.map(id => dishName(id)).join(' / ')).join(' + ') + (cb.samePerson ? ' · ' + t('x.same_child') : ''); }
function combosBlock(c) {
  const st = c.st; const when = whenOf(now()); const b = billOf(st, 'preview');
  let h = '<section class="msec" id="sec-' + c.devId + '-combos"><h2 class="h3">' + T('x.combos') + ph('Next') + '</h2>';
  h += MENU.combos.map(cb => { const sep = cb.components.reduce((a, k) => a + Math.min(...k.ids.map(id => byId[id].price)) * k.qty, 0);
    return '<div class="combo"><b lang="en">' + esc(cb.name) + '</b> · ' + (cb.type === 'fixed_price' ? '₹' + cb.price : '−₹' + cb.amountOff) + '<p class="sm">' + esc(comboParts(cb)) + (cb.type === 'fixed_price' ? ' · ' + T('x.separately') + ' ₹' + INR.format(sep) + (cb.components.some(k => k.ids.length > 1) ? '+' : '') : '') + '</p><p class="sm mut">' + T('x.combo_auto') + '</p></div>'; }).join('');
  for (const ro of MENU.restaurantOffers || []) h += '<div class="combo off"><b lang="en">' + esc(ro.name.replace('Rs ', '₹')) + '</b><p class="sm">' + T('x.not_valid_tonight') + ': ' + T('x.thali_why') + '</p></div>';
  h += '<h3 class="h4">' + T('x.other_app') + '</h3>';
  for (const o of MENU.externalOffers) {
    const stt = offerStatus(o, when, b);
    const why = o.id === 'dineout_prebook_20' ? T('x.dineout_why') : o.id === 'district_pay_bank' ? T('x.district_why') : o.kind === 'not_accepted' ? T('x.eazy_why') : esc(o.scope);
    h += '<div class="combo' + (stt.ok && o.kind !== 'pay_through_platform' ? '' : ' off') + '"><b lang="en">' + esc(o.name) + '</b> · ' + (o.kind === 'not_accepted' ? T('x.not_accepted') : o.kind === 'pay_through_platform' ? T('x.district_only') : stt.ok ? T('x.valid_now') : T('x.not_valid_tonight')) + '<p class="sm">' + why + '</p></div>';
  }
  return h + '<p class="sm mut">' + T('x.offer_footer') + '</p></section>';
}
function kidMenu(c) {
  const list = MENU.items.filter(m => m.kid || m.cat === 'desserts' || ['mango_juice', 'french_fries', 'cheese_naan'].includes(m.id));
  return '<h2 class="h3">' + T('kid.picture_menu') + ph('Next') + '</h2><div class="kgrid">' + list.map(m => '<button class="ktile" data-a="g.openAdd" data-v="' + m.id + '"' + (c.st.sim.soldOut[m.id] ? ' disabled' : '') + '>' + dishArt(m, 'kart') + '<b>' + esc(dishName(m.id)) + '</b><span>₹' + priceNow(c.st, m.id) + '</span></button>').join('') + '</div><button class="btn line" data-a="g.kidMore">' + T('x.kids_menu_more') + '</button>';
}
function gMenu(c) {
  const { u, d } = c; let h = '';
  if (c.kid && !u.kidMore) return kidMenu(c);
  if (d.easy && c.me) h += '<button class="btn sec big" data-a="g.waiterOrders">' + ICON.call + T('x.ravi_order_btn') + '</button><p class="sm mut">' + T('a11y.easy_view_desc') + '</p>';
  return h + menuList(c, false);
}
/* ---------- add sheet ---------- */
function addTargets(c, sh) {
  const s = c.s; if (sh.sel.includes('ALL')) { const ps = people(s); const me = c.me; return ps.filter(p => !me || p.id !== me.id).map(p => p.id).concat(me ? [me.id] : []); }
  return sh.sel;
}
function sheetAdd(c) {
  const { s, st, u } = c; const sh = u.sheet; const m = byId[sh.menuId]; const preOpen = s.status !== 'open';
  let h = '<div class="sh-head">' + dishArt(m, 'art sm') + '<div><h2 class="h2">' + esc(dishName(m.id)) + '</h2>' + (CUR_LANG !== 'en' ? '<p class="en" lang="en">' + esc(m.name) + '</p>' : '') + '</div></div>' + dishMarks(m);
  h += '<p class="sm mut">' + esc(m.desc.replace(/Rs /g, '₹')) + '</p>' + ttsButton(c, 'dish:' + m.id);
  if (preOpen) {
    h += '<label class="field"><span>' + T('sheet.for_whom') + '</span><input class="input" data-f="forName" value="' + esc(u.form.forName || '') + '" placeholder="' + esc(t('x.draft_name')) + '"></label>';
  } else {
    const ps = people(s); const sel = sh.sel;
    h += '<p class="lbl">' + T('sheet.for_whom') + ' <span class="sm mut">· ' + T('x.pick_people') + '</span></p><div class="chips faces">' +
      ps.map(p => '<button class="chip face" data-a="g.addSel" data-v="' + esc(p.id) + '" aria-pressed="' + (sel.includes(p.id) || sel.includes('ALL')) + '"><span class="av sm">' + esc(p.name[0]) + '</span>' + esc(p.name) + '</button>').join('') +
      '<button class="chip" data-a="g.addSel" data-v="TABLE" aria-pressed="' + sel.includes('TABLE') + '">' + T('common.for_table') + '</button>' +
      '<button class="chip" data-a="g.addSel" data-v="ALL" aria-pressed="' + sel.includes('ALL') + '">' + T('sheet.for_everyone') + ' (' + ps.length + ')</button>' +
      '<button class="chip" data-a="g.addNewOpen">' + T('x.plus_person') + '</button></div>';
    if (sh.newOpen) h += '<div class="inline-add"><label class="field"><span>' + T('x.name') + '</span><input class="input" data-f="newPerson" value="' + esc(u.form.newPerson || '') + '"></label><button class="btn sm pri" data-a="g.addNewPerson">' + T('x.save') + '</button></div>';
    // inline warnings per target
    const targets = addTargets(c, sh); const multi = targets.length > 1;
    for (const pid of targets) {
      if (pid === 'TABLE') {
        const tmp = { menuId: m.id, forWhom: 'TABLE', mods: sh.mods }; const nf = sharedNotFor(s, tmp);
        if (nf.length) h += '<div class="warnbox">' + T('warn.not_for', { names: nf.map(x => x.name + ' (' + (x.reason === 'Jain' ? 'Jain' : notForText(m, x.reason)) + ')').join(', ') }) + '</div>';
        continue;
      }
      const p = s.persons[pid]; if (!p) continue;
      const mods = Object.assign({}, multi ? autoMods(m.id, p) : {}, sh.mods, (sh.fix || {})[pid] || {});
      const cf = conflicts(m.id, mods, p, s).filter(x => x.level !== 'removed');
      const dec = (sh.dec || {})[pid];
      for (const x of cf) {
        if (x.level === 'fixable' && !multi) continue;
        h += '<div class="warnbox" role="note"><b>' + esc(p.name) + '</b> · ' + esc(x.text) + (dec ? ' <span class="tag">' + esc(dec === 'out' ? t('x.leave_out') : dec === 'keep' ? t('warn.keep') : dec) + '</span>' : '') + '<div class="row2">' +
          (x.swap ? '<button class="btn sm line" data-a="g.dec" data-p="' + esc(pid) + '" data-v="swap:' + x.swap + '">' + T('x.swap_to', { dish: dishName(x.swap) }) + '</button>' : '') +
          (x.fix ? '<button class="btn sm line" data-a="g.dec" data-p="' + esc(pid) + '" data-v="fix">' + esc(x.fixLabel) + '</button>' : '') +
          (multi || x.need === 'kid_drink' ? '<button class="btn sm line" data-a="g.dec" data-p="' + esc(pid) + '" data-v="out">' + T('x.leave_out') + '</button>' : '') +
          '<button class="btn sm line" data-a="g.dec" data-p="' + esc(pid) + '" data-v="keep">' + T('warn.keep') + '</button></div></div>';
      }
      if ((p.needs.allergies || []).length && !multi) h += '<p class="sm note-al">' + T('warn.allergy_confirm') + ' ' + T('warn.allergy_tell_staff', { allergen: p.needs.allergies.map(allergenLabel).join(', ') }) + '</p>';
    }
    if (sh.dup) h += '<div class="warnbox" role="alert">' + T('x.dup_nudge', { name: sh.dup.by, dish: dishName(m.id), for: sh.dup.for }) + '<div class="row2"><button class="btn sm pri" data-a="g.dupOk">' + T('x.add_anyway') + '</button><button class="btn sm line" data-a="g.close">' + T('common.cancel') + '</button></div></div>';
    if (sh.qtyAsk) h += '<div class="warnbox" role="alert">' + T('warn.qty_check', { n: sh.qtyAsk.n }) + ' (' + esc(sh.qtyAsk.name) + ')<div class="row2"><button class="btn sm pri" data-a="g.qtyOk">' + T('x.yes') + '</button><button class="btn sm line" data-a="g.qtyOne">' + T('x.make_it', { n: 1 }) + '</button></div></div>';
  }
  h += '<p class="lbl">' + T('sheet.qty') + '</p><div class="stepper" role="group" aria-label="' + T('sheet.qty') + '"><button data-a="g.qty" data-v="-1" aria-label="' + T('a11y.one_less') + '">−</button><b aria-live="polite">' + sh.qty + '</b><button data-a="g.qty" data-v="1" aria-label="' + T('a11y.one_more') + '">+</button></div>';
  if (m.half) h += '<div class="chips"><button class="chip" data-a="g.portion" data-v="half" aria-pressed="' + (sh.portion === 'half') + '">' + T('sheet.half', { price: m.half }) + '</button><button class="chip" data-a="g.portion" data-v="full" aria-pressed="' + (sh.portion !== 'half') + '">' + T('sheet.full', { price: m.price }) + '</button></div>';
  if (m.spiceAdjustable) h += '<p class="lbl">' + T('sheet.spice') + '</p><div class="chips">' + [['chef', 'sheet.spice_chef'], ['none', 'sheet.spice_none'], ['mild', 'sheet.spice_mild'], ['hot', 'sheet.spice_hot']].map(([v, k]) => '<button class="chip" data-a="g.mod" data-k="spice" data-v="' + v + '" aria-pressed="' + ((sh.mods.spice || 'chef') === v) + '">' + T(k) + '</button>').join('') + '</div>';
  const tg = [];
  if (m.jain === 'can') tg.push(['jain', 'sheet.make_jain']);
  if ((m.removable || []).includes('cashew')) tg.push(['noCashew', 'sheet.no_cashew']);
  if ((m.removable || []).includes('dairy')) tg.push(['noGhee', 'sheet.no_ghee']);
  if (m.course === 'mains' && !m.kid) tg.push(['lessSalt', 'sheet.less_salt']);
  if (m.course !== 'desserts') tg.push(['serveFirst', 'sheet.serve_first']);
  if (tg.length) h += '<div class="chips toggles">' + tg.map(([k, key]) => '<button class="chip" data-a="g.modt" data-k="' + k + '" aria-pressed="' + !!sh.mods[k] + '">' + T(key) + '</button>').join('') + '</div>';
  if (!c.d.easy) h += '<label class="field"><span>' + T('sheet.note') + '</span><input class="input" data-f="note" value="' + esc(u.form.note || '') + '"></label>';
  if (m.course === 'desserts') h += '<p class="sm note">' + T('x.dessert_held_note') + '</p>';
  const unit = sh.portion === 'half' ? m.half : priceNow(st, m.id);
  const n = preOpen ? 1 : Math.max(1, addTargets(c, sh).filter(p => (sh.dec || {})[p] !== 'out').length);
  h += '<button class="btn pri" data-a="g.addConfirm">' + T('sheet.add_button', { amount: INR.format(unit * sh.qty * n) }) + (n > 1 ? ' · ×' + n : '') + '</button>';
  return h;
}
/* ---------- table tab ---------- */
function lineMeta(c, it) {
  const s = c.s; const parts = [];
  parts.push(it.forWhom === 'TABLE' ? t('common.for_table') : pName(s, it.forWhom));
  if (it.byName && it.status !== 'returned') parts.push(it.staff ? t('x.added_by_waiter', { name: it.byName }) : t('common.added_by', { name: it.byName }) + (it.via && it.byPid && (() => { const tk = personPhone(c.st, it.byPid); const o = tk && s.persons[tk.owner]; return o && o.id !== it.byPid ? ' · ' + t('x.on_phone_of', { name: o.name }) : ''; })() || ''));
  if (it.preOpen) parts.push(t('x.pre_open'));
  if (it.editedBy) parts.push(t('common.edited_by', { name: it.editedBy }));
  if (it.changedAfter) parts.push(t('x.changed_after', { name: it.changedAfter }));
  return esc(parts.filter(Boolean).join(' · '));
}
function flagChips(c, it) { return lineFlags(c.s, it).map(f => '<span class="flag f-' + f.k + '">' + esc(f.text) + '</span>').join(''); }
function lineHTML(c, it, opts) {
  opts = opts || {}; const s = c.s; const m = byId[it.menuId]; const st = c.st; const q = opts.queued && opts.queued.has(it.id);
  const draft = it.status === 'draft'; const sold = draft && st.sim.soldOut[it.menuId];
  const status = draft ? '' : lineStatus(st, it, c.nowMs);
  let h = '<div class="ln' + (sold ? ' sold' : '') + (status && status.k ? ' s-' + status.k : '') + '"><div class="ln-main">' + vegMark(m.veg) + '<span class="sr">' + T(m.veg ? 'mark.veg' : 'mark.nonveg') + '</span><b class="ln-n">' + esc(dishName(m.id)) + (it.qty > 1 ? ' ×' + it.qty : '') + '</b> <span class="price sm">' + rs((draft && it.portion !== 'half' ? priceNow(st, it.menuId) * 100 : unitPrice(it)) * it.qty) + '</span>' +
    '<div class="meta">' + lineMeta(c, it) + '</div><div class="flags">' + flagChips(c, it) + '</div>' + (status && status.text ? '<p class="st">' + esc(status.text) + '</p>' : '') + '</div>';
  if (draft && !opts.readonly) h += '<div class="ln-ctl"><div class="stepper sm" role="group" aria-label="' + T('sheet.qty') + ' ' + esc(dishName(m.id)) + '"><button data-a="g.lnQty" data-v="' + esc(it.id) + '" data-d="-1" aria-label="' + T('a11y.one_less') + '">−</button><b>' + it.qty + '</b><button data-a="g.lnQty" data-v="' + esc(it.id) + '" data-d="1" aria-label="' + T('a11y.one_more') + '">+</button></div></div>';
  if (!draft && it.status === 'served' && !it.problem && !opts.readonly && !it.remakeOf) h += '<div class="ln-ctl"><button class="linkb sm" data-a="g.problem" data-v="' + esc(it.id) + '">' + T('ask.something_wrong') + '</button></div>';
  h += '</div>';
  // nudges under the line
  const nz = [];
  if (q) nz.push('<p class="nz q">' + ICON.clock + T('x.queued') + '</p>');
  if (draft && it.priceAtAdd != null && priceNow(st, it.menuId) !== it.priceAtAdd && it.portion !== 'half') nz.push('<p class="nz warn">' + T('err.price_changed', { price: priceNow(st, it.menuId) }) + '</p>');
  if (sold) nz.push('<p class="nz bad" role="alert">' + T('x.sold_out_line', { dish: dishName(m.id) }) + ' <button class="btn sm line" data-a="g.pickAnother" data-v="' + esc(it.id) + '">' + T('menu.pick_another') + ' →</button></p>');
  if (it.needsOk) nz.push('<p class="nz">' + T('kid.waiting_ok', { name: 'a grown-up' }) + '</p>');
  if (draft) {
    const p = s.persons[it.forWhom];
    for (const k of it.kept || []) {
      if (k === 'diabetic') nz.push('<p class="nz warn">' + esc(p ? p.name : '') + ' · ' + T('needs.diabetic') + ' · ' + T('mark.has_sugar') + ' <button class="btn sm line" data-a="g.swapLine" data-v="' + esc(it.id) + '" data-m="masala_chaas">' + T('x.swap_to', { dish: dishName(it.course === 'desserts' ? 'kulfi_no_sugar' : 'masala_chaas') }) + '</button></p>');
      if (k === 'kid_drink') nz.push('<p class="nz warn">' + esc(p ? p.name : '') + ' · ' + T('people.kid_tag') + ' <button class="btn sm line" data-a="g.rm" data-v="' + esc(it.id) + '">' + T('x.remove') + '</button></p>');
    }
    const dup = draftItems(s).find(o => o.id !== it.id && o.menuId === it.menuId && o.forWhom === it.forWhom && o.forWhom !== 'TABLE' && o.byPid !== it.byPid);
    if (dup && !(it.kept || []).includes('dupok')) nz.push('<p class="nz warn">' + T('x.dup_line', { name: dup.byName, for: pName(s, it.forWhom) }) + ' <button class="btn sm line" data-a="g.rm" data-v="' + esc(it.id) + '">' + T('x.remove') + '</button><button class="btn sm line" data-a="g.keepDup" data-v="' + esc(it.id) + '">' + T('x.keep_all') + '</button></p>');
    const same = draftItems(s).filter(o => o.menuId === it.menuId && o.forWhom === it.forWhom && it.forWhom !== 'TABLE');
    const tot = qtyOf(same); if (tot >= 3 && same[0] === it) nz.push('<p class="nz warn">' + T('warn.qty_check', { n: tot }) + '</p>');
  }
  if (it.forWhom === 'TABLE') {
    const nf = sharedNotFor(s, it);
    if (nf.length) {
      const own = nf.map(x => { const o = ownSuitable(s, x.pid); return o.length ? T('x.has_own_ok', { name: x.name }) : T('x.has_none_yet', { name: x.name, need: x.reason }) + ' <button class="btn sm line" data-a="g.addForPerson" data-v="' + esc(x.pid) + '">' + T('x.add_for', { name: x.name }) + '</button>'; });
      const grouped = nf.length > 3 ? t('x.vegetarians', { n: nf.filter(x => x.reason === 'vegetarian').length }) + ' · ' + nf.filter(x => x.reason !== 'vegetarian').map(x => x.name + ' (' + notForText(m, x.reason) + ')').join(', ') : nf.map(x => x.name + ' (' + (x.reason === 'Jain' ? 'Jain: ' : '') + notForText(m, x.reason) + ')').join(', ');
      nz.push('<p class="nz nf">' + T('warn.not_for', { names: grouped }) + '<br>' + own.filter((v, i, a) => a.indexOf(v) === i).slice(0, 3).join(' · ') + '</p>');
    }
  }
  return h + nz.join('');
}
function courseGroup(it, hasMains) { const c = it.course; return c === 'breads' && hasMains ? 'mains' : c; }
function summaryLine(c, items) {
  const s = c.s; const parts = [t('table.summary', { people: people(s).length, items: qtyOf(items) })];
  const jainBy = {}; let jainN = 0;
  for (const it of items) { const p = s.persons[it.forWhom]; if (it.mods.jain || (p && p.needs.jain)) { jainN += it.qty; const k = it.forWhom === 'TABLE' ? t('common.for_table') : pName(s, it.forWhom); jainBy[k] = (jainBy[k] || 0) + it.qty; } }
  if (jainN) parts.push(t('x.sum_jain', { n: jainN, who: Object.entries(jainBy).map(([k, v]) => k + ' ' + v).join(', ') }));
  for (const p of people(s)) {
    const al = (p.needs.allergies || []).filter(a => typeof a === 'string');
    if (al.length) { const n = items.filter(i => i.forWhom === p.id && al.some(a => allergyMatch(byId[i.menuId], a))).length; parts.push(t('x.sum_allergy', { name: p.name, allergen: al.map(allergenLabel).join(', '), n })); }
    if (p.needs.kid) { const n = qtyOf(items.filter(i => i.forWhom === p.id && byId[i.menuId].kid)); if (n) parts.push(p.name + ': ' + t('people.kid_tag') + ' × ' + n); }
    if (p.needs.diabetic) parts.push(p.name + ': ' + t('needs.diabetic').split('·')[0].trim());
    if (p.waiterOrders) parts.push(p.name + ': ' + t('x.waiter_will_add'));
  }
  const first = items.filter(i => i.mods.serveFirst); if (first.length) parts.push(first.map(i => pName(s, i.forWhom) + ': ' + dishName(i.menuId)).join(', ') + ' · ' + t('status.kids_first'));
  return esc(parts.join(' · '));
}
function nextRoundBlock(c) {
  const { s, st, u, d } = c; const drafts = draftItems(s); const queued = queuedIds(c.devId);
  const n = nextRoundN(s);
  let h = '<section class="card nr" aria-labelledby="nr-' + c.devId + '"><h2 class="h3" id="nr-' + c.devId + '">' + T('table.next_round') + ' · ' + T('table.check') + ' · ' + T('table.round', { round: n }) + '</h2>';
  if (!drafts.length) {
    const prev = s.rounds[s.rounds.length - 1];
    if (u.justSent && u.justSent.until > Date.now() && prev) h += '<button class="btn pri" disabled>' + T('table.already_sent', { name: prev.sentBy, time: fmtTime(prev.sentAt) }) + '</button>';
    return h + '<div class="row2"><p class="mut" style="margin:0;flex:1 1 10rem">' + (s.rounds.length ? T('x.nothing_yet_round') : T('table.empty')) + '</p><button class="btn sm line" data-a="g.tab" data-v="menu">' + T('x.open_menu') + '</button></div></section>';
  }
  h += '<p class="summary">' + summaryLine(c, drafts.filter(i => !i.needsOk)) + '</p>';
  const hasMains = drafts.some(i => i.course === 'mains');
  if (u.tableMode === 'course') {
    for (const cg of COURSE_ORDER) {
      const list = drafts.filter(i => courseGroup(i, hasMains) === cg); if (!list.length) continue;
      h += '<h3 class="h4">' + T('x.course_' + cg) + ' · ' + qtyOf(list) + '</h3>' + list.map(i => lineHTML(c, i, { queued })).join('');
    }
  } else {
    const groups = {}; drafts.forEach(i => { (groups[i.forWhom] ||= []).push(i); });
    for (const pid of s.porder.concat(['TABLE'])) {
      const list = groups[pid]; const p = s.persons[pid];
      if (!list) { if (p && p.waiterOrders) h += '<h3 class="h4">' + esc(p.name) + '</h3><p class="mut sm">' + T('x.waiter_will_add') + '</p>'; continue; }
      h += '<h3 class="h4">' + (pid === 'TABLE' ? T('common.for_table') : esc(p.name)) + '</h3>' + list.map(i => lineHTML(c, i, { queued })).join('');
    }
    const empty = people(s).filter(p => !liveItems(s).some(i => i.forWhom === p.id) && !p.waiterOrders);
    if (empty.length) h += '<p class="sm mut">' + esc(empty.map(p => p.name).join(', ')) + ': ' + T('people.no_items') + '</p>';
  }
  const hasEarly = drafts.some(i => ['drinks', 'starters'].includes(i.course));
  const holdDefault = hasMains && hasEarly;
  const hold = u.holdMains == null ? holdDefault : u.holdMains;
  if (hasMains) h += '<div class="holdbox"><p class="lbl">' + T('x.course_mains') + ph('Next') + '</p><div class="seg" role="group"><button data-a="g.hold" data-v="1" aria-pressed="' + hold + '">' + T('x.hold_until') + '</button><button data-a="g.hold" data-v="0" aria-pressed="' + !hold + '">' + T('course.send_as_ready') + '</button></div>' +
    (hold ? '<p class="sm">' + T('x.held_mains') + '</p>' : '') + '<label class="tick"><input type="checkbox" data-f="eldersFirst"' + (u.form.eldersFirst ? ' checked' : '') + '> ' + T('x.elders_first') + '</label></div>';
  if (drafts.some(i => i.course === 'desserts')) h += '<p class="sm">' + T('x.course_desserts') + ': ' + T('course.held') + '</p>';
  // totals
  const round = drafts.filter(i => !i.needsOk);
  const up = i => (i.portion === 'half' ? byId[i.menuId].half : priceNow(st, i.menuId)) * 100;
  const food = round.filter(i => !byId[i.menuId].mrp).reduce((a, i) => a + up(i) * i.qty, 0), mrp = round.filter(i => byId[i.menuId].mrp).reduce((a, i) => a + up(i) * i.qty, 0);
  const pv = billOf(st, 'preview');
  h += '<div class="tot"><div><span>' + T('bill.food_drinks') + ' (' + T('table.round', { round: n }) + ')</span><b>' + rs(food) + '</b></div><div><span>' + T('bill.gst') + '</span><b>' + rs(pct(food, 0.05)) + '</b></div>' + (mrp ? '<div><span>' + T('bill.mrp') + '</span><b>' + rs(mrp) + '</b></div>' : '') +
    (pv.offers ? '<div class="ok-t"><span>' + esc(pv.picks.map(p => MENU.combos.find(x => x.id === p.comboId).name).join(', ')) + ' (table)</span><b>' + rs(-pv.offers) + '</b></div>' : '') + '</div>';
  if (pv.offers) h += comboBanner(c, pv);
  h += '<p class="sm mut">' + T('bill.service_note') + ' ' + T('bill.no_app_fee') + '</p>';
  const soldOut = round.some(i => st.sim.soldOut[i.menuId]);
  if (c.kid) h += '<button class="btn pri" disabled>' + T('kid.ask_grownup_send') + '</button>';
  else if (soldOut) h += '<button class="btn pri" disabled>' + T('err.sold_out_send') + '</button>';
  else if (u.sending) h += '<button class="btn pri" disabled aria-busy="true"><span class="spin" aria-hidden="true"></span>' + T('table.sending') + '</button>';
  else h += '<button class="btn pri" data-a="g.send"' + (round.length ? '' : ' disabled') + '>' + T('x.send_round', { round: n }) + '</button>';
  h += '<p class="sm mut">' + T('x.send_sub') + '</p></section>';
  return h;
}
function comboBanner(c, b) {
  const s = c.s; return b.picks.map(p => {
    const cb = MENU.combos.find(x => x.id === p.comboId); const sep = p.units.reduce((a, u) => a + byId[u.menuId].price * 100, 0);
    const uses = p.units.map(u => { const l = s.items[u.lineId]; return dishName(u.menuId) + ' (' + (l ? pName(s, l.forWhom) : '') + ')'; });
    const open = c.u.expand['combo-' + p.comboId];
    return '<div class="banner ok combo-b"><div>' + T('bill.offer', { offer: cb.name, amount: INR.format(p.saving / 100) }) + ' ' + T('x.uses', { items: uses.join(', ') }) + ' ' + T('x.nobody_changes') + ph('Next') +
      '<button class="linkb" data-a="g.expand" data-v="combo-' + p.comboId + '" aria-expanded="' + !!open + '">' + T('x.see_how') + '</button>' +
      (open ? '<div class="cmp"><div><span>' + T('x.separately') + '</span><b>' + rs(sep) + '</b></div><div><span>' + T('x.combo') + '</span><b>' + rs(sep - p.saving) + '</b></div><p class="sm">We check every combo against your whole table\'s order, across all rounds, and keep the cheapest.</p></div>' : '') + '</div></div>';
  }).join('');
}
function roundStatusLine(c, r) {
  if (r.status === 'sent') { const age = (c.nowMs - r.sentAt) / MIN; return age >= 2 ? T('x.longer_confirm') : T('x.waiting_waiter'); }
  return T('x.confirmed_by', { name: r.confirmedBy, time: fmtTime(r.confirmedAt) });
}
function courseBlock(c, r, cg, list) {
  const s = c.s; const live = list.filter(i => i.status !== 'cancelled');
  const served = live.filter(i => i.status === 'served' && !(i.problem && i.problem.status === 'remaking')).length;
  const held = live.filter(i => i.status === 'held');
  let head = T('x.course_' + cg);
  if (held.length === live.length && held.length) head += ' · ' + T('course.held');
  else if (served === live.length && live.length) head += ' · <span class="ok-t">' + T('status.all_served', { time: fmtTime(Math.max(...live.map(i => i.servedAt || 0))) }) + '</span>';
  else if (r.status === 'confirmed') head += ' · ' + T('x.mains_n_served', { course: '', done: served, total: live.length }).replace(/^ · /, '');
  let h = '<div class="cblock"><h4 class="h4">' + head + '</h4>';
  // delay reason line
  const delayed = live.filter(i => ['cooking', 'ready'].includes(i.status) && delayFor(s, i));
  if (delayed.length) {
    const onTime = live.filter(i => ['cooking', 'ready'].includes(i.status) && !delayFor(s, i));
    const dl = s.delays[s.delays.length - 1];
    h += '<p class="line-note">' + T('x.delay_line', { course: delayed.map(i => dishName(i.menuId)).join(', '), min: dl.min, reason: dl.station === 'tandoor' ? t('x.tandoor_busy') : t('x.station_busy', { station: dl.station }), ontime: onTime.length ? onTime.map(i => dishName(i.menuId)).join(', ') : '—' }) + '</p>';
  }
  if (held.length && r.status === 'confirmed') {
    const reqd = s.requests.find(q => q.kind === 'ready_course' && q.sub === cg && q.status !== 'done');
    h += reqd ? '<p class="sm ok-t">' + ICON.check + T('x.ready_told') + '</p>' : '<button class="btn sec" data-a="g.readyFor" data-v="' + cg + '">' + T(cg === 'desserts' ? 'course.ready_dessert' : 'course.ready_mains') + '</button>';
  }
  return h + live.map(i => lineHTML(c, i, { readonly: false })).join('') + '</div>';
}
function roundBlock(c, r) {
  const s = c.s; const items = r.itemIds.map(id => s.items[id]).filter(i => i && i.status !== 'cancelled');
  const extra = Object.values(s.items).filter(i => i.round === r.n && (i.status === 'returned') && !r.itemIds.includes(i.id));
  const hasMains = items.some(i => i.course === 'mains');
  let h = '<section class="card round"><h3 class="h3">' + T('x.round_sent_by', { round: r.n, time: fmtTime(r.sentAt), name: r.sentBy }) + '</h3><p class="rs">' + roundStatusLine(c, r) + (r.eldersFirst ? ' · ' + T('x.elders_first') : '') + '</p>';
  for (const cg of COURSE_ORDER) { const list = items.filter(i => courseGroup(i, hasMains) === cg); if (list.length) h += courseBlock(c, r, cg, list); }
  if (extra.length) h += '<div class="hist">' + extra.map(i => '<p class="struck"><s>' + esc(dishName(i.menuId)) + '</s> · ' + T('x.sent_by_mistake') + '</p>').join('') + '</div>';
  if (r.status === 'confirmed' && items.some(i => !['served', 'cancelled'].includes(i.status))) h += '<button class="linkb" data-a="g.changeReq" data-v="' + r.n + '">' + T('table.change_request') + '</button>';
  return h + '</section>';
}
function personCard(c, p) {
  const s = c.s; const items = liveItems(s).filter(i => i.forWhom === p.id && i.status !== 'draft' && !i.remakeOf);
  const tk = personPhone(c.st, p.id); const owner = tk && s.persons[tk.owner];
  const tag = p.hasDevice ? (owner && owner.id !== p.id ? t('x.on_phone_of', { name: owner.name }) : t('x.has_phone')) : t('people.no_phone_tag') + ' · ' + t('common.added_by', { name: p.addedBy || '' }) + (owner ? ' · ' + t('x.on_phone_of', { name: owner.name }) : '');
  return '<section class="card pcard"><header><span class="av">' + esc(p.name[0]) + '</span><div><h3 class="h4">' + esc(p.name) + '</h3><p class="meta">' + esc(tag) + '</p>' + needsChips(p) + '</div><button class="btn sm line" data-a="g.showTo" data-v="' + esc(p.id) + '">' + T('x.show_big') + '</button></header>' +
    (items.length ? items.map(i => lineHTML(c, i)).join('') : '<p class="mut sm">' + T('people.no_items') + '</p>') + '</section>';
}
function needsChips(p) {
  const n = p.needs || {}; const out = [];
  if (n.jain) out.push(t('mark.jain_yes').toUpperCase()); else if (n.vegetarian) out.push(t('needs.vegetarian'));
  if (n.diabetic) out.push(t('needs.diabetic').split('·')[0].trim().toUpperCase());
  if (n.kid) out.push(t('people.kid_tag').toUpperCase() + (n.ageBand === 'under6' ? ' <6' : ''));
  if (n.noSpice) out.push(t('sheet.spice_none'));
  for (const a of n.allergies || []) out.push(t('x.allergy_caps') + ': ' + allergenLabel(a).toUpperCase());
  if (n.serveFirst || n.elder) out.push(t('needs.serve_first'));
  return out.length ? '<div class="flags">' + out.map(x => '<span class="flag f-need">' + esc(x) + '</span>').join('') + '</div>' : '';
}

/* ---------- live tracker: delivery-app style visibility from Send to served ---------- */
const STATION_NAME = { tandoor: 'The tandoor', curry: 'The curry station', fry: 'The fry station', bar: 'The bar', dessert: 'The dessert counter', cold: 'The cold counter' };
function fmtMins(ms) { return Math.max(0, Math.round(ms / MIN)); }
function roundTrack(st, r, nowMs) {
  const s = st.s;
  const items = r.itemIds.map(id => s.items[id]).filter(i => i && !['cancelled', 'returned'].includes(i.status));
  const active = items.filter(i => i.status !== 'held');
  const held = items.filter(i => i.status === 'held');
  const cooking = active.filter(i => i.status === 'cooking' || i.status === 'ready');
  const served = active.filter(i => i.status === 'served');
  let stage = 0;
  if (r.status === 'confirmed') stage = 1;
  if (cooking.length || served.length) stage = 2;
  if (active.some(i => i.status === 'ready') || (served.length && cooking.length)) stage = 3;
  if (active.length && served.length === active.length) stage = 4;
  let lo = null, hi = null, late = 0;
  for (const it of cooking) {
    const [a, b] = rangeOf(s, it); const L = it.startAt + (a + 1) * MIN, Hh = it.startAt + (b + 2) * MIN;
    lo = lo == null ? L : Math.max(lo, L); hi = hi == null ? Hh : Math.max(hi, Hh);
    const el = (nowMs - it.startAt) / MIN; if (el > b) late = Math.max(late, Math.round(el - b));
  }
  const t0 = r.sentAt; const end = stage === 4 ? Math.max(...served.map(i => i.servedAt)) : (hi || nowMs + 15 * MIN);
  const pct = stage === 4 ? 100 : Math.max(6, Math.min(96, 100 * (nowMs - t0) / Math.max(1, end - t0)));
  const stations = [...new Set(cooking.map(i => byId[i.menuId].station))];
  const delays = s.delays.filter(x => stations.includes(x.station) && nowMs - x.at < 30 * MIN);
  const firstCook = items.filter(i => i.startAt).map(i => i.startAt).sort((x, y) => x - y)[0] || null;
  const firstReady = items.filter(i => i.readyAt).map(i => i.readyAt).sort((x, y) => x - y)[0] || null;
  const lastServed = stage === 4 ? end : null;
  return { r, items, active, held, cooking, served, stage, lo, hi, late, pct, delays, firstCook, firstReady, lastServed };
}
const TRK_HEAD = ['Waiting for Ravi to confirm', 'Confirmed by Ravi', 'Cooking in the kitchen', 'Coming to your table', 'All served'];
function trkEta(k, nowMs) {
  if (k.stage === 4) return '<b>' + fmtTime(k.lastServed) + '</b><span>took ' + fmtMins(k.lastServed - k.r.sentAt) + ' min</span>';
  if (k.stage <= 1 && !k.cooking.length) return '<b>' + (k.stage === 0 ? 'Confirming' : 'Starting') + '</b><span>' + (k.stage === 0 ? 'sent ' + fmtMins(nowMs - k.r.sentAt) + ' min ago' : 'kitchen has it') + '</span>';
  if (k.hi && nowMs >= k.hi) return '<b>Any minute</b><span>' + (k.late ? k.late + ' min late' : 'nearly there') + '</span>';
  if (k.lo && nowMs >= k.lo) return '<b>by ' + fmtTime(k.hi) + '</b><span>within ' + fmtMins(k.hi - nowMs) + ' min</span>';
  return '<b>' + fmtTime(k.lo) + '–' + fmtTime(k.hi) + '</b><span>in ' + fmtMins(k.lo - nowMs) + '–' + fmtMins(k.hi - nowMs) + ' min</span>';
}
function trkItemPill(c, it) {
  const s = c.s; const nowMs = c.nowMs;
  if (it.status === 'served') return '<span class="tp ok">Served ' + fmtTime(it.servedAt) + '</span>';
  if (it.status === 'ready') return '<span class="tp go">On its way</span>';
  if (it.status === 'held') return '<span class="tp hold">Held · you decide</span>';
  if (it.status === 'sent') return '<span class="tp">Waiting for Ravi</span>';
  if (it.status === 'cooking') {
    const [a, b] = rangeOf(s, it); const el = (nowMs - it.startAt) / MIN;
    if (el >= b) return '<span class="tp late">Any minute' + (el >= b + 2 ? ' · ' + Math.round(el - b) + ' min late' : '') + '</span>';
    return '<span class="tp">Cooking · ' + Math.max(0, Math.round(a - el)) + '–' + Math.max(1, Math.round(b - el)) + ' min</span>';
  }
  return '<span class="tp">' + esc(it.status) + '</span>';
}
function trackerCard(c, k) {
  const r = k.r; const nowMs = c.nowMs; const s = c.s;
  const steps = [
    ['Sent by ' + esc(r.sentBy), fmtTime(r.sentAt)],
    ['Confirmed by ' + esc(r.confirmedBy || 'Ravi'), r.confirmedAt ? fmtTime(r.confirmedAt) : ''],
    ['In the kitchen', k.firstCook ? fmtTime(k.firstCook) : ''],
    ['Coming to your table', k.firstReady ? fmtTime(k.firstReady) : ''],
    ['All served', k.lastServed ? fmtTime(k.lastServed) : (k.hi ? 'by ~' + fmtTime(k.hi) : '')],
  ];
  let h = '<section class="trk' + (k.late ? ' is-late' : '') + (k.stage === 4 ? ' is-done' : '') + '" aria-live="polite">';
  h += '<div class="trk-h"><div><p class="trk-k">Round ' + r.n + ' · ' + k.active.length + ' dish' + (k.active.length === 1 ? '' : 'es') + (k.held.length ? ' · ' + k.held.length + ' held' : '') + '</p><h3 class="trk-t">' + TRK_HEAD[k.stage] + '</h3></div><div class="trk-eta">' + trkEta(k, nowMs) + '</div></div>';
  h += '<div class="trk-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(k.pct) + '"><i style="width:' + k.pct.toFixed(0) + '%"></i></div>';
  h += '<ol class="trk-steps">' + steps.map((x, i) => '<li class="' + (i < k.stage ? 'done' : i === k.stage ? (k.stage === 4 ? 'done' : 'now') : '') + '"><span class="trk-dot"></span><span class="trk-l">' + x[0] + '</span><span class="trk-tm">' + x[1] + '</span></li>').join('') + '</ol>';
  for (const d of k.delays) h += '<p class="trk-why">⏱ ' + esc(STATION_NAME[d.station] || 'The kitchen') + ' is busy: about ' + d.min + ' min more. Ravi knows; no need to chase.</p>';
  if (k.late && !k.delays.length) h += '<p class="trk-why">⏱ Running ' + k.late + ' min behind. Ravi has been told automatically.</p>';
  if (k.held.length) h += '<p class="trk-hold">' + k.held.length + ' held until you say “ready for mains”. Nothing is cooked before you want it.</p>';
  const show = k.active.slice(0, 6);
  h += '<ul class="trk-items">' + show.map(it => { const p = it.forWhom === 'TABLE' ? 'Table' : (s.persons[it.forWhom] || {}).name || ''; return '<li><span>' + esc(dishName(it.menuId)) + ' <em>' + esc(p) + '</em></span>' + trkItemPill(c, it) + '</li>'; }).join('') + (k.active.length > 6 ? '<li class="mut">+' + (k.active.length - 6) + ' more</li>' : '') + '</ul>';
  return h + '</section>';
}
function trackerSection(c) {
  const { st, s, nowMs } = c; if (!s.rounds.length) return '';
  const ks = s.rounds.slice().reverse().map(r => roundTrack(st, r, nowMs));
  const live = ks.filter(k => k.stage < 4 || k.held.length); const done = ks.filter(k => k.stage === 4 && !k.held.length);
  let h = '<h2 class="h3">Where’s our food?</h2>';
  const firstServed = liveItems(s).filter(i => i.servedAt).map(i => i.servedAt).sort((x, y) => x - y)[0];
  if (s.openedAt) h += '<p class="trk-sum">Seated ' + fmtTime(s.openedAt) + ' · first round sent ' + fmtTime(s.rounds[0].sentAt) + (firstServed ? ' · first dish served ' + fmtTime(firstServed) : '') + '</p>';
  h += live.map(k => trackerCard(c, k)).join('');
  h += done.map(k => '<p class="trk-past">✓ Round ' + k.r.n + ' · all ' + k.active.length + ' served by ' + fmtTime(k.lastServed) + ' · took ' + fmtMins(k.lastServed - k.r.sentAt) + ' min</p>').join('');
  return h;
}
function liveBar(c) {
  const { st, s, nowMs } = c; const tab = c.d.tab || 'menu'; if (tab === 'table' || !s.rounds.length) return '';
  const k = s.rounds.slice().reverse().map(r => roundTrack(st, r, nowMs)).find(x => x.stage < 4); if (!k) return '';
  const eta = k.stage === 4 ? '' : k.hi ? (nowMs >= k.hi ? 'any minute' : nowMs >= k.lo ? 'by ' + fmtTime(k.hi) : fmtTime(k.lo) + '–' + fmtTime(k.hi)) : (k.stage === 0 ? 'waiting for Ravi' : 'starting');
  return '<button class="livebar' + (k.late ? ' late' : '') + '" data-a="g.tab" data-v="table"><span class="lb-dot"></span><span class="lb-t"><b>Round ' + k.r.n + ' · ' + TRK_HEAD[k.stage] + '</b><span>' + eta + ' · tap to track</span></span><i style="width:' + k.pct.toFixed(0) + '%"></i></button>';
}

function gTable(c) {
  const { s, u } = c; let h = '';
  h += '<div class="seg" role="group" aria-label="View"><button data-a="g.tmode" data-v="person" aria-pressed="' + (u.tableMode !== 'course') + '">' + T('table.by_person') + '</button><button data-a="g.tmode" data-v="course" aria-pressed="' + (u.tableMode === 'course') + '">' + T('table.by_course') + '</button></div>';
  h += '<div class="chips mine"><button class="chip" data-a="g.showTo" data-v="' + esc(c.me.id) + '">' + T('table.mine') + '</button>' + people(s).filter(p => p.id !== c.me.id).map(p => '<button class="chip" data-a="g.showTo" data-v="' + esc(p.id) + '">' + esc(p.name) + '</button>').join('') + '</div>';
  h = trackerSection(c) + h;
  h += nextRoundBlock(c);
  if (u.tableMode === 'course') h += s.rounds.slice().reverse().map(r => roundBlock(c, r)).join('');
  else if (s.rounds.length) h += '<h2 class="h3">' + T('people.title') + '</h2>' + people(s).map(p => personCard(c, p)).join('') + tableItemsCard(c) + s.rounds.slice().reverse().map(r => '<p class="sm mut">' + T('x.round_sent_by', { round: r.n, time: fmtTime(r.sentAt), name: r.sentBy }) + ' · ' + roundStatusLine(c, r) + '</p>').join('');
  return h;
}
function tableItemsCard(c) {
  const items = liveItems(c.s).filter(i => i.forWhom === 'TABLE' && i.status !== 'draft'); if (!items.length) return '';
  return '<section class="card pcard"><header><span class="av tb">T</span><div><h3 class="h4">' + T('common.for_table') + '</h3></div></header>' + items.map(i => lineHTML(c, i)).join('') + '</section>';
}
function gShowTo(c) {
  const s = c.s; const p = s.persons[c.u.showTo]; if (!p) return '';
  const lang = (p.prefs && p.prefs.lang) || c.d.lang; const save = CUR_LANG; CUR_LANG = lang;
  const mine = liveItems(s).filter(i => i.forWhom === p.id && !i.remakeOf && i.status !== 'returned');
  const shared = liveItems(s).filter(i => i.forWhom === 'TABLE' && i.status !== 'draft');
  const okShared = shared.filter(i => !notFor(byId[i.menuId], i, splitPerson(p))), notShared = shared.filter(i => notFor(byId[i.menuId], i, splitPerson(p)));
  const row = i => { const m = byId[i.menuId]; const stt = i.status === 'draft' ? { text: t('x.queued').split('·')[0] } : lineStatus(c.st, i, c.nowMs); const jain = (i.mods.jain || m.jain === 'yes') && p.needs.jain;
    return '<li>' + vegMark(m.veg) + '<b>' + esc(dishName(m.id)) + (i.qty > 1 ? ' ×' + i.qty : '') + '</b>' + (i.forWhom === 'TABLE' ? ' <span class="sm">(' + T('common.for_table') + ')</span>' : '') + (jain ? ' <span class="flag f-jain">✓ ' + T('mark.jain_yes') + '</span>' : '') + (i.mods.noCashew ? ' <span class="flag f-allergy">✓ ' + T('sheet.no_cashew') + '</span>' : '') + '<span class="st">' + esc(stt.text || '') + '</span></li>'; };
  const pending = mine.filter(i => i.status !== 'served');
  let h = '<div class="showto" role="dialog" aria-modal="true" aria-label="' + T('a11y.show_to', { name: p.name }) + '" lang="' + lang + '" data-a="g.showClose"><div class="st-in"><p class="st-k">' + T('a11y.show_to', { name: '' }) + '</p><h2>' + esc(p.name) + '</h2>' + needsChips(p) +
    '<ul>' + mine.concat(okShared).map(row).join('') + '</ul>' + (!pending.length && mine.length ? '<p>' + T('x.everything_came', { name: p.name }) + '</p>' : '') +
    (notShared.length ? '<div class="notfor"><h3>' + T('x.not_for_name', { name: p.name }) + '</h3><ul>' + notShared.map(i => '<li>' + esc(dishName(i.menuId)) + ' (' + esc(notForText(byId[i.menuId], notFor(byId[i.menuId], i, splitPerson(p)))) + ')</li>').join('') + '</ul></div>' : '') +
    ttsButton(c, 'person:' + p.id) + '<p class="sm">' + T('x.tap_to_close') + '</p></div></div>';
  CUR_LANG = save; return h;
}
/* ---------- ask tab ---------- */
const ASK_TILES = [['water', 'ask.water', 'water'], ['high_chair', 'ask.high_chair', 'chair'], ['kid_plate', 'x.kid_plate', 'kid'], ['cutlery', 'ask.cutlery', 'plate'], ['napkins', 'x.napkins', 'napkin'], ['refill', 'x.refill', 'onion'],
  ['rotis', 'x.rotis', 'bread'], ['help_choose', 'ask.help_choose', 'help'], ['problem', 'ask.something_wrong', 'alert'], ['pack', 'ask.pack', 'bag'], ['bill', 'ask.bill', 'bill'], ['call', 'ask.call', 'call']];
function reqCard(c, q) {
  const steps = [['asked', T('ask.asked', { time: fmtTime(q.askedAt) })], ['seen', T('ask.seen')], ['done', q.doneAt ? T('ask.done', { time: fmtTime(q.doneAt) }) : t('ask.done', { time: '' }).trim()]];
  const idx = q.status === 'done' ? 2 : q.status === 'seen' ? 1 : 0;
  const reminded = q.status !== 'done' && (c.nowMs - (q.seenAt || q.askedAt)) / MIN >= 6;
  return '<li class="req"><b>' + esc(reqLabel(q, CUR_LANG)) + '</b>' + (q.forPid ? ' · ' + esc(pName(c.s, q.forPid)) : '') + ' <span class="sm mut">· ' + esc(q.byName || '') + (q.note ? ' · “' + esc(q.note) + '”' : '') + '</span>' +
    '<ol class="steps">' + steps.map(([k, l], i) => '<li class="' + (i < idx ? 'done' : i === idx ? 'now' : 'next') + '">' + l + '</li>').join('') + '</ol>' +
    (reminded ? '<p class="sm">' + T('x.reminded') + '</p>' : '') + (q.nudges ? '<p class="sm mut">' + T('ask.remind') + ' × ' + q.nudges + '</p>' : '') +
    (q.status !== 'done' ? '<button class="btn sm line" data-a="g.remind" data-v="' + esc(q.id) + '">' + T('ask.remind') + '</button>' : '') + '</li>';
}
function gAsk(c) {
  const { s, u } = c; let h = '<h1 class="h2">' + T('x.ask_tiles') + ph('Next') + '</h1>';
  if (u.askDup) { const q = s.requests.find(x => x.id === u.askDup); if (q) h += '<div class="banner warn" role="alert"><div>' + T('ask.already_asked', { min: mins(c.nowMs - q.askedAt) }) + '<div class="row2"><button class="btn sm pri" data-a="g.remind" data-v="' + esc(q.id) + '">' + T('ask.remind') + '</button><button class="btn sm line" data-a="g.askDupClose">' + T('common.close') + '</button></div></div></div>'; }
  h += '<div class="tiles">' + ASK_TILES.map(([k, key, ic]) => '<button class="tile" data-a="g.ask" data-v="' + k + '">' + ICON[ic] + '<span>' + T(key) + '</span>' + (['water', 'refill', 'high_chair', 'kid_plate', 'cutlery', 'napkins'].includes(k) ? '<em>' + T('ask.free') + '</em>' : '') + '</button>').join('') + '</div>';
  const open = s.requests.filter(q => q.status !== 'done'), done = s.requests.filter(q => q.status === 'done');
  h += open.length || done.length ? '<ul class="reqs">' + open.concat(done.slice(-6).reverse()).map(q => reqCard(c, q)).join('') + '</ul>' : '<p class="empty">' + T('x.ask_empty') + '</p>';
  return h;
}
/* ---------- bill tab ---------- */
function gBill(c) {
  const { s, st, u, d } = c; const b = billOf(st, 'confirmed'); let h = '';
  if (!b.lines.length) return '<h1 class="h2">' + T('tab.bill') + '</h1><p class="empty">' + T('table.empty') + '</p>' + billPreviewNote(c);
  const paidFull = b.total > 0 && b.due <= 0;
  h += '<div class="bigtotal"><span>' + T('bill.total') + '</span><b>' + rs(b.total) + '</b>' + (b.paid ? '<span class="sm">' + T('x.paid_ledger') + ': ' + rs(b.paid) + ' · ' + T('bill.due') + ' ' + rs(Math.max(0, b.due)) + '</span>' : '') + '</div>';
  if (paidFull) h += paidBlock(c, b);
  else {
    const unserved = liveItems(s).filter(i => ['sent', 'held', 'cooking', 'ready'].includes(i.status)).length;
    const billReq = s.requests.find(q => q.kind === 'bill' && q.status !== 'done');
    if (u.billWarn) h += '<div class="banner warn" role="alert"><div>' + T('bill.unserved', { n: unserved }) + '<div class="row2"><button class="btn sm pri" data-a="g.askBillGo">' + T('x.yes') + '</button><button class="btn sm line" data-a="g.billWarnNo">' + T('x.no') + '</button></div></div></div>';
    h += billReq ? '<p class="banner ok">' + ICON.check + esc(reqLabel(billReq, CUR_LANG)) + ' · ' + (billReq.status === 'seen' ? T('ask.seen') : T('ask.asked', { time: fmtTime(billReq.askedAt) })) + '</p>' : '<button class="btn sec" data-a="g.askBill">' + T('x.ask_bill') + '</button>';
  }
  h += '<section class="bill" aria-label="' + T('tab.bill') + '"><p class="sm mut">' + T('x.bill_live') + ph('Next') + '</p>';
  for (const r of s.rounds.filter(r => r.status === 'confirmed')) {
    const ls = b.lines.filter(l => l.round === r.n && l.billable !== false && !l.remakeOf);
    if (!ls.length) continue;
    const open = u.expand['r' + r.n] !== false && !(d.size >= 2 && !u.expand['r' + r.n]);
    h += '<details class="bround"' + (open ? ' open' : '') + '><summary>' + T('table.round', { round: r.n }) + ' · ' + rs(ls.reduce((a, l) => a + unitPrice(l) * l.qty, 0)) + '</summary>' + ls.map(l => '<div class="brow">' + vegMark(byId[l.menuId].veg) + '<span>' + esc(dishName(l.menuId)) + (l.qty > 1 ? ' ×' + l.qty : '') + (l.portion === 'half' ? ' (½)' : '') + ' <span class="sm mut">· ' + esc(pName(s, l.forWhom)) + (byId[l.menuId].mrp ? ' · MRP' : '') + '</span></span><b>' + rs(unitPrice(l) * l.qty) + '</b></div>').join('') + '</details>';
  }
  h += '<div class="brow"><span>' + T('bill.food_drinks') + '</span><b>' + rs(b.items) + '</b></div>';
  if (b.offers) h += b.picks.map(p => '<div class="brow ok-t"><span>' + esc(MENU.combos.find(x => x.id === p.comboId).name) + ' · ' + T('bill.offer', { offer: '', amount: '' }).split(':')[0] + '</span><b>' + rs(-p.saving) + '</b></div>').join('') + comboBanner(c, b) + '<div class="brow"><span>' + T('x.offers_after') + '</span><b>' + rs(b.foodAfter) + '</b></div>';
  h += '<div class="brow"><span>' + T('bill.gst') + ' <span class="sm mut">CGST 2.5% ' + rs(Math.floor(b.gst / 2)) + ' + SGST 2.5% ' + rs(b.gst - Math.floor(b.gst / 2)) + '</span></span><b>' + rs(b.gst) + '</b></div>';
  if (b.mrp) h += '<div class="brow"><span>' + T('bill.mrp') + ' <span class="sm mut">(' + esc(b.lines.filter(l => byId[l.menuId].mrp).map(l => dishName(l.menuId)).join(', ')) + ')</span></span><b>' + rs(b.mrp) + '</b></div>';
  // service charge control
  h += '<div class="scbox"><div class="brow"><span><b>' + T('bill.service') + '</b>' + (s.sc ? ' · ' + (s.sc.pct ? s.sc.pct + '%' : '') + ' <span class="sm mut">' + T('x.sc_chosen', { name: s.sc.chosenBy, time: fmtTime(s.sc.at) }) + '</span>' : ' · ' + T('bill.service_none')) + '</span><b>' + rs(b.sc) + '</b></div>';
  if (b.sc) h += '<div class="brow"><span>' + T('bill.gst') + ' (service charge)</span><b>' + rs(b.scGst) + '</b></div>';
  if (!paidFull) h += '<div class="chips" role="group" aria-label="' + T('bill.service') + '">' + [[0, t('bill.service_none')], [5, '5%'], [10, '10%']].map(([v, l]) => '<button class="chip" data-a="g.sc" data-v="' + v + '" aria-pressed="' + ((s.sc ? s.sc.pct : 0) === v) + '"' + (s.lock ? ' disabled' : '') + '>' + esc(l) + '</button>').join('') + '</div>';
  h += '<p class="sm mut">' + T('bill.service_note') + ' ' + T('x.sc_help') + '</p>' + (s.scRemoved && !s.sc ? '<p class="sm">' + T('x.sc_removed') + ' · ' + esc(s.scRemoved.by) + '</p>' : '') + '</div>';
  if (b.roundOff) h += '<div class="brow"><span>' + T('x.round_off') + '</span><b>' + rs(b.roundOff) + '</b></div>';
  h += '<div class="brow tot"><span>' + T('bill.total') + '</span><b>' + rs(b.total) + '</b></div>';
  const succ = s.payments.filter(p => p.status === 'success');
  if (succ.length) h += '<h3 class="h4">' + T('x.paid_ledger') + '</h3>' + succ.map(p => '<div class="brow"><span>' + esc(p.payer) + ' · ' + esc(payMethodLabel(p)) + ' · ' + esc(p.channel === 'counter' ? t('pay.place_counter') : p.channel === 'table' ? t('pay.place_table') : t('pay.place_app')) + ' · ' + fmtTime(p.endedAt) + (p.covers && p.covers.label ? ' · ' + esc(p.covers.label) : '') + '</span><b>' + rs(-p.amount) + '</b></div>').join('') + '<div class="brow tot"><span>' + T('bill.due') + '</span><b>' + rs(Math.max(0, b.due)) + '</b></div>';
  const notBilled = Object.values(s.items).filter(i => i.status === 'returned');
  const free = s.requests.filter(q => ['water', 'refill'].includes(q.kind)).map(q => reqLabel(q, CUR_LANG));
  if (notBilled.length) h += '<p class="sm">' + T('x.not_billed') + ': ' + esc(notBilled.map(i => dishName(i.menuId) + ' (' + t('x.sent_by_mistake').split('·')[0].trim() + ')').join(', ')) + '</p>';
  if (Object.values(s.items).some(i => i.remakeOf)) h += '<p class="sm">' + T('x.remake_free', { dishes: Object.values(s.items).filter(i => i.remakeOf).map(i => dishName(i.menuId)).join(', ') }) + '</p>';
  if (free.length) h += '<p class="sm">' + T('x.free_line', { names: [...new Set(free)].join(', ') }) + '</p>';
  h += '<p class="sm mut">' + T('bill.no_app_fee') + '</p></section>';
  if (!paidFull) h += splitBlock(c, b) + payButtons(c, b);
  h += '<div class="card"><h3 class="h4">' + T('x.get_bill') + ph('Later') + '</h3><div class="row2"><button class="btn sm line" data-a="g.billView">' + T('x.view_screen') + '</button><button class="btn sm line" data-a="g.billDownload">' + T('x.download') + '</button><button class="btn sm line" data-a="g.whatsapp">' + T('x.send_whatsapp') + '</button></div><p class="sm mut">' + T('x.no_number_needed') + '</p>' +
    (s.receipts.filter(r => r.masked && r.intent !== 'join').length ? '<p class="sm">' + esc(s.receipts.map(r => 'WhatsApp: ' + r.masked).join(' · ')) + '</p>' : '') + '</div>';
  return h;
}
function billPreviewNote(c) { const pv = billOf(c.st, 'preview'); return pv.lines.length ? '<p class="sm mut">' + T('x.send_sub') + '</p>' : ''; }
function paidBlock(c, b) {
  const s = c.s; const succ = s.payments.filter(p => p.status === 'success');
  let h = '<div class="banner ok paid" role="status">' + ICON.check + '<div><b>' + T('x.paid_full') + '</b> · ' + esc(succ.map(p => rs(p.amount) + ' ' + payMethodLabel(p) + ' ' + (p.channel === 'counter' ? t('pay.place_counter') : p.channel === 'table' ? t('pay.place_table') : t('pay.place_app')) + ' (' + p.payer + ')').join(' · ')) + ' · ' + T('x.balance', { amount: 0 }) + '<br>' + T('x.paid_thanks') + '</div></div>';
  if (!c.d.feedbackDone) h += feedbackCard(c);
  return h;
}
function feedbackCard(c) {
  const f = c.u.fb || {};
  return '<section class="card fb"><h3 class="h4">' + T('x.feedback_easy') + ph('Next') + '</h3><div class="chips">' + [['1', '😕', 'Hard'], ['2', '🙂', 'OK'], ['3', '😀', 'Easy']].map(([v, e, l]) => '<button class="chip" data-a="g.fbEasy" data-v="' + v + '" aria-pressed="' + (f.easy === v) + '" aria-label="' + l + '"><span aria-hidden="true">' + e + '</span> ' + l + '</button>').join('') + '</div>' +
    '<h3 class="h4">' + T('x.feedback_waiter') + '</h3><div class="chips">' + [1, 2, 3, 4, 5].map(v => '<button class="chip star" data-a="g.fbStar" data-v="' + v + '" aria-pressed="' + ((f.stars || 0) >= v) + '" aria-label="' + v + ' stars">★</button>').join('') + '</div>' +
    '<label class="field"><span>' + T('sheet.note').replace(/\(.*\)/, '') + ' (optional)</span><input class="input" data-f="fbNote" value="' + esc(c.u.form.fbNote || '') + '"></label><div class="row2"><button class="btn sm pri" data-a="g.fbSend"' + (f.easy || f.stars ? '' : ' disabled') + '>' + T('common.done') + '</button><button class="btn sm line" data-a="g.fbSkip">' + T('x.skip') + '</button></div></section>';
}
function familyGroups(c) {
  const s = c.s; if (c.u.family) return c.u.family;
  const by = n => (findPerson(s, n) || {}).id; const g = [];
  const a = ['Priya', 'Rahul', 'Aarav', 'Myra'].map(by).filter(Boolean), bb = ['Nana', 'Nani'].map(by).filter(Boolean), cc = ['Murugan', 'Vasanthi', 'Karthik'].map(by).filter(Boolean);
  if (a.length) g.push({ name: "Priya & Rahul's", ids: a }); if (bb.length) g.push({ name: 'Nana & Nani', ids: bb }); if (cc.length) g.push({ name: "Murugan's", ids: cc });
  const rest = s.porder.filter(id => !g.some(x => x.ids.includes(id))); rest.forEach(id => g.push({ name: s.persons[id].name, ids: [id] }));
  return g;
}
function splitBlock(c, b) {
  const { s, u } = c; const ps = people(s); const mode = u.split || 'person';
  let h = '<section class="card"><h3 class="h4">' + T('bill.split') + ph('Next') + '</h3><div class="seg" role="group">' + [['person', 'table.by_person'], ['family', 'x.by_family'], ['item', 'x.by_item'], ['equal', 'x.equally']].map(([k, key]) => '<button data-a="g.split" data-v="' + k + '" aria-pressed="' + (mode === k) + '">' + T(key) + '</button>').join('') + '</div><p class="sm mut">' + T('x.estimate') + '</p>';
  const sp = splitByPerson(b.sess, whenOf(now()), ps.map(splitPerson));
  if (mode === 'person') h += ps.map(p => '<div class="brow"><span>' + esc(p.name) + '</span><b>' + rs(sp[p.id]) + '</b></div>').join('') + '<div class="brow tot"><span>Σ</span><b>' + rs(Object.values(sp).reduce((a, v) => a + v, 0)) + '</b></div>';
  if (mode === 'family') { const g = familyGroups(c); h += g.map(x => '<div class="brow"><span>' + esc(x.name) + ' <span class="sm mut">(' + esc(x.ids.map(id => pName(s, id)).join(', ')) + ')</span></span><b>' + rs(x.ids.reduce((a, id) => a + sp[id], 0)) + '</b></div>').join(''); }
  if (mode === 'item') h += '<p class="sm">' + T('x.pay_my_items') + ' → ' + T('pay.title') + '</p>';
  if (mode === 'equal') { const n = u.form.eqN ? +u.form.eqN : ps.length; h += '<label class="field"><span>N</span><input class="input" data-f="eqN" inputmode="numeric" value="' + esc(String(n)) + '"></label><div class="brow"><span>' + rs(b.total) + ' ÷ ' + n + '</span><b>' + rs(Math.round(b.total / Math.max(1, n) / 100) * 100) + '</b></div>'; }
  return h + '</section>';
}
function payButtons(c, b) {
  const s = c.s;
  return '<section class="card"><h3 class="h3">' + T('pay.title') + ' ' + rs(b.due) + ph('Later') + '</h3><button class="btn pri" data-a="g.pay" data-v="rest">' + T('x.pay_everything', { amount: INR.format(b.due / 100) }) + '</button>' +
    '<div class="row2"><button class="btn sm line" data-a="g.pay" data-v="items">' + T('x.pay_my_items') + '</button><button class="btn sm line" data-a="g.pay" data-v="family">' + T('x.pay_family') + '</button><button class="btn sm line" data-a="g.pay" data-v="amount">' + T('x.pay_amount') + '</button></div>' +
    '<p class="lbl">' + T('x.or_pay_waiter') + '</p><div class="row2"><button class="btn sm sec" data-a="g.payWaiter" data-v="card_machine">' + T('x.card_machine') + '</button><button class="btn sm sec" data-a="g.payWaiter" data-v="upi_qr">' + T('x.upi_qr_waiter') + '</button><button class="btn sm sec" data-a="g.payWaiter" data-v="cash">' + T('x.cash') + '</button></div>' +
    '<p class="sm">' + T('pay.at_counter') + ': ' + esc(CASHIER) + '</p><p class="sm mut">' + T('x.no_extra_fee') + '</p></section>';
}
/* ---------- sheets ---------- */
function gSheet(c) {
  const { u } = c; const sh = u.sheet; let inner = '';
  switch (sh.type) {
    case 'add': inner = sheetAdd(c); break;
    case 'aa': inner = sheetAa(c); break;
    case 'lang': inner = '<h2 class="h2">' + T('common.language') + '</h2>' + langRow(c) + '<p class="sm mut">' + T('common.mt_badge') + ': हिन्दी, ಕನ್ನಡ, தமிழ், తెలుగు</p>'; break;
    case 'people': inner = sheetPeople(c); break;
    case 'person': inner = sheetPerson(c); break;
    case 'adding': inner = sheetAdding(c); break;
    case 'problem': inner = sheetProblem(c); break;
    case 'pack': inner = sheetPack(c); break;
    case 'water': inner = sheetSub(c, 'water', [['warm', 'ask.water_warm'], ['room', null], ['jug', null]]); break;
    case 'refill': inner = sheetSub(c, 'refill', [['onion', null], ['chutney', null], ['jug', null], ['pickle', null]]); break;
    case 'change': inner = sheetChange(c); break;
    case 'pay': inner = sheetPay(c); break;
    case 'whatsapp': inner = sheetWhatsapp(c); break;
    case 'billview': inner = sheetBillView(c); break;
  }
  return '<div class="scrim" data-a="g.scrim"><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(sh.type) + '"><div class="grab" aria-hidden="true"></div><button class="ib sh-x" data-a="g.close" aria-label="' + T('common.close') + '">' + ICON.close + '</button>' + inner + '</div></div>';
}
function sheetAa(c) {
  const d = c.d;
  return '<h2 class="h2">' + T('a11y.text_size') + ph('MVP') + '</h2><div class="chips sizes">' + [[1, 'a11y.size_normal'], [1.5, 'a11y.size_large'], [2, 'a11y.size_xl']].map(([v, k]) => '<button class="chip" data-a="g.size" data-v="' + v + '" aria-pressed="' + (d.size === v) + '"><span style="font-size:' + v + 'em">' + T(k) + '</span></button>').join('') + '</div>' +
    '<p class="preview">' + esc(dishName('masala_chaas')) + ' · ₹90</p>' +
    '<label class="tick big"><input type="checkbox" data-a="g.contrast"' + (d.contrast ? ' checked' : '') + '> ' + T('a11y.high_contrast') + '</label>' +
    '<label class="tick big"><input type="checkbox" data-a="g.easy"' + (d.easy ? ' checked' : '') + '> ' + T('a11y.easy_view') + ' <span class="sm mut">' + T('a11y.easy_view_desc') + '</span></label>';
}
function sheetPeople(c) {
  const s = c.s; const ps = people(s); const f = c.u.form;
  let h = '<h2 class="h2">' + T('people.title') + ' (' + ps.length + ')</h2><ul class="plist">';
  for (const p of ps) {
    const tk = personPhone(c.st, p.id); const owner = tk && s.persons[tk.owner];
    const tag = p.hasDevice ? (owner && owner.id !== p.id ? t('x.on_phone_of', { name: owner.name }) : t('x.has_phone')) : t('people.no_phone_tag') + ' · ' + t('common.added_by', { name: p.addedBy || '' });
    h += '<li class="prow2"><span class="av">' + esc(p.name[0]) + '</span><div><b>' + esc(p.name) + '</b><span class="meta">' + esc(tag) + '</span>' + needsChips(p) + '</div><button class="btn sm line" data-a="g.person" data-v="' + esc(p.id) + '">' + T('x.edit') + '</button></li>';
  }
  h += '</ul><h3 class="h4">' + T('people.add_no_phone') + '</h3><label class="field"><span>' + T('x.name') + '</span><input class="input" data-f="pname" value="' + esc(f.pname || '') + '" placeholder="Nani"></label>' + needsEditor(c, f.pneeds || {}, 'pneeds') +
    '<button class="btn pri" data-a="g.addPerson"' + ((f.pname || '').trim() ? '' : ' disabled') + '>' + T('people.add_no_phone') + '</button><p class="sm mut">' + T('needs.privacy') + '</p>';
  return h;
}
function needsEditor(c, n, key) {
  const chips = [['vegetarian', 'needs.vegetarian'], ['jain', 'needs.jain'], ['noOnionGarlic', 'needs.no_onion_garlic'], ['diabetic', 'needs.diabetic'], ['kid', 'needs.kid'], ['noSpice', 'sheet.spice_none'], ['serveFirst', 'needs.serve_first']];
  let h = '<div class="chips">' + chips.map(([k, l]) => '<button class="chip" data-a="g.need" data-k="' + key + '" data-v="' + k + '" aria-pressed="' + !!n[k] + '">' + T(l) + '</button>').join('') + '</div>';
  if (n.kid) h += '<div class="chips">' + [['under6', 'Under 6'], ['6to12', '6 to 12']].map(([v, l]) => '<button class="chip" data-a="g.needAge" data-k="' + key + '" data-v="' + v + '" aria-pressed="' + (n.ageBand === v) + '">' + l + '</button>').join('') + '</div>';
  h += '<p class="lbl">' + T('needs.allergy') + '</p><div class="chips">' + ['cashew', 'peanut', 'dairy', 'nuts', 'gluten', 'egg', 'fish'].map(a => '<button class="chip" data-a="g.needAl" data-k="' + key + '" data-v="' + a + '" aria-pressed="' + (n.allergies || []).includes(a) + '">' + esc(allergenLabel(a)) + '</button>').join('') + '</div>';
  if ((n.allergies || []).length) h += '<p class="note-al" role="note">' + T('warn.allergy_confirm') + ' ' + T('warn.allergy_tell_staff', { allergen: n.allergies.map(allergenLabel).join(', ') }) + '</p>';
  return h;
}
function sheetPerson(c) {
  const s = c.s; const p = s.persons[c.u.sheet.pid]; if (!p) return '';
  const n = c.u.form.editNeeds || p.needs;
  return '<h2 class="h2">' + T('needs.title', { name: p.name }) + '</h2>' + needsEditor(c, n, 'editNeeds') + '<button class="btn pri" data-a="g.saveNeeds">' + T('x.save') + '</button>' +
    (!p.hasDevice ? '<button class="btn sec" data-a="g.waiterFor" data-v="' + esc(p.id) + '">' + T('x.waiter_order_for', { name: p.name }) + '</button>' : '') +
    '<button class="btn line" data-a="g.showTo" data-v="' + esc(p.id) + '">' + T('a11y.show_to', { name: p.name }) + '</button><p class="sm mut">' + T('needs.privacy') + '</p>';
}
function sheetAdding(c) {
  const { s, tk, st, u } = c; const mine = tk.personIds.map(id => s.persons[id]).filter(Boolean);
  const nophone = people(s).filter(p => !p.hasDevice && !tk.personIds.includes(p.id));
  if (c.kid && !u.kidUnlock) return '<h2 class="h2">' + T('adding.as') + '</h2><p>' + T('kid.exit') + '</p><label class="field"><span>' + T('kid.exit_alt') + '</span><input class="input" data-f="kidExit" inputmode="numeric" value="' + esc(u.form.kidExit || '') + '"></label><button class="btn pri" data-a="g.kidExit">' + T('adding.switch') + '</button>';
  if (u.sheet.reclaim) return reclaimInline(c);
  return '<h2 class="h2">' + T('adding.as') + '</h2><p class="lbl">' + T('x.on_this_phone') + '</p><div class="chips">' + mine.map(p => '<button class="chip face" data-a="g.setAdding" data-v="' + esc(p.id) + '" aria-pressed="' + (tk.active === p.id) + '"><span class="av sm">' + esc(p.name[0]) + '</span>' + esc(p.name) + (isKid(p) ? ' ★' : '') + '</button>').join('') + '</div>' +
    (nophone.length ? '<p class="lbl">' + T('x.no_phone_people') + '</p><div class="chips">' + nophone.map(p => '<button class="chip face" data-a="g.setAdding" data-v="' + esc(p.id) + '"><span class="av sm">' + esc(p.name[0]) + '</span>' + esc(p.name) + '</button>').join('') + '</div>' : '') +
    '<button class="btn line" data-a="g.someoneElse">' + T('adding.someone_else') + '</button><button class="btn line" data-a="g.sheet" data-v="people">' + T('people.add_no_phone') + '</button>';
}
function reclaimInline(c) {
  const { s, st, tk, u } = c; const nowMs = c.nowMs;
  const cands = people(s).filter(p => p.hasDevice && !tk.personIds.includes(p.id));
  let h = '<h2 class="h2">' + T('reclaim.title') + '</h2>';
  if (u.guard) { const p = s.persons[u.guard]; h += '<div class="banner warn" role="alert"><div>' + T('reclaim.needs_ok', { name: p.name }) + '<div class="row2"><button class="btn sm pri" data-a="g.askApprove" data-v="' + esc(p.id) + '">' + T('x.ask_approve', { name: p.name }) + '</button><button class="btn sm line" data-a="g.guardCancel">' + T('common.cancel') + '</button></div></div></div>'; }
  h += '<ul class="plist">' + cands.map(p => { const ph_ = personPhone(st, p.id); const pr = ph_ ? tokenPresence(st, ph_.token, nowMs) : { active: false, lastSeen: p.joinedAt };
    return '<li><button class="prow" data-a="g.claim" data-v="' + esc(p.id) + '"><span class="av">' + esc(p.name[0]) + '</span><span><b>' + esc(p.name) + '</b><span class="meta">' + esc(pr.active ? t('reclaim.on_other_phone') : t('reclaim.last_seen', { min: Math.max(1, mins(nowMs - pr.lastSeen)) })) + '</span></span></button></li>'; }).join('') + '</ul>';
  h += '<p class="sm mut">' + T('x.no_phone_people') + ': ' + esc(people(s).filter(p => !p.hasDevice).map(p => p.name).join(', ')) + '</p><button class="btn line" data-a="g.sheet" data-v="people">' + T('reclaim.new') + '</button>';
  return h;
}
function sheetProblem(c) {
  const { s, u } = c; const sh = u.sheet;
  if (!sh.itemId) {
    const cands = liveItems(s).filter(i => ['served', 'cooking', 'ready'].includes(i.status) && !i.remakeOf && !i.problem);
    return '<h2 class="h2">' + T('ask.something_wrong') + '</h2><p class="lbl">' + T('x.pick_dish') + '</p><div class="chips col">' + cands.map(i => '<button class="chip" data-a="g.pbItem" data-v="' + esc(i.id) + '">' + vegMark(byId[i.menuId].veg) + esc(dishName(i.menuId)) + ' · ' + esc(pName(s, i.forWhom)) + '</button>').join('') + '</div>';
  }
  const it = s.items[sh.itemId]; const m = byId[it.menuId];
  let h = '<h2 class="h2">' + T('ask.something_wrong') + '</h2><p>' + vegMark(m.veg) + '<b>' + esc(dishName(m.id)) + '</b> · ' + esc(pName(s, it.forWhom)) + '</p>';
  h += '<div class="chips">' + [['wrong', 'x.wrong_dish'], ['cold', 'x.cold'], ['spicy', 'x.too_spicy'], ['missing', 'x.missing'], ['other', 'x.other']].map(([k, key]) => '<button class="chip" data-a="g.pbReason" data-v="' + k + '" aria-pressed="' + (sh.reason === k) + '">' + T(key) + '</button>').join('') + '</div>';
  if (sh.reason === 'wrong') {
    const sug = MENU.items.filter(x => x.cat === m.cat && x.id !== m.id).sort((a, b) => (a.veg !== m.veg ? -1 : 0) - (b.veg !== m.veg ? -1 : 0));
    h += '<p class="lbl">' + T('x.what_came') + '</p><div class="chips">' + sug.map(x => '<button class="chip" data-a="g.pbCame" data-v="' + x.id + '" aria-pressed="' + (sh.came === x.id) + '">' + vegMark(x.veg) + esc(dishName(x.id)) + '</button>').join('') + '</div>';
  }
  return h + '<button class="btn pri" data-a="g.pbSend"' + (sh.reason && (sh.reason !== 'wrong' || sh.came) ? '' : ' disabled') + '>' + T('table.send') + '</button>';
}
function sheetPack(c) {
  const s = c.s; const cands = [...new Set(liveItems(s).filter(i => i.status === 'served').map(i => i.menuId))];
  return '<h2 class="h2">' + T('ask.pack') + '</h2><div class="chips col">' + cands.map(id => '<button class="chip" data-a="g.packIt" data-v="' + id + '">' + esc(dishName(id)) + '</button>').join('') + '</div>' + (cands.length ? '' : '<p class="mut">—</p>');
}
function sheetSub(c, kind, subs) {
  const labels = { warm: t('ask.water_warm'), room: t('x.sub_room'), jug: t('x.sub_jug'), onion: t('x.sub_onion'), chutney: t('x.sub_chutney'), pickle: t('x.sub_pickle') };
  const ps = people(c.s);
  return '<h2 class="h2">' + T(kind === 'water' ? 'ask.water' : 'x.refill') + '</h2><p class="lbl">For</p><div class="chips">' + ps.map(p => '<button class="chip" data-a="g.subFor" data-v="' + esc(p.id) + '" aria-pressed="' + (c.u.sheet.forPid === p.id) + '">' + esc(p.name) + '</button>').join('') + '</div><div class="chips col">' +
    subs.map(([k]) => '<button class="chip" data-a="g.subGo" data-k="' + kind + '" data-v="' + k + '">' + esc(labels[k]) + ' · ' + T('ask.free') + '</button>').join('') + '</div>' +
    (kind === 'water' ? '<button class="chip" data-a="g.openAdd" data-v="water_1l">' + esc(dishName('water_1l')) + ' · MRP ₹20</button>' : '');
}
function sheetChange(c) {
  const s = c.s; const n = c.u.sheet.n; const items = liveItems(s).filter(i => i.round === n && !['served', 'cancelled'].includes(i.status));
  return '<h2 class="h2">' + T('table.change_request') + '</h2><p class="sm">' + T('x.read_only') + '</p><div class="chips col">' + items.map(i => '<button class="chip" data-a="g.chItem" data-v="' + esc(i.id) + '" aria-pressed="' + (c.u.sheet.itemId === i.id) + '">' + esc(dishName(i.menuId)) + ' · ' + esc(pName(s, i.forWhom)) + '</button>').join('') + '</div>' +
    (c.u.sheet.itemId ? '<div class="chips">' + [['spice_up', t('sheet.spice_hot')], ['spice_down', t('sheet.spice_mild')], ['remove', t('x.remove')], ['other', t('x.other')]].map(([k, l]) => '<button class="chip" data-a="g.chWhat" data-v="' + k + '" aria-pressed="' + (c.u.sheet.what === k) + '">' + esc(l) + '</button>').join('') + '</div>' : '') +
    '<button class="btn pri" data-a="g.chSend"' + (c.u.sheet.itemId && c.u.sheet.what ? '' : ' disabled') + '>' + T('table.send') + '</button>';
}
function sheetWhatsapp(c) {
  const f = c.u.form; const ok = /\d{10}/.test((f.wa || '').replace(/\D/g, '')) && f.waConsent;
  if (c.u.sheet.sent) return '<h2 class="h2">' + T('x.send_whatsapp') + '</h2><p class="banner ok">' + ICON.check + 'Sent (demo) to ' + esc(c.u.sheet.sent) + '</p>';
  return '<h2 class="h2">' + T('bill.whatsapp') + ph('Later') + '</h2><label class="field"><span>' + T('x.number_label') + '</span><input class="input" data-f="wa" type="tel" inputmode="numeric" autocomplete="tel-national" value="' + esc(f.wa || '') + '"></label>' +
    '<label class="tick"><input type="checkbox" data-f="waConsent"' + (f.waConsent ? ' checked' : '') + '> ' + T('bill.whatsapp_consent') + ' *</label><label class="tick"><input type="checkbox" data-f="waOffers"' + (f.waOffers ? ' checked' : '') + '> ' + T('x.offers_optin') + '</label>' +
    '<p class="sm mut">' + T('x.no_number_needed') + '</p><button class="btn pri" data-a="g.waSend"' + (ok ? '' : ' disabled') + '>' + T('x.send_whatsapp') + '</button>';
}
function sheetBillView(c) {
  const b = billOf(c.st, 'confirmed'); const s = c.s;
  return '<div class="receipt"><h2 class="h3">' + esc(REST.legalName || REST.name) + '</h2><p class="sm">' + esc(REST.area || '') + ' · GSTIN ' + esc(REST.gstin || '') + ' · FSSAI ' + esc(REST.fssai || '') + '<br>Tax invoice · Table 12 · ' + fmtTime(now()) + ' · SAC ' + esc(REST.sac || '') + ' · Place of supply ' + esc(REST.placeOfSupply || '') + '</p>' +
    b.lines.filter(l => l.billable !== false).map(l => '<div class="brow"><span>' + esc(byId[l.menuId].name) + ' ×' + l.qty + '</span><b>' + rs(unitPrice(l) * l.qty) + '</b></div>').join('') +
    '<div class="brow"><span>Offers</span><b>' + rs(-b.offers) + '</b></div><div class="brow"><span>CGST 2.5%</span><b>' + rs(Math.floor(b.gst / 2)) + '</b></div><div class="brow"><span>SGST 2.5%</span><b>' + rs(b.gst - Math.floor(b.gst / 2)) + '</b></div><div class="brow"><span>MRP items (tax incl.)</span><b>' + rs(b.mrp) + '</b></div>' +
    (b.sc ? '<div class="brow"><span>Service charge (guest\'s choice)</span><b>' + rs(b.sc + b.scGst) + '</b></div>' : '') + (b.roundOff ? '<div class="brow"><span>Round off</span><b>' + rs(b.roundOff) + '</b></div>' : '') +
    '<div class="brow tot"><span>Total</span><b>' + rs(b.total) + '</b></div>' + s.payments.filter(p => p.status === 'success').map(p => '<div class="brow"><span>Paid · ' + esc(p.payer) + ' · ' + esc(payMethodLabel(p)) + '</span><b>' + rs(p.amount) + '</b></div>').join('') + '<p class="sm mut">No phone number is printed on this bill.</p></div>';
}
/* ---------- pay sheet ---------- */
function payBlockedCopy(c, lock) {
  const s = c.s; const p = s.payments.find(x => x.id === lock.id);
  if (p && p.status === 'pending') return T('x.blocked_pending', { name: p.payer });
  if (lock.channel === 'counter') return T('x.blocked_counter', { name: lock.holder });
  if (lock.channel === 'table') return T('x.blocked_table');
  return T('x.blocked_app', { name: lock.holder });
}
function sheetPay(c) {
  const { s, st, u } = c; const sh = u.sheet; const b = billOf(st, 'confirmed');
  const merchant = '<div class="merchant"><b>' + T('pay.merchant', { restaurant: REST.name, area: 'Indiranagar', table: TABLE }) + ' ✓</b><p class="sm">UPI name: ' + esc(REST.upiPayeeName) + ' · ' + esc(REST.upiVpa) + '</p></div><p class="tag demo">' + T('pay.demo') + '</p>';
  const myPay = sh.payId && s.payments.find(p => p.id === sh.payId);
  if (myPay) {
    if (myPay.status === 'success') return '<h2 class="h2">' + ICON.check + T('x.paid_line', { amount: INR.format(myPay.amount / 100), method: payMethodLabel(myPay), name: myPay.payer, time: fmtTime(myPay.endedAt) }) + '</h2><p>' + (b.due > 0 ? T('x.remaining', { amount: INR.format(b.due / 100) }) : T('x.paid_full')) + '</p><button class="btn pri" data-a="g.close">' + T('common.done') + '</button>';
    if (myPay.status === 'failed' || myPay.status === 'declined') return '<h2 class="h2" role="alert">' + T('x.no_money_left') + '</h2>' + merchant + '<button class="btn pri" data-a="g.payRetry">' + T('common.retry') + '</button><button class="btn line" data-a="g.payWaiterOpen">' + T('x.pay_waiter_instead') + '</button>';
    if (myPay.status === 'not_received') return '<h2 class="h2">Your payment did not reach Swaad. If your bank took money, it will return it to you; Swaad has not received it.</h2><button class="btn pri" data-a="g.payRetry">Pay again</button><button class="btn line" data-a="g.payWaiterOpen">' + T('x.pay_waiter_instead') + '</button>';
    if (myPay.status === 'cancelled') return '<h2 class="h2">The payment was cancelled. No money left your account.</h2><button class="btn pri" data-a="g.payRetry">' + T('common.retry') + '</button>';
    if (myPay.status === 'pending') {
      const waited = (c.nowMs - myPay.pendingAt) / 1000;
      return waited < 60 ? '<h2 class="h2" role="status" aria-live="assertive"><span class="spin" aria-hidden="true"></span>' + T('x.pay_waiting_bank') + '</h2>' + merchant : '<h2 class="h2" role="alert" aria-live="assertive">' + T('x.pending_long') + '</h2>' + merchant;
    }
    return '<h2 class="h2" role="status"><span class="spin" aria-hidden="true"></span>' + T('x.pay_opening', { amount: INR.format(myPay.amount / 100) }) + '</h2>' + merchant;
  }
  if (s.lock) return '<h2 class="h2">' + T('pay.title') + '</h2><div class="banner warn" role="alert">' + ICON.lock + '<div>' + payBlockedCopy(c, s.lock) + '</div></div><div class="row2"><button class="btn sm pri" data-a="g.close">' + T('x.ok') + '</button><button class="btn sm line" data-a="g.callWaiter">' + T('ask.call') + '</button></div>';
  if (b.due <= 0) return '<h2 class="h2">' + T('x.paid_full') + '</h2>';
  if (sh.step === 'waiter') {
    const m = sh.method;
    return '<h2 class="h2">' + T('x.or_pay_waiter') + '</h2><p>' + (m === 'card_machine' ? T('x.card_coming') : m === 'upi_qr' ? T('x.qr_coming', { amount: INR.format(b.due / 100) }) : T('x.cash_coming')) + '</p><button class="btn pri" data-a="g.payWaiterGo" data-v="' + m + '">' + T('ask.call') + '</button>';
  }
  if (sh.step === 'items') {
    const lines = b.lines.filter(l => l.billable !== false);
    const paidLines = new Set(s.payments.filter(p => p.status === 'success' && p.covers && p.covers.itemIds).flatMap(p => p.covers.itemIds));
    const sel = Object.keys(u.payItems).filter(k => u.payItems[k]);
    const amt = sel.length ? byItemAmount(b.sess, whenOf(now()), sel) : 0;
    return '<h2 class="h2">' + T('x.pay_my_items') + '</h2><div class="chips col">' + lines.map(l => '<button class="chip" data-a="g.payItem" data-v="' + esc(l.id) + '" aria-pressed="' + !!u.payItems[l.id] + '"' + (paidLines.has(l.id) ? ' disabled' : '') + '>' + esc(dishName(l.menuId)) + (l.qty > 1 ? ' ×' + l.qty : '') + ' · ' + esc(pName(s, l.forWhom)) + (paidLines.has(l.id) ? ' · paid' : '') + '</button>').join('') + '</div>' +
      (sel.length ? '<p class="price">' + (() => { const off = allocate(bestPrice(b.sess.items, whenOf(now()))); const v = lines.filter(l => sel.includes(l.id)).reduce((a, l) => a + unitPrice(l) * l.qty - (off.get(l.id) || 0), 0); return rs(v) + ' + GST ' + rs(pct(v, 0.05)) + ' = ' + rs(amt); })() + '</p><p class="sm mut">Service charge stays with the rest of the bill.</p>' : '') +
      '<button class="btn pri" data-a="g.payGo" data-v="items"' + (amt ? '' : ' disabled') + '>' + T('pay.title') + ' ' + rs(amt) + '</button>';
  }
  if (sh.step === 'family') {
    const g = familyGroups(c); const ps = people(s); const sp = personShares({ items: b.sess.items, serviceCharge: null, payments: [] }, whenOf(now()), ps.map(splitPerson)).share;
    return '<h2 class="h2">' + T('x.pay_family') + '</h2><div class="chips col">' + g.map((x, i) => { const a = Math.round(x.ids.reduce((acc, id) => acc + sp[id], 0) / 100) * 100; return '<button class="chip" data-a="g.payGo" data-v="family" data-i="' + i + '">' + esc(x.name) + ' · ' + rs(Math.min(a, b.due)) + '</button>'; }).join('') + '</div>';
  }
  if (sh.step === 'amount') return '<h2 class="h2">' + T('x.pay_amount') + '</h2><label class="field"><span>₹ (max ' + rs(b.due) + ')</span><input class="input" data-f="payAmt" inputmode="numeric" value="' + esc(u.form.payAmt || '') + '"></label><button class="btn pri" data-a="g.payGo" data-v="amount">' + T('pay.title') + '</button>';
  // screen
  return '<h2 class="h2">' + T('pay.title') + ' ' + rs(sh.amount) + '</h2>' + merchant + '<p>' + esc(sh.label || '') + '</p><p class="sm">' + T('x.check_upi_name') + '</p>' +
    '<button class="btn pri" data-a="g.payNow" data-v="upi">' + T('pay.upi') + '</button><button class="btn sec" data-a="g.payNow" data-v="card">' + T('pay.card') + '</button><p class="sm mut">' + T('x.no_extra_fee') + '</p>';
}
/* ---------- read aloud: claude tts → speechSynthesis → hidden ---------- */
let TTS_ON = null;
function ttsAvailable() { try { return !!((window.claude && typeof window.claude.use === 'function') || ('speechSynthesis' in window)); } catch (e) { return false; } }
function ttsButton(c, what) {
  if (!ttsAvailable()) return '';
  const on = TTS_ON === c.devId + what;
  return '<button class="btn sm line tts" data-a="g.tts" data-v="' + esc(what) + '">' + ICON.speaker + (on ? T('a11y.stop_reading') : T('a11y.read_aloud')) + '</button>' + (c.u.ttsMsg ? '<p class="sm" role="status">' + esc(c.u.ttsMsg) + (c.u.ttsAskEn ? ' <button class="btn sm line" data-a="g.ttsEn" data-v="' + esc(what) + '">' + T('x.yes') + '</button>' : '') + '</p>' : '');
}
function ttsText(c, what, lang) {
  const save = CUR_LANG; CUR_LANG = lang; let out = '';
  if (what.startsWith('dish:')) { const m = byId[what.slice(5)]; out = dishName(m.id) + '. ' + t(m.veg ? 'mark.veg' : 'mark.nonveg') + '. ' + (m.half ? t('sheet.half', { price: m.half }) + '. ' + t('sheet.full', { price: m.price }) : t('a11y.price', { price: m.price })) + '. ' + (m.jain === 'yes' ? t('mark.jain_yes') : m.jain === 'can' ? t('mark.jain_can') : '') + '. ' + (m.allergens.length ? t('mark.contains', { allergens: m.allergens.map(allergenLabel).join(', ') }) : ''); }
  else { const p = c.s.persons[what.slice(7)]; out = t('tts.order_for', { name: p.name }) + ' ' + liveItems(c.s).filter(i => i.forWhom === p.id).map(i => dishName(i.menuId) + ((i.mods.jain || byId[i.menuId].jain === 'yes') && p.needs.jain ? ', ' + t('mark.jain_yes') : '')).join('. '); }
  CUR_LANG = save; return out;
}
function ttsStop() { try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { } TTS_ON = null; }
async function ttsSpeak(devId, what, forceLang) {
  const c = gctx(devId); const u = c.u;
  if (TTS_ON === devId + what) { ttsStop(); scheduleRender(); return; }
  ttsStop(); u.ttsMsg = null; u.ttsAskEn = false;
  const lang = forceLang || c.d.lang; const text = ttsText(c, what, lang);
  try {
    if (window.claude && typeof window.claude.use === 'function') {
      const tts = await window.claude.use('tts');
      if (tts && typeof tts.speak === 'function') { TTS_ON = devId + what; scheduleRender(); await tts.speak({ text, lang: lang + '-IN' }); TTS_ON = null; scheduleRender(); return; }
    }
  } catch (e) { /* fall through to the device voice */ }
  try {
    if (!('speechSynthesis' in window)) throw new Error('none');
    const voices = window.speechSynthesis.getVoices() || [];
    let v = voices.find(x => (x.lang || '').toLowerCase().startsWith(lang));
    if (!v && !forceLang) {
      if (voices.some(x => (x.lang || '').toLowerCase().startsWith('en'))) { u.ttsMsg = t('a11y.tts_no_voice'); u.ttsAskEn = true; }
      else u.ttsMsg = t('a11y.tts_unavailable');
      scheduleRender(); return;
    }
    const ut = new SpeechSynthesisUtterance(text); ut.rate = 0.9; if (v) ut.voice = v; ut.lang = (v && v.lang) || (lang + '-IN');
    ut.onend = () => { TTS_ON = null; scheduleRender(); }; ut.onerror = () => { TTS_ON = null; scheduleRender(); };
    TTS_ON = devId + what; window.speechSynthesis.speak(ut); scheduleRender();
  } catch (e) { u.ttsMsg = t('a11y.tts_unavailable'); scheduleRender(); }
}

/* ---- src/05a_art.js ---- */
/* ===== 05a icons and dish art (inline SVG, no remote images) ===== */
const I = (p, extra) => '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (extra || '') + '>' + p + '</svg>';
const ICON = {
  menu: I('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  table: I('<circle cx="12" cy="12" r="5"/><circle cx="12" cy="3.5" r="1.5"/><circle cx="12" cy="20.5" r="1.5"/><circle cx="3.5" cy="12" r="1.5"/><circle cx="20.5" cy="12" r="1.5"/>'),
  ask: I('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/>'),
  bill: I('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
  globe: I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  people: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>'),
  back: I('<path d="M15 18l-6-6 6-6"/>'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
  clock: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  check: I('<path d="M5 12l5 5 9-10"/>'),
  speaker: I('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>'),
  water: I('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'),
  chair: I('<path d="M7 3v18M17 3v18M7 10h10M7 14h10M5 21h4M15 21h4"/>'),
  plate: I('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>'),
  bread: I('<ellipse cx="12" cy="12" rx="9" ry="6"/><path d="M8 11h.01M12 13h.01M15 10h.01"/>'),
  help: I('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17h.01"/>'),
  alert: I('<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/>'),
  bag: I('<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
  napkin: I('<path d="M4 4h16v16H4z"/><path d="M4 4l16 16"/>'),
  onion: I('<path d="M12 4c4 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2-6 6-10z"/><path d="M12 4v16"/>'),
  call: I('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  kid: I('<circle cx="12" cy="7" r="3"/><path d="M8 21v-5a4 4 0 0 1 8 0v5M6 13l2-2M18 13l-2-2"/>'),
  aa: '<span aria-hidden="true" class="aa-glyph">Aa</span>',
  warn: I('<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17h.01"/>'),
  wifi: I('<path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.4-1.7M12 20h.01"/>'),
  qr: I('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
  lock: I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  star: I('<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>'),
};
// FSSAI-style marks: veg = green square + dot; non-veg = brown/red square + triangle. Always paired with a text label.
function vegMark(veg) {
  return veg ? '<svg class="fm" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="#18712F" stroke-width="1.8"/><circle cx="8" cy="8" r="3.6" fill="#18712F"/></svg>'
    : '<svg class="fm" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="#9B2C1F" stroke-width="1.8"/><path d="M8 4.2l4 7H4z" fill="#9B2C1F"/></svg>';
}
const ART_COL = {
  sweet_lassi: '#F6EED8', masala_chaas: '#E6E2C2', mango_juice: '#F2A93B', masala_chai: '#A26B3E', fresh_lime_soda: '#D5E89C', virgin_mojito: '#B9E0BC', kids_rose_milk: '#F4B3C2',
  coke_300: '#3B1F1A', thums_up_300: '#2B2B3A', water_1l: '#BFDDF0', paneer_tikka: '#E9894A', hara_bhara_kebab: '#6E9B3F', chicken_65: '#C8452D', chicken_lollipop: '#B8582E', fish_fry: '#C98A3A', french_fries: '#F1C24B',
  kids_plain_dosa: '#E9B970', kids_curd_rice: '#F4F1E6', jain_dal_tadka: '#E7B53C', dal_tadka: '#E2A932', paneer_butter_masala: '#E1782F', veg_kolhapuri: '#B5532A', butter_chicken: '#D9622B', chicken_chettinad: '#7A3E1D', mutton_chukka: '#5A2E1A',
  chicken_dum_biryani: '#E3B45A', veg_biryani: '#E8C46E', jeera_rice: '#F1E6C6', phulka: '#E9C78F', tandoori_roti: '#D6A867', butter_naan: '#EED29A', cheese_naan: '#F0D79E', chocolate_sundae: '#5B3420', kids_ice_cream_cup: '#FFF6E0', kulfi_no_sugar: '#F0E0B0', gulab_jamun: '#7B3A1C',
};
const PHOTOS = {};
(function loadPhotos() { // optional: img/photos.json lists the dish photos you added, e.g. {"paneer_tikka":"paneer_tikka.jpg"}
  try { if (!/^https?:$/.test(location.protocol)) return;
    fetch('img/photos.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(m => { for (const [id, f] of Object.entries(m || {})) PHOTOS[id] = 'img/' + f; try { scheduleRender(); } catch (e) { } }).catch(() => { });
  } catch (e) { } })();
function dishArt(m, cls) {
  if (PHOTOS[m.id]) return '<img class="' + (cls || 'art') + ' photo" src="' + PHOTOS[m.id] + '" alt="" loading="lazy">';
  const c = ART_COL[m.id] || '#E2A932'; let g = '';
  const bg = '<rect width="64" height="64" rx="12" fill="#F7F2EC"/>';
  switch (m.art) {
    case 'glass': g = '<path d="M22 12h20l-3 40H25z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><path d="M23.6 24h16.8l-2.3 27H25.9z" fill="' + c + '"/>' + (m.id === 'virgin_mojito' || m.id === 'fresh_lime_soda' ? '<circle cx="36" cy="16" r="5" fill="#9CCB4E"/>' : ''); break;
    case 'bottle': g = '<path d="M28 8h8v8l4 6v32a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3V22l4-6z" fill="' + c + '" stroke="#5E554D" stroke-width="1.2"/><rect x="24" y="32" width="16" height="10" fill="' + (m.id === 'water_1l' ? '#2F6FA0' : '#C8352A') + '"/>'; break;
    case 'plate': {
      g = '<ellipse cx="32" cy="36" rx="25" ry="17" fill="#fff" stroke="#B9AEA2" stroke-width="1.5"/>';
      if (m.id === 'french_fries') g += [0, 1, 2, 3, 4, 5].map(i => '<rect x="' + (20 + i * 4) + '" y="' + (24 + (i % 2) * 4) + '" width="3.2" height="18" rx="1" fill="' + c + '" transform="rotate(' + (i * 6 - 15) + ' 32 36)"/>').join('');
      else if (m.id === 'hara_bhara_kebab') g += [[24, 34], [34, 31], [40, 39], [28, 41]].map(p => '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="6" ry="4.5" fill="' + c + '"/>').join('');
      else if (m.id === 'fish_fry') g += '<path d="M16 36c8-9 22-9 28 0-6 9-20 9-28 0z" fill="' + c + '"/><path d="M44 36l7-5v10z" fill="' + c + '"/>';
      else g += [[24, 33], [33, 30], [41, 35], [29, 41], [38, 42]].map(p => '<rect x="' + (p[0] - 4) + '" y="' + (p[1] - 4) + '" width="8" height="8" rx="2" fill="' + c + '"/>').join('') + '<circle cx="47" cy="30" r="3" fill="#6E9B3F"/>';
      break;
    }
    case 'kid': g = '<ellipse cx="32" cy="38" rx="22" ry="14" fill="#fff" stroke="#B9AEA2" stroke-width="1.5"/>' + (m.id === 'kids_curd_rice' ? '<ellipse cx="32" cy="35" rx="12" ry="8" fill="' + c + '" stroke="#D8CFBE"/>' : m.id === 'kids_rose_milk' ? '<path d="M26 16h12l-2 26h-8z" fill="' + c + '"/>' : '<path d="M14 40l34-12 2 6z" fill="' + c + '"/><circle cx="46" cy="42" r="4" fill="#F4F1E6" stroke="#D8CFBE"/>') + '<path d="M50 14l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#F4A300"/>'; break;
    case 'bowl': g = '<path d="M10 30h44a22 18 0 0 1-44 0z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><ellipse cx="32" cy="30" rx="22" ry="6" fill="' + c + '"/>' + (/paneer/.test(m.id) ? '<rect x="24" y="27" width="5" height="4" fill="#FFF6E0"/><rect x="34" y="28" width="5" height="4" fill="#FFF6E0"/>' : '') + '<path d="M38 27c2-1 4 0 5 1" stroke="#6E9B3F" stroke-width="1.5"/>'; break;
    case 'handi': g = '<path d="M14 28h36v14a18 12 0 0 1-36 0z" fill="#8A4B2A"/><ellipse cx="32" cy="28" rx="18" ry="6" fill="' + c + '"/><path d="M24 26h.01M30 28h.01M37 26h.01M40 29h.01" stroke="#fff" stroke-width="2"/>'; break;
    case 'bread': g = '<ellipse cx="28" cy="38" rx="18" ry="12" fill="' + c + '" stroke="#B98A4E"/><ellipse cx="36" cy="30" rx="18" ry="12" fill="' + c + '" stroke="#B98A4E"/><circle cx="32" cy="28" r="1.6" fill="#8A5A2B"/><circle cx="40" cy="32" r="1.4" fill="#8A5A2B"/><circle cx="36" cy="25" r="1.2" fill="#8A5A2B"/>'; break;
    case 'dessert': g = m.id === 'gulab_jamun' ? '<path d="M12 34h40a20 14 0 0 1-40 0z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><circle cx="26" cy="33" r="7" fill="' + c + '"/><circle cx="39" cy="33" r="7" fill="' + c + '"/>'
      : '<path d="M20 34h24l-4 20H24z" fill="#fff" stroke="#8A7F74" stroke-width="1.5"/><circle cx="32" cy="28" r="10" fill="' + c + '"/>' + (m.id === 'chocolate_sundae' ? '<circle cx="32" cy="17" r="3" fill="#C8352A"/>' : '') + (m.id === 'kulfi_no_sugar' ? '<path d="M27 25h.01M35 27h.01M31 31h.01" stroke="#6E9B3F" stroke-width="2"/>' : ''); break;
    default: g = '<circle cx="32" cy="32" r="18" fill="' + c + '"/>';
  }
  return '<svg class="' + (cls || 'art') + '" viewBox="0 0 64 64" aria-hidden="true" focusable="false">' + bg + g + '</svg>';
}
function qrSvg(seedStr) { // decorative mock QR (not scannable)
  let cells = ''; const n = 21;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    let on = finder ? ((x % 6 === 0 || y % 6 === 0 || (x % 14 > 1 && x % 14 < 5 && y % 14 > 1 && y % 14 < 5)) && !(x > 13 && (x === 14 || y === 6) && false)) : seeded(seedStr + x + ',' + y) > 0.52;
    if (finder) { const fx = x > 13 ? x - 14 : x, fy = y > 13 ? y - 14 : y; on = fx === 0 || fy === 0 || fx === 6 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4); }
    if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
  }
  return '<svg viewBox="-1 -1 23 23" class="qr" aria-hidden="true"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#1E1A16">' + cells + '</g></svg>';
}

/* ---- src/05b_guest_actions.js ---- */
/* ===== 05b guest handlers ===== */
/* doAdd: the one add path (guest sheet, handheld, story). Returns {ok, need:'dup'|'qty'|'limit', info, ids} */
function doAdd(devId, o) {
  const st = viewState(devId); const s = st.s; const m = byId[o.menuId]; const me = byInfo(devId, st);
  let targets = o.targets && o.targets.length ? o.targets.slice() : [me.pid || 'TABLE'];
  if (targets.includes('ALL')) { const ps = people(s); targets = ps.filter(p => p.id !== me.pid).map(p => p.id).concat(me.pid && s.persons[me.pid] ? [me.pid] : []); }
  const multi = targets.length > 1; const dec = o.dec || {}; const fix = o.fix || {};
  if (!multi && !o.dupOk && targets[0] !== 'TABLE') {
    const dup = draftItems(s).find(i => i.menuId === o.menuId && i.forWhom === targets[0] && i.byPid !== me.pid && !(me.role === 'waiter' && i.staff));
    if (dup) return { ok: false, need: 'dup', info: { by: dup.byName, for: pName(s, targets[0]), itemId: dup.id } };
  }
  if (!o.qtyOk) for (const pid of targets) {
    if (pid === 'TABLE' || dec[pid] === 'out') continue;
    const n = qtyOf(draftItems(s).filter(i => i.menuId === o.menuId && i.forWhom === pid)) + (o.qty || 1);
    if (n >= 3) return { ok: false, need: 'qty', info: { n, name: pName(s, pid), pid } };
  }
  const activeKid = me.pid && isKid(s.persons[me.pid]) && me.role === 'guest' ? s.persons[me.pid] : null;
  if (activeKid) {
    const under6 = isUnder6(activeKid); const roundN = qtyOf(draftItems(s).filter(i => i.forWhom === activeKid.id)) + (o.qty || 1);
    if (roundN > (under6 ? 3 : 5)) return { ok: false, need: 'limit', info: { n: under6 ? 3 : 5 } };
  }
  const ids = [];
  for (const pid of targets) {
    const d = dec[pid]; if (d === 'out') continue;
    const menuId = d && d.startsWith('swap:') ? d.slice(5) : o.menuId; const p = s.persons[pid];
    let mods = menuId !== o.menuId ? autoMods(menuId, p) : Object.assign({}, (multi || o.auto) ? autoMods(menuId, p) : {}, o.mods || {}, fix[pid] || {});
    const kept = p ? conflicts(menuId, mods, p, s).filter(x => x.level === 'conflict' || x.level === 'fixable').map(x => x.need) : [];
    let needsOk = false;
    if (activeKid) { const mm = byId[menuId]; needsOk = isUnder6(activeKid) || mm.course === 'desserts' || (mm.mrp && mm.course === 'drinks') || (!mm.veg && activeKid.needs.vegetarian) || mods.spice === 'hot' || mm.price > 300; }
    ids.push(A.addItem(devId, { menuId, forWhom: pid, qty: o.qty || 1, portion: o.portion || 'full', mods, kept: [...new Set(kept)], note: o.note || '', needsOk, idem: o.idem ? o.idem + '-' + pid : null }));
  }
  return { ok: true, ids, targets };
}
function settingsPromptFor(devId, pid) {
  const st = getState(); const p = st.s.persons[pid]; const d = dev(devId);
  if (p && p.prefs && (p.prefs.lang !== d.lang || (p.prefs.size || 1) !== d.size)) ui(devId).settingsPrompt = { pid, name: p.name, lang: p.prefs.lang || 'en', size: p.prefs.size || 1 };
  else ui(devId).settingsPrompt = null;
}
function savePrefs(devId) { const c = gctx(devId); if (c.me && c.d.online !== false) A.updatePerson(devId, c.me.id, { prefs: { lang: c.d.lang, size: c.d.size } }); }
function scrollToEl(id) { requestAnimationFrame(() => { const el = document.getElementById(id); if (el) try { el.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch (e) { el.scrollIntoView(); } }); }
function mockPayResult(devId, payId) {
  const st = getState(); const mode = st.sim.payMode || 'success';
  setTimeout(() => {
    if (mode === 'pending') A.payResult(devId, payId, 'pending');
    else if (mode === 'fail' || mode === 'fail_once') { A.payResult(devId, payId, 'failed'); if (mode === 'fail_once') A.sim('payMode', 'success'); }
    else A.payResult(devId, payId, 'success');
  }, 900);
}
function billCoverLabel(s, ids) {
  const cnt = {}; ids.forEach(id => { const l = s.items[id]; if (l) cnt[l.menuId] = (cnt[l.menuId] || 0) + l.qty; });
  return Object.entries(cnt).map(([k, v]) => v + ' ' + byId[k].name).join(', ');
}
const GA = {
  'g.scan': (d, el) => A.scan(d, +el.dataset.v),
  'g.t13': (d) => toast(d, 'Table 13 is another group\'s table. Nothing was added. Scan your own table\'s code.'),
  'g.askOpen': (d) => A.askOpen(d),
  'g.rmDraft': (d, el) => A.removeDraft(d, el.dataset.v),
  'g.saveUsual': (d) => { const L = getState().lastClosing; devPatch(d, { usual: L.usual, closingSeen: L.sid }); toast(d, 'Saved on this phone only. No number needed.'); },
  'g.closingDone': (d) => devPatch(d, { closingSeen: getState().lastClosing.sid }),
  'g.lang': (d, el) => { devPatch(d, { lang: el.dataset.v }); savePrefs(d); },
  'g.size': (d, el) => { devPatch(d, { size: +el.dataset.v }); savePrefs(d); },
  'g.contrast': (d) => devPatch(d, { contrast: !dev(d).contrast }),
  'g.easy': (d) => { const on = !dev(d).easy; devPatch(d, { easy: on, size: on ? Math.max(1.5, dev(d).size) : dev(d).size }); },
  'g.numToggle': (d, el, ev) => { ev.preventDefault(); const f = ui(d).form; f.numOpen = !f.numOpen; scheduleRender(); },
  'g.joinNeed': (d, el) => { const f = ui(d).form; f.needs = f.needs || {}; f.needs[el.dataset.v] = !f.needs[el.dataset.v]; scheduleRender(); },
  'g.join': (d) => {
    const u = ui(d); const f = u.form; const s = getState().s;
    const ex = (f.name || '').trim() && findPerson(s, f.name);
    if (ex && !u.joinAnyway) { u.sameName = ex.id; scheduleRender(); return; }
    A.join(d, { name: f.name, lang: dev(d).lang, size: dev(d).size, number: f.consent ? f.number : null, offers: f.offers, tableNeeds: Object.keys(f.needs || {}).filter(k => f.needs[k]) });
    u.form = {}; u.sameName = null; u.joinAnyway = false; devPatch(d, { tab: 'menu' });
  },
  'g.joinAnyway': (d) => { ui(d).joinAnyway = true; GA['g.join'](d); },
  'g.joinWaiter': (d) => { const f = ui(d).form; A.join(d, { name: f.name, lang: dev(d).lang, size: dev(d).size, waiterOrders: true }); ui(d).form = {}; toast(d, t('table.waiter_coming')); },
  'g.claim': (d, el) => {
    const u = ui(d); const st = getState(); const pid = el.dataset.v; const p = st.s.persons[pid]; const holder = personPhone(st, pid);
    if (holder && p.hasDevice && holder.token !== dev(d).token && tokenPresence(st, holder.token, now()).active) { u.guard = pid; u.sameName = null; scheduleRender(); return; }
    const r = A.claim(d, pid);
    if (r.ok) { u.welcome = { name: p.name, until: Date.now() + 6000 }; u.guard = null; u.sameName = null; u.sheet = null; settingsPromptFor(d, pid); devPatch(d, { tab: dev(d).tab || 'menu' }); }
  },
  'g.askApprove': (d, el) => { const r = A.claim(d, el.dataset.v); ui(d).guard = null; if (r.pending) toast(d, t('x.waiting_approve', { name: getState().s.persons[el.dataset.v].name })); scheduleRender(); },
  'g.guardCancel': (d) => { ui(d).guard = null; scheduleRender(); },
  'g.cancelClaim': (d, el) => A.cancelClaim(d, el.dataset.v),
  'g.forget': (d) => devPatch(d, { token: null }),
  'g.sheet': (d, el) => { const v = el.dataset.v; const u = ui(d); if (v === 'people') u.form.pneeds = {}; openSheet(d, { type: v }); },
  'g.tab': (d, el) => { const u = ui(d); u.askDup = null; u.sheet = null; u.showTo = null; devPatch(d, { tab: el.dataset.v }); pushBack(d); const m = document.getElementById('main-' + d); if (m) m.scrollTop = 0; },
  'g.noticeSeen': (d, el) => el.dataset.v.split(',').forEach(id => emit(d, 'notice.seen', { id })),
  'g.approve': (d, el) => A.approveClaim(d, el.dataset.v, true),
  'g.deny': (d, el) => A.approveClaim(d, el.dataset.v, false),
  'g.useSettings': (d) => { const sp = ui(d).settingsPrompt; if (sp) devPatch(d, { lang: sp.lang, size: sp.size }); ui(d).settingsPrompt = null; scheduleRender(); },
  'g.noSettings': (d) => { ui(d).settingsPrompt = null; savePrefs(d); scheduleRender(); },
  'g.allow': (d, el) => A.allowItem(d, el.dataset.v),
  'g.rm': (d, el) => A.removeItem(d, el.dataset.v),
  'g.adding': (d) => openSheet(d, { type: 'adding' }),
  'g.searchOpen': (d) => { ui(d).searchOpen = true; scheduleRender(); },
  'g.filt': (d, el) => { const f = ui(d).f; f[el.dataset.v] = !f[el.dataset.v]; scheduleRender(); },
  'g.safe': (d, el) => { const f = ui(d).f; f.safe = f.safe === el.dataset.v ? null : el.dataset.v; scheduleRender(); },
  'g.cat': (d, el) => scrollToEl('sec-' + d + '-' + el.dataset.v),
  'g.kidMore': (d) => { ui(d).kidMore = true; scheduleRender(); },
  'g.waiterOrders': (d) => { const c = gctx(d); A.request(d, { kind: 'order_for', forPid: c.me.id }); toast(d, t('table.waiter_coming')); },
  'g.waiterFor': (d, el) => { A.request(d, { kind: 'order_for', forPid: el.dataset.v }); closeSheet(d); toast(d, t('table.waiter_coming')); },
  'g.openAdd': (d, el) => {
    const c = gctx(d); const id = el.dataset.v; const u = c.u;
    const forP = u.addFor && c.s.persons[u.addFor] ? u.addFor : (c.me ? c.me.id : null);
    u.form.note = ''; u.form.newPerson = '';
    openSheet(d, { type: 'add', menuId: id, sel: forP ? [forP] : [], qty: 1, portion: 'full', mods: forP ? autoMods(id, c.s.persons[forP]) : {}, idem: uid('sh'), dec: {}, fix: {} });
  },
  'g.addSel': (d, el) => {
    const c = gctx(d); const sh = c.u.sheet; const v = el.dataset.v;
    if (v === 'ALL') sh.sel = sh.sel.includes('ALL') ? (c.me ? [c.me.id] : []) : ['ALL'];
    else { sh.sel = sh.sel.filter(x => x !== 'ALL'); sh.sel = sh.sel.includes(v) ? sh.sel.filter(x => x !== v) : sh.sel.concat([v]); }
    if (sh.sel.length === 1 && sh.sel[0] !== 'TABLE' && !sh.touched) sh.mods = autoMods(sh.menuId, c.s.persons[sh.sel[0]]);
    else if (!sh.touched) sh.mods = {};
    sh.dup = null; sh.qtyAsk = null; scheduleRender();
  },
  'g.addNewOpen': (d) => { ui(d).sheet.newOpen = true; scheduleRender(); },
  'g.addNewPerson': (d) => { const u = ui(d); const n = (u.form.newPerson || '').trim(); if (!n) return; const pid = A.addPerson(d, { name: n }); u.sheet.sel = u.sheet.sel.filter(x => x !== 'ALL').concat([pid]); u.sheet.newOpen = false; u.form.newPerson = ''; scheduleRender(); },
  'g.dec': (d, el) => {
    const c = gctx(d); const sh = c.u.sheet; const pid = el.dataset.p; const v = el.dataset.v;
    if (v === 'fix') { const p = c.s.persons[pid]; const fx = {}; conflicts(sh.menuId, Object.assign({}, autoMods(sh.menuId, p), sh.mods), p, c.s).filter(x => x.fix).forEach(x => Object.assign(fx, x.fix)); sh.fix[pid] = fx; if (sh.sel.length === 1) Object.assign(sh.mods, fx); sh.dec[pid] = null; }
    else sh.dec[pid] = v;
    scheduleRender();
  },
  'g.dupOk': (d) => { ui(d).sheet.dupOk = true; GA['g.addConfirm'](d); },
  'g.qtyOk': (d) => { ui(d).sheet.qtyOk = true; GA['g.addConfirm'](d); },
  'g.qtyOne': (d) => { const sh = ui(d).sheet; sh.qty = 1; sh.qtyAsk = null; sh.qtyOk = true; scheduleRender(); },
  'g.qty': (d, el) => { const sh = ui(d).sheet; sh.qty = Math.max(1, Math.min(20, sh.qty + (+el.dataset.v))); sh.qtyAsk = null; scheduleRender(); },
  'g.portion': (d, el) => { ui(d).sheet.portion = el.dataset.v; scheduleRender(); },
  'g.mod': (d, el) => { const sh = ui(d).sheet; sh.mods[el.dataset.k] = el.dataset.v; sh.touched = true; scheduleRender(); },
  'g.modt': (d, el) => { const sh = ui(d).sheet; sh.mods[el.dataset.k] = !sh.mods[el.dataset.k]; sh.touched = true; scheduleRender(); },
  'g.addConfirm': (d) => {
    const c = gctx(d); const u = c.u; const sh = u.sheet; const m = byId[sh.menuId];
    if (c.s.status !== 'open') { A.saveDraft(d, { menuId: sh.menuId, qty: sh.qty, portion: sh.portion, mods: sh.mods, forName: (u.form.forName || '').trim() || 'Me' }); closeSheet(d); toast(d, t('x.draft_saved')); return; }
    const r = doAdd(d, { menuId: sh.menuId, targets: sh.sel, qty: sh.qty, portion: sh.portion, mods: sh.mods, dec: sh.dec, fix: sh.fix, note: u.form.note, dupOk: sh.dupOk, qtyOk: sh.qtyOk, idem: sh.idem });
    if (!r.ok) { if (r.need === 'dup') sh.dup = r.info; if (r.need === 'qty') sh.qtyAsk = r.info; if (r.need === 'limit') toast(d, t('kid.limit', { n: r.info.n })); scheduleRender(); return; }
    u.sheet = null; u.addFor = null;
    const names = r.targets.filter(p => (sh.dec[p] || '') !== 'out').map(p => pName(c.s, p));
    toast(d, t('sheet.added_toast', { name: names.length > 3 ? names.length + ' ' + t('x.people').toLowerCase() : names.join(', ') }) + (m.course === 'desserts' ? ' · ' + t('x.dessert_held_note') : '') + (dev(d).online === false ? ' · ' + t('x.queued') : ''), 5000);
  },
  'g.lnQty': (d, el) => { const s = viewState(d).s; const it = s.items[el.dataset.v]; if (!it) return; A.editItem(d, it.id, { qty: it.qty + (+el.dataset.d) }); },
  'g.problem': (d, el) => openSheet(d, { type: 'problem', itemId: el.dataset.v }),
  'g.pickAnother': (d, el) => { const s = getState().s; const it = s.items[el.dataset.v]; const cat = it ? byId[it.menuId].cat : 'starters'; A.removeItem(d, el.dataset.v); ui(d).addFor = it ? it.forWhom : null; devPatch(d, { tab: 'menu' }); scrollToEl('sec-' + d + '-' + (CATS.find(x => x[2].includes(cat)) || ['starters'])[0]); },
  'g.swapLine': (d, el) => { const s = getState().s; const it = s.items[el.dataset.v]; const sw = it && it.course === 'desserts' ? 'kulfi_no_sugar' : el.dataset.m; A.editItem(d, el.dataset.v, { menuId: sw, kept: [] }); },
  'g.keepDup': (d, el) => { const s = getState().s; const it = s.items[el.dataset.v]; draftItems(s).filter(o => o.menuId === it.menuId && o.forWhom === it.forWhom).forEach(o => A.editItem(d, o.id, { kept: (o.kept || []).concat(['dupok']) })); },
  'g.addForPerson': (d, el) => { const u = ui(d); u.addFor = el.dataset.v; u.f.safe = el.dataset.v; devPatch(d, { tab: 'menu' }); },
  'g.hold': (d, el) => { ui(d).holdMains = el.dataset.v === '1'; scheduleRender(); },
  'g.send': (d) => {
    const u = ui(d); if (u.sending) return; u.sending = true; scheduleRender();
    setTimeout(() => {
      const c = gctx(d); const drafts = draftItems(c.s); const hasMains = drafts.some(i => i.course === 'mains'); const hasEarly = drafts.some(i => ['drinks', 'starters'].includes(i.course));
      const hold = u.holdMains == null ? (hasMains && hasEarly) : u.holdMains;
      const r = A.send(d, { holdMains: hold, eldersFirst: !!u.form.eldersFirst });
      u.sending = false; u.justSent = { until: Date.now() + 8000 }; u.holdMains = null;
      const s2 = viewState(d).s; const last = s2.rounds[s2.rounds.length - 1];
      if (r.n && last && last.n === r.n && last.sentBy === byInfo(d).name) toast(d, t('x.sent_toast', { round: r.n }));
      else if (last) toast(d, t('table.already_sent', { name: last.sentBy, time: fmtTime(last.sentAt) }));
      else if (dev(d).online === false) toast(d, t('err.offline'));
      scheduleRender();
    }, 300);
  },
  'g.expand': (d, el) => { const u = ui(d); u.expand[el.dataset.v] = !u.expand[el.dataset.v]; scheduleRender(); },
  'g.readyFor': (d, el) => { A.request(d, { kind: 'ready_course', sub: el.dataset.v }); toast(d, t('x.ready_told')); },
  'g.changeReq': (d, el) => openSheet(d, { type: 'change', n: +el.dataset.v }),
  'g.chItem': (d, el) => { ui(d).sheet.itemId = el.dataset.v; scheduleRender(); },
  'g.chWhat': (d, el) => { ui(d).sheet.what = el.dataset.v; scheduleRender(); },
  'g.chSend': (d) => { const sh = ui(d).sheet; const s = getState().s; const it = s.items[sh.itemId]; A.request(d, { kind: 'change', note: dishName(it.menuId, 'en') + ' (' + pName(s, it.forWhom) + '): ' + sh.what.replace('_', ' '), itemId: it.id, menuId: it.menuId }); closeSheet(d); toast(d, t('x.change_sent')); },
  'g.tmode': (d, el) => { ui(d).tableMode = el.dataset.v; scheduleRender(); },
  'g.showTo': (d, el) => { const u = ui(d); u.sheet = null; u.showTo = el.dataset.v; pushBack(d); scheduleRender(); },
  'g.showClose': (d, el, ev) => { if (ev.target.closest('[data-a="g.tts"],[data-a="g.ttsEn"]')) return; ui(d).showTo = null; ttsStop(); scheduleRender(); },
  'g.remind': (d, el) => { A.remind(d, el.dataset.v); ui(d).askDup = null; toast(d, t('ask.remind') + ' ✓'); },
  'g.askDupClose': (d) => { ui(d).askDup = null; scheduleRender(); },
  'g.ask': (d, el) => {
    const v = el.dataset.v; const u = ui(d); const s = getState().s;
    if (v === 'water') return openSheet(d, { type: 'water' });
    if (v === 'refill') return openSheet(d, { type: 'refill' });
    if (v === 'rotis') { devPatch(d, { tab: 'menu' }); return scrollToEl('sec-' + d + '-breads'); }
    if (v === 'problem') return openSheet(d, { type: 'problem' });
    if (v === 'pack') return openSheet(d, { type: 'pack' });
    if (v === 'bill') { devPatch(d, { tab: 'bill' }); return GA['g.askBill'](d); }
    const open = s.requests.find(q => q.kind === v && !q.sub && q.status !== 'done');
    if (open) { u.askDup = open.id; scheduleRender(); return; }
    A.request(d, { kind: v }); toast(d, reqLabel({ kind: v }, CUR_LANG) + ' · ' + t('ask.asked', { time: fmtTime(now()) }));
  },
  'g.subFor': (d, el) => { const sh = ui(d).sheet; sh.forPid = sh.forPid === el.dataset.v ? null : el.dataset.v; scheduleRender(); },
  'g.subGo': (d, el) => { const sh = ui(d).sheet; A.request(d, { kind: el.dataset.k, sub: el.dataset.v, forPid: sh.forPid || null }); closeSheet(d); toast(d, t('ask.asked', { time: fmtTime(now()) })); },
  'g.packIt': (d, el) => { A.request(d, { kind: 'pack', menuId: el.dataset.v }); closeSheet(d); toast(d, t('ask.pack') + ' · ' + t('ask.asked', { time: fmtTime(now()) })); },
  'g.pbItem': (d, el) => { ui(d).sheet.itemId = el.dataset.v; scheduleRender(); },
  'g.pbReason': (d, el) => { ui(d).sheet.reason = el.dataset.v; scheduleRender(); },
  'g.pbCame': (d, el) => { ui(d).sheet.came = el.dataset.v; scheduleRender(); },
  'g.pbSend': (d) => { const sh = ui(d).sheet; A.problem(d, sh.itemId, sh.reason, sh.reason === 'wrong' ? sh.came : null); closeSheet(d); toast(d, t('x.problem_sent')); },
  'g.askBill': (d) => { const s = getState().s; const n = liveItems(s).filter(i => ['sent', 'held', 'cooking', 'ready'].includes(i.status)).length; if (n) { ui(d).billWarn = true; scheduleRender(); return; } A.request(d, { kind: 'bill' }); },
  'g.askBillGo': (d) => { ui(d).billWarn = false; A.request(d, { kind: 'bill' }); },
  'g.billWarnNo': (d) => { ui(d).billWarn = false; scheduleRender(); },
  'g.sc': (d, el) => { const v = +el.dataset.v; A.scSet(d, v || null); },
  'g.billView': (d) => openSheet(d, { type: 'billview' }),
  'g.billDownload': (d) => {
    try {
      const b = billOf(getState(), 'confirmed'); const s = getState().s;
      const txt = [REST.legalName, REST.area, 'GSTIN ' + REST.gstin, 'Table 12 · ' + fmtTime(now(), 'en')].concat(b.lines.filter(l => l.billable !== false).map(l => byId[l.menuId].name + ' x' + l.qty + '  ' + rs(unitPrice(l) * l.qty))).concat(['Offers ' + rs(-b.offers), 'GST 5% ' + rs(b.gst), 'MRP items ' + rs(b.mrp), 'Service charge ' + rs(b.sc + b.scGst), 'Total ' + rs(b.total), 'Paid ' + rs(b.paid), 'Due ' + rs(Math.max(0, b.due))]).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = 'swaad-table12-bill.txt'; document.body.appendChild(a); a.click(); a.remove();
      toast(d, t('x.download') + ' ✓');
    } catch (e) { toast(d, t('err.generic')); }
  },
  'g.whatsapp': (d) => openSheet(d, { type: 'whatsapp' }),
  'g.waSend': (d) => { const f = ui(d).form; A.receipt(d, f.wa, f.waOffers); ui(d).sheet.sent = maskNumber(f.wa); f.wa = ''; scheduleRender(); },
  'g.fbEasy': (d, el) => { const u = ui(d); u.fb = Object.assign({}, u.fb, { easy: el.dataset.v }); scheduleRender(); },
  'g.fbStar': (d, el) => { const u = ui(d); u.fb = Object.assign({}, u.fb, { stars: +el.dataset.v }); scheduleRender(); },
  'g.fbSend': (d) => { const u = ui(d); A.feedback(d, { easy: u.fb && u.fb.easy, stars: u.fb && u.fb.stars, note: u.form.fbNote || '' }); devPatch(d, { feedbackDone: true }); toast(d, t('x.thanks_feedback')); },
  'g.fbSkip': (d) => devPatch(d, { feedbackDone: true }),
  'g.split': (d, el) => { ui(d).split = el.dataset.v; scheduleRender(); },
  'g.pay': (d, el) => { const v = el.dataset.v; const b = billOf(getState(), 'confirmed'); ui(d).payItems = {}; openSheet(d, v === 'rest' ? { type: 'pay', step: 'screen', amount: b.due, covers: { kind: 'rest', label: 'everything left' }, label: t('x.pay_everything', { amount: INR.format(b.due / 100) }) } : { type: 'pay', step: v }); },
  'g.payItem': (d, el) => { const u = ui(d); u.payItems[el.dataset.v] = !u.payItems[el.dataset.v]; scheduleRender(); },
  'g.payGo': (d, el) => {
    const u = ui(d); const sh = u.sheet; const st = getState(); const b = billOf(st, 'confirmed'); const v = el.dataset.v;
    if (v === 'items') { const ids = Object.keys(u.payItems).filter(k => u.payItems[k]); const amt = byItemAmount(b.sess, whenOf(now()), ids); Object.assign(sh, { step: 'screen', amount: Math.min(amt, b.due), covers: { kind: 'item', itemIds: ids, label: billCoverLabel(st.s, ids) }, label: billCoverLabel(st.s, ids) }); }
    if (v === 'family') { const g = familyGroups(gctx(d))[+el.dataset.i]; const ps = people(st.s); const sp = personShares({ items: b.sess.items, serviceCharge: null, payments: [] }, whenOf(now()), ps.map(splitPerson)).share; const a = Math.min(b.due, Math.round(g.ids.reduce((x, id) => x + sp[id], 0) / 100) * 100); Object.assign(sh, { step: 'screen', amount: a, covers: { kind: 'family', label: g.name }, label: g.name }); }
    if (v === 'amount') { const a = Math.round(Math.min(b.due / 100, Math.max(1, +(u.form.payAmt || 0)))) * 100; Object.assign(sh, { step: 'screen', amount: a, covers: { kind: 'amount', label: 'amount' }, label: '' }); }
    scheduleRender();
  },
  'g.payNow': (d, el) => {
    const c = gctx(d); const sh = c.u.sheet;
    if (dev(d).online === false) { toast(d, 'You\'re offline. Paying needs a connection. ' + t('x.pay_waiter_instead')); return; }
    const r = A.payLock(d, { channel: 'app', method: el.dataset.v, amount: sh.amount, covers: sh.covers, payer: c.me.name, payerPid: c.me.id });
    if (r.ok) { sh.payId = r.id; mockPayResult(d, r.id); }
    scheduleRender();
  },
  'g.payRetry': (d) => { const sh = ui(d).sheet; sh.payId = null; scheduleRender(); },
  'g.payWaiterOpen': (d) => { ui(d).sheet = { type: 'pay', step: 'waiter', method: 'card_machine' }; scheduleRender(); },
  'g.payWaiter': (d, el) => openSheet(d, { type: 'pay', step: 'waiter', method: el.dataset.v }),
  'g.payWaiterGo': (d, el) => {
    const c = gctx(d); const b = billOf(c.st, 'confirmed');
    const r = A.payLock(d, { channel: 'table', method: el.dataset.v, amount: b.due, covers: { kind: 'rest', label: 'everything left' }, payer: c.me.name, payerPid: c.me.id });
    if (r.ok) { A.request(d, { kind: 'call', sub: 'pay_' + el.dataset.v }); closeSheet(d); toast(d, el.dataset.v === 'card_machine' ? t('x.card_coming') : el.dataset.v === 'cash' ? t('x.cash_coming') : t('x.qr_coming', { amount: INR.format(billOf(getState(), 'confirmed').due / 100) }), 6000); }
    else scheduleRender();
  },
  'g.callWaiter': (d) => { A.request(d, { kind: 'call' }); closeSheet(d); toast(d, t('ask.call') + ' ✓'); },
  'g.scrim': (d, el, ev) => { if (ev.target === el) closeSheet(d); },
  'g.close': (d) => closeSheet(d),
  'g.person': (d, el) => { const s = getState().s; ui(d).form.editNeeds = JSON.parse(JSON.stringify(s.persons[el.dataset.v].needs)); openSheet(d, { type: 'person', pid: el.dataset.v }); },
  'g.addPerson': (d) => { const f = ui(d).form; const n = (f.pname || '').trim(); if (!n) return; A.addPerson(d, { name: n, needs: f.pneeds || {} }); f.pname = ''; f.pneeds = {}; toast(d, n + ' · ' + t('people.no_phone_tag') + ((f.pneeds && Object.keys(f.pneeds).length) ? ' · ' + t('needs.saved', { name: n }) : '')); scheduleRender(); },
  'g.need': (d, el) => { const f = ui(d).form; const k = el.dataset.k; f[k] = f[k] || {}; f[k][el.dataset.v] = !f[k][el.dataset.v]; if (el.dataset.v === 'kid' && f[k].kid && !f[k].ageBand) { f[k].ageBand = 'under6'; f[k].noSpice = true; } scheduleRender(); },
  'g.needAge': (d, el) => { const f = ui(d).form; f[el.dataset.k].ageBand = el.dataset.v; scheduleRender(); },
  'g.needAl': (d, el) => { const f = ui(d).form; const k = el.dataset.k; f[k] = f[k] || {}; const a = f[k].allergies = (f[k].allergies || []).slice(); const i = a.indexOf(el.dataset.v); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.v); scheduleRender(); },
  'g.saveNeeds': (d) => { const u = ui(d); const pid = u.sheet.pid; A.updatePerson(d, pid, { needs: u.form.editNeeds }); closeSheet(d); toast(d, t('needs.saved', { name: (getState().s.persons[pid] || {}).name || '' })); },
  'g.setAdding': (d, el) => { A.setAdding(d, el.dataset.v); settingsPromptFor(d, el.dataset.v); const u = ui(d); u.sheet = null; u.kidUnlock = false; u.kidMore = false; toast(d, t('adding.as') + ': ' + getState().s.persons[el.dataset.v].name); },
  'g.someoneElse': (d) => { ui(d).sheet.reclaim = true; scheduleRender(); },
  'g.kidExit': (d) => { const u = ui(d); if ((u.form.kidExit || '').trim() === String(TABLE)) { u.kidUnlock = true; u.form.kidExit = ''; scheduleRender(); } else toast(d, t('kid.exit_alt')); },
  'g.kidHold': (d) => { ui(d).kidUnlock = true; openSheet(d, { type: 'adding' }); },
  'g.tts': (d, el) => ttsSpeak(d, el.dataset.v),
  'g.ttsEn': (d, el) => ttsSpeak(d, el.dataset.v, 'en'),
};

/* ---- src/06_staff.js ---- */
/* ===== 06 staff screens: handheld (Ravi), manager (Kumar), kitchen display (Shankar), counter (Lakshmi) ===== */
function staffHeader(title, sub, extra) { return '<header class="s-top"><div><h1>' + esc(title) + '</h1><p>' + esc(sub) + '</p></div><div class="s-clock">' + fmtTime(now(), 'en') + '</div>' + (extra || '') + '</header>'; }
function flagStrip(s) {
  const ps = people(s); const parts = [];
  const jain = ps.filter(p => p.needs.jain).length; if (jain) parts.push('JAIN ×' + jain);
  for (const p of ps) for (const a of p.needs.allergies || []) {
    const toConfirm = liveItems(s).filter(i => i.forWhom === p.id && allergyMatch(byId[i.menuId], a) && ['draft', 'sent'].includes(i.status)).length;
    parts.push('ALLERGY: ' + allergenLabel(a).toUpperCase() + ' (' + p.name + ')' + (toConfirm ? ' · ' + toConfirm + ' dish to confirm' : ''));
  }
  const kids = ps.filter(p => p.needs.kid).length; if (kids) parts.push('KID ×' + kids);
  const dia = ps.filter(p => p.needs.diabetic).length; if (dia) parts.push('DIABETIC ×' + dia);
  const eld = ps.filter(p => p.needs.elder).length; if (eld) parts.push('ELDERS ×' + eld);
  return parts.length ? '<div class="fstrip" aria-label="Table flags">' + parts.map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' : '';
}
function roundFlagHeader(s, items, round) {
  const c = itemNeedsCount(items, s); const out = [];
  if (c.jain) out.push('JAIN x' + c.jain);
  const al = items.filter(i => isAllergyLine(s, i)); if (al.length) out.push('ALLERGY: ' + [...new Set(al.map(i => (s.persons[i.forWhom].needs.allergies || []).map(a => allergenLabel(a).toUpperCase()).join('/')))].join(', ') + ' x' + al.length);
  if (c.first) out.push('KIDS FIRST');
  if (c.diabetic) out.push('DIABETIC');
  if (items.some(i => i.fire === 'held' && i.course !== 'desserts') || (round && round.status === 'sent' && round.holdMains && items.some(i => i.course === 'mains'))) out.push('MAINS HELD');
  if (items.some(i => i.course === 'desserts' && (i.fire === 'held' || (round && round.status === 'sent' && !items.every(x => x.course === 'desserts'))))) out.push('DESSERT HELD');
  return out.join(' · ');
}
function groupKot(s, lines) {
  const out = []; const idx = {};
  for (const l of lines) {
    const it = s.items[l.itemId]; const p = s.persons[l.forWhom]; const m = byId[l.menuId];
    const allergy = p && (p.needs.allergies || []).some(a => allergyMatch(m, a));
    const mk = Object.keys(l.mods || {}).filter(k => l.mods[k] && l.mods[k] !== 'chef').sort().map(k => k + '=' + l.mods[k]).join(',');
    const pk = p ? (p.needs.jain ? 'J' : '') + (p.needs.kid ? 'K' : '') + (p.needs.diabetic ? 'D' : '') : '';
    const key = allergy || l.forWhom === 'TABLE' ? null : [l.menuId, l.portion, mk, pk, it ? it.status : ''].join('|');
    if (key && idx[key]) { const g = idx[key]; g.qty += l.qty; g.whoList.push(l.forWhom); g.itemIds.push(l.itemId); continue; }
    const g = Object.assign({}, l, { whoList: [l.forWhom], itemIds: [l.itemId] }); out.push(g); if (key) idx[key] = g;
  }
  out.forEach(g => g.whoList.sort((a, b) => s.porder.indexOf(a) - s.porder.indexOf(b)));
  return out;
}
function kotLine(s, l, opts) {
  const m = byId[l.menuId]; const it = s.items[l.itemId] || l; const mods = modsText(l, l.mods);
  const p = s.persons[l.forWhom]; if (p && p.needs.jain && m.jain === 'yes' && !mods.includes('JAIN')) mods.unshift('JAIN');
  const who = l.forWhom === 'TABLE' ? 'TABLE' : (l.whoList || [l.forWhom]).map(id => (s.persons[id] ? s.persons[id].name.toUpperCase() : '?')).join(', ');
  const extra = []; if (p && p.needs.kid) extra.push('KID'); if (p && p.needs.diabetic) extra.push('DIABETIC');
  const nf = l.forWhom === 'TABLE' ? sharedNotFor(s, Object.assign({}, it, { mods: l.mods })).map(x => 'NOT FOR ' + x.name.toUpperCase() + ' (' + (x.reason === 'allergy' ? m.allergens.filter(a => a !== 'dairy').map(a => allergenLabel(a).toUpperCase()).join('/') : x.reason.toUpperCase()) + ')') : [];
  const alLine = p && (p.needs.allergies || []).some(a => allergyMatch(m, a)) ? '<div class="kot-al">*** ALLERGY: ' + p.needs.allergies.map(a => allergenLabel(a).toUpperCase()).join('/') + ' — ' + (l.mods.noCashew ? 'NONE' : 'CHECK') + ' *** ' + esc(who) + '</div>' : '';
  const nm = m.name.toUpperCase().replace('PANEER BUTTER MASALA', 'PBM');
  return '<div class="kl">' + '<span class="kq">' + l.qty + '</span> <b>' + esc(nm) + '</b>' + (mods.length ? ' <i>' + esc(mods.join(' · ')) + '</i>' : '') + ' <span class="kw">' + esc(who) + (extra.length ? ' (' + extra.join(', ') + ')' : '') + '</span>' + (nf.length ? '<div class="knf">' + esc(nf.join(' · ')) + '</div>' : '') + alLine + (opts && opts.ctl ? opts.ctl : '') + '</div>';
}
/* ---------------- handheld ---------------- */
function hu() { return ui('hh'); }
function renderHH() {
  CUR_LANG = 'en'; const st = getState(); const s = st.s; const u = hu(); const nowMs = now(); const tab = u.tab || 'floor';
  const al = alerts(st, nowMs).filter(a => a.target === 'hh' || a.target === 'both');
  let h = staffHeader("Ravi · handheld", 'Swaad · floor 1', '<span class="s-badge" aria-label="Alerts">' + al.length + '</span>');
  if (!st.sim.posOnline) h += '<div class="s-ban bad" role="alert">Billing system (POS) not reachable. Tickets print at the kitchen printer and sync to billing when POS is back.</div>';
  const readout = s.tickets.filter(x => x.printedVia === 'readout' && !(u.readDone || {})[x.id]);
  if (readout.length) return '<div class="hh">' + h + readOutView(s, readout[0]) + '</div>';
  h += '<nav class="s-tabs">' + [['floor', 'Floor'], ['t12', 'Table 12'], ['req', 'Requests'], ['add', 'Add'], ['pay', 'Pay']].map(([k, l]) => '<button data-a="h.tab" data-v="' + k + '"' + (tab === k ? ' aria-current="page"' : '') + '>' + l + (k === 'req' ? ' <span class="s-n">' + s.requests.filter(q => q.status !== 'done').length + '</span>' : '') + '</button>').join('') + '</nav>';
  h += '<main class="s-main" data-scroll="hh-' + tab + '">';
  if (u.msg) h += '<div class="s-ban info" role="status">' + esc(u.msg) + '</div>';
  if (al.length && tab !== 'floor') h += '<ul class="s-alerts">' + al.map(a => '<li class="' + a.level + '">' + esc(a.text) + (a.rule === 'late' ? ' <button class="sbtn sm" data-a="h.ack" data-v="' + esc(a.ref) + '">Checked pass</button>' : '') + (a.rule === 'pass' ? ' <button class="sbtn sm" data-a="h.serve1" data-v="' + esc(a.ref) + '">Served</button>' : '') + (a.rule === 'renudge' ? ' <button class="sbtn sm" data-a="h.done" data-v="' + esc(a.ref) + '">Done</button>' : '') + '</li>').join('') + '</ul>';
  h += tab === 'floor' ? hhFloor(st, u) : s.status !== 'open' ? '<p class="s-mut">Table 12 is not open.</p><button class="sbtn pri" data-a="h.tab" data-v="floor">Floor</button>' : tab === 't12' ? hhTable(st, u) : tab === 'req' ? hhRequests(st) : tab === 'add' ? hhAdd(st, u) : hhPay(st, u);
  h += '</main>';
  if (u.sheet) h += hhSheet(st, u);
  return '<div class="hh">' + h + '</div>';
}
function hhFloor(st, u) {
  const s = st.s; const browsing = Object.entries(DEVS).filter(([id, d]) => DEV[id] && DEV[id].kind === 'guest' && d.power !== 'dead' && d.scanned === TABLE && !(d.token && s.tokens[d.token])).length;
  let t12 = '';
  if (s.status !== 'open') t12 = '<b>Table 12</b><span>Free' + (browsing ? ' · ' + browsing + ' phone' + (browsing > 1 ? 's' : '') + ' browsing' : '') + (s.openRequested ? ' · asked to open' : '') + '</span>';
  else {
    const wait = s.rounds.find(r => r.status === 'sent'); const bill = s.requests.find(q => q.kind === 'bill' && q.status !== 'done');
    const phones = Object.values(s.tokens).filter(tk => tk.personIds.length).length;
    t12 = '<b>Table 12</b><span>Open · host Ravi · ' + people(s).length + ' people · ' + phones + ' phones</span>' + (wait ? '<span class="warn-t">Round ' + wait.n + ' waiting ' + mins(now() - wait.sentAt) + ' min</span>' : '') + (bill ? '<span>Bill asked</span>' : '') + (liveItems(s).some(i => i.status === 'ready') ? '<span>Ready at pass</span>' : '') + (s.lock ? '<span>Payment in progress</span>' : '');
    t12 += flagStrip(s);
  }
  let h = '<div class="floor"><div class="ftile busy"><b>Table 9</b><span>' + (st.sim.waiterBusy ? 'Ravi here · 12-person order on paper' : 'Seated · 12') + '</span></div>' +
    '<button class="ftile t12" data-a="' + (s.status === 'open' ? 'h.tab' : 'h.openSheet') + '" data-v="t12">' + t12 + '</button>' +
    '<div class="ftile"><b>Table 13</b><span>Open · 4</span></div><div class="ftile"><b>Table 14</b><span>Free</span></div></div>';
  if (s.status === 'open') h += '<button class="sbtn" data-a="h.clearSheet">Clear table 12…</button>';
  return h;
}
function hhTable(st, u) {
  const s = st.s; const nowMs = now(); let h = flagStrip(s);
  // identity claims
  for (const cl of s.claims.filter(x => x.status === 'pending')) h += '<div class="s-card warn">Someone on ' + esc(DEV[cl.deviceId] ? DEV[cl.deviceId].label : 'a phone') + ' wants to be <b>' + esc(s.persons[cl.personId].name) + '</b>. <button class="sbtn sm" data-a="h.claimOk" data-v="' + esc(cl.id) + '">Approve</button><button class="sbtn sm" data-a="h.claimNo" data-v="' + esc(cl.id) + '">Deny</button></div>';
  // problems
  for (const q of s.requests.filter(q => q.kind === 'problem' && q.status !== 'done')) {
    const it = s.items[q.itemId]; if (!it) continue;
    h += '<div class="s-card bad" role="alert"><b>T12 · ' + esc(q.sub === 'wrong' ? 'WRONG DISH' : (q.sub || '').toUpperCase()) + '</b> · ' + esc(pName(s, it.forWhom)) + ' ordered ' + esc(byId[it.menuId].name) + ' ' + (byId[it.menuId].veg ? '● veg' : '▲ non-veg') + (q.came ? ', got ' + esc(byId[q.came].name) + ' ' + (byId[q.came].veg ? '● veg' : '▲ non-veg') : '') +
      '<div class="srow"><button class="sbtn pri" data-a="h.remake" data-v="' + esc(it.id) + '">Remake</button><button class="sbtn" data-a="h.done" data-v="' + esc(q.id) + '">Swap from pass</button><button class="sbtn" data-a="h.seen" data-v="' + esc(q.id) + '">Talk to guest</button></div></div>';
  }
  // ready for course requests
  for (const q of s.requests.filter(q => q.kind === 'ready_course' && q.status !== 'done')) h += '<div class="s-card hi">T12 · ' + esc(q.sub === 'desserts' ? 'ready for dessert' : 'ready for mains') + ' (' + esc(q.byName) + ')<button class="sbtn pri" data-a="h.fire" data-v="' + esc(q.sub) + '">' + (q.sub === 'desserts' ? 'Fire desserts' : 'Fire mains') + '</button></div>';
  // change requests from guests
  for (const q of s.requests.filter(q => q.kind === 'change' && q.status !== 'done')) h += '<div class="s-card hi">T12 · change asked: ' + esc(q.note) + ' (' + esc(q.byName) + ')<button class="sbtn" data-a="h.line" data-v="' + esc(q.itemId || '') + '" data-q="' + esc(q.id) + '">Open line</button></div>';
  // rounds waiting
  for (const r of s.rounds.filter(r => r.status === 'sent')) {
    const items = r.itemIds.map(id => s.items[id]).filter(i => i && i.status === 'sent');
    const allergy = items.filter(i => isAllergyLine(s, i));
    const heldDesserts = Object.values(s.items).filter(i => i.status === 'held' && i.course === 'desserts');
    h += '<section class="s-card round"><h2>Round ' + r.n + ' · ' + qtyOf(items) + ' items · sent ' + fmtTime(r.sentAt, 'en') + ' by ' + esc(r.sentBy) + ' · waiting ' + mins(nowMs - r.sentAt) + ' min</h2><p class="kflags">' + esc(roundFlagHeader(s, items, r)) + (r.eldersFirst ? ' · ELDERS FIRST' : '') + '</p>';
    if (allergy.length) h += '<div class="algate"><b>Allergy lines to confirm with the kitchen:</b>' + allergy.map(i => kotLine(s, Object.assign({ itemId: i.id }, i))).join('') + '</div>';
    h += items.map(i => kotLine(s, Object.assign({ itemId: i.id }, i), { ctl: '<button class="sbtn sm" data-a="h.line" data-v="' + esc(i.id) + '">Edit</button>' })).join('');
    h += '<div class="srow"><button class="sbtn pri big" data-a="h.confirm" data-v="' + r.n + '">' + (allergy.length ? 'Confirm… (allergy check)' : 'Confirm') + '</button>' + (heldDesserts.length && items.every(i => i.course === 'desserts') ? '<button class="sbtn pri big" data-a="h.confirmFire" data-v="' + r.n + '">Confirm + fire held dessert (' + heldDesserts.map(i => i.qty + ' ' + byId[i.menuId].name).join(', ') + ')</button>' : '') + '</div></section>';
  }
  // live order by course (confirmed)
  const live = liveItems(s).filter(i => !['draft', 'sent', 'cancelled'].includes(i.status));
  const eldersFirst = s.rounds.some(r => r.eldersFirst);
  const elderIds = people(s).filter(p => p.needs.elder).map(p => p.id);
  const drafts = draftItems(s);
  if (drafts.length) h += '<p class="s-mut">Guests are adding: ' + qtyOf(drafts) + ' items in the next round (not sent yet).</p>';
  for (const cg of COURSE_ORDER) {
    let list = live.filter(i => i.course === cg && i.status !== 'returned'); if (!list.length) continue;
    if (eldersFirst) list = list.slice().sort((a, b) => (elderIds.includes(b.forWhom) ? 1 : 0) - (elderIds.includes(a.forWhom) ? 1 : 0));
    const held = list.filter(i => i.status === 'held'); const toServe = list.filter(i => ['cooking', 'ready'].includes(i.status));
    h += '<section class="s-card"><h2>' + cg.toUpperCase() + ' · ' + list.filter(i => i.status === 'served').length + '/' + list.length + ' served' + (held.length ? ' · ' + held.length + ' HELD' : '') + '</h2>';
    if (eldersFirst && cg === 'mains' && elderIds.length) h += '<p class="kflags">Serve first: ' + esc(elderIds.map(id => s.persons[id].name).join(', ')) + '</p>';
    if (held.length) h += '<button class="sbtn" data-a="h.fire" data-v="' + (cg === 'desserts' ? 'desserts' : 'mains') + '">Fire ' + cg + '</button>';
    if (toServe.filter(i => !isAllergyLine(s, i)).length > 1) h += '<button class="sbtn" data-a="h.serveCourse" data-v="' + cg + '">Serve all ' + cg + ' (not allergy lines)</button>';
    h += list.map(i => {
      const stt = i.status === 'served' ? 'served ' + fmtTime(i.servedAt, 'en') + (i.readBack ? ' · read back ✓' : '') : i.status === 'held' ? 'HELD' : i.status === 'ready' ? 'READY at pass' : 'cooking · ' + rangeOf(s, i).join('–') + ' min from ' + fmtTime(i.startAt, 'en');
      const ctl = (['cooking', 'ready'].includes(i.status) ? (isAllergyLine(s, i) ? '<button class="sbtn sm pri" data-a="h.readback" data-v="' + esc(i.id) + '">Read back · Told guest ✓</button>' : '<button class="sbtn sm" data-a="h.serve1" data-v="' + esc(i.id) + '">Served</button>') : '') +
        (['held', 'cooking'].includes(i.status) ? '<button class="sbtn sm" data-a="h.line" data-v="' + esc(i.id) + '">Change</button>' : '');
      return kotLine(s, Object.assign({ itemId: i.id }, i), { ctl: '<span class="kst">' + esc(stt) + (i.remakeOf ? ' · REMAKE' : '') + (i.changedAfter ? ' · changed: ' + esc(i.changeText) : '') + '</span>' + ctl });
    }).join('') + '</section>';
  }
  return h;
}
function hhRequests(st) {
  const s = st.s; const nowMs = now(); const open = s.requests.filter(q => q.status !== 'done').sort((a, b) => a.askedAt - b.askedAt);
  let h = '<h2 class="s-h">Requests · oldest first</h2>';
  if (!open.length) h += '<p class="s-mut">No open requests.</p>';
  h += open.map(q => { const re = (nowMs - (q.seenAt || q.askedAt)) / MIN >= 6;
    return '<div class="s-card' + (re ? ' hi' : '') + '"><b>T12 · ' + esc(reqLabel(q, 'en')) + '</b>' + (q.forPid ? ' · for ' + esc(pName(s, q.forPid)) : '') + ' · ' + esc(q.byName || '') + (q.note ? ' · “' + esc(q.note) + '”' : '') + ' · asked ' + fmtTime(q.askedAt, 'en') + ' (' + mins(nowMs - q.askedAt) + ' min)' + (q.nudges ? ' · nudged ×' + q.nudges : '') + (re ? ' · RE-NUDGED' : '') +
      (q.kind === 'order_for' ? '<p class="kflags">' + esc(needsLine(s.persons[q.forPid])) + '</p>' : '') +
      '<div class="srow">' + (q.status === 'asked' ? '<button class="sbtn" data-a="h.seen" data-v="' + esc(q.id) + '">Seen</button>' : '<span class="s-mut">Seen ' + fmtTime(q.seenAt, 'en') + '</span>') + '<button class="sbtn pri" data-a="h.done" data-v="' + esc(q.id) + '">Done</button>' + (q.kind === 'order_for' ? '<button class="sbtn" data-a="h.addFor" data-v="' + esc(q.forPid) + '">Add for ' + esc(pName(s, q.forPid)) + '</button>' : '') + '</div></div>'; }).join('');
  const done = s.requests.filter(q => q.status === 'done').slice(-5).reverse();
  if (done.length) h += '<h3 class="s-h">Done</h3>' + done.map(q => '<p class="s-mut">' + esc(reqLabel(q, 'en')) + ' · done ' + fmtTime(q.doneAt, 'en') + '</p>').join('');
  return h;
}
function needsLine(p) { if (!p) return ''; const n = p.needs; const o = []; if (n.jain) o.push('JAIN'); if (n.diabetic) o.push('DIABETIC'); if (n.kid) o.push('KID'); (n.allergies || []).forEach(a => o.push('ALLERGY ' + allergenLabel(a).toUpperCase())); if (p.prefs && p.prefs.lang) o.push(LANG_NAMES[p.prefs.lang]); return o.join(' · '); }
function hhAdd(st, u) {
  const s = st.s; const pid = u.addPid; const ps = people(s);
  let h = '<h2 class="s-h">Add for guest</h2><div class="srow wrap">' + ps.map(p => '<button class="sbtn' + (pid === p.id ? ' on' : '') + '" data-a="h.addFor" data-v="' + esc(p.id) + '">' + esc(p.name) + (needsLine(p) ? ' <small>' + esc(needsLine(p)) + '</small>' : '') + '</button>').join('') + '<button class="sbtn' + (pid === 'TABLE' ? ' on' : '') + '" data-a="h.addFor" data-v="TABLE">For the table</button></div>';
  if (!pid) return h + '<p class="s-mut">Pick a person first. Their needs are applied automatically.</p>';
  const recent = [...new Set(liveItems(s).filter(i => i.forWhom === pid).map(i => i.menuId))];
  if (recent.length) h += '<p class="s-mut">Recent for ' + esc(pName(s, pid)) + ':</p><div class="srow wrap">' + recent.map(id => '<button class="sbtn" data-a="h.pick" data-v="' + id + '">+ ' + esc(byId[id].name) + '</button>').join('') + '</div>';
  h += '<label class="s-field"><span>Search</span><input data-f="hq" value="' + esc(u.form.hq || '') + '" data-live="1"></label>';
  const hits = searchMenu(u.form.hq || '');
  const list = MENU.items.filter(m => !hits || hits.has(m.id));
  for (const cg of COURSE_ORDER) {
    const l = list.filter(m => m.course === cg); if (!l.length) continue;
    h += '<h3 class="s-h">' + cg.toUpperCase() + '</h3><div class="srow wrap">' + l.map(m => { const p = s.persons[pid]; const cf = p ? conflicts(m.id, autoMods(m.id, p), p, s).filter(x => x.level === 'conflict') : [];
      return '<button class="sbtn' + (cf.length ? ' clash' : '') + '" data-a="h.pick" data-v="' + m.id + '"' + (st.sim.soldOut[m.id] ? ' disabled' : '') + '>' + (m.veg ? '● ' : '▲ ') + esc(m.name) + ' ₹' + priceNow(st, m.id) + (cf.length ? ' <small>' + esc(cf.map(x => x.need).join(', ')) + '</small>' : '') + '</button>'; }).join('') + '</div>';
  }
  return h;
}
function hhPay(st, u) {
  const s = st.s; const b = billOf(st, 'confirmed'); const L = s.lock; const p = L && s.payments.find(x => x.id === L.id);
  let h = '<h2 class="s-h">Table 12 · bill ' + rs(b.total) + ' · paid ' + rs(b.paid) + ' · due ' + rs(Math.max(0, b.due)) + '</h2>';
  if (L && L.channel === 'table' && p) {
    h += '<div class="s-card hi"><b>Payment at the table · ' + esc(p.payer) + ' · ' + esc(p.method === 'cash' ? 'cash' : p.method === 'upi_qr' ? 'UPI QR on this handheld' : 'card machine') + ' · ' + rs(p.amount) + '</b>';
    if (p.method === 'cash') { const g = +(u.form.cash || 0) * 100; h += '<label class="s-field"><span>Cash received ₹</span><input data-f="cash" inputmode="numeric" value="' + esc(u.form.cash || '') + '"></label><p>Due ' + rs(p.amount) + (g >= p.amount ? ' · Give change ' + rs(g - p.amount) : '') + '</p><button class="sbtn pri" data-a="h.cashOk"' + (g >= p.amount ? '' : ' disabled') + '>Confirm cash</button>'; }
    else if (p.method === 'upi_qr') h += '<div class="qrbox">' + qrSvg('pay' + p.id) + '<p>SWAAD FAMILY KITCHEN · Table 12 · ' + rs(p.amount) + '</p></div><button class="sbtn pri" data-a="h.payOk">UPI received</button>';
    else h += '<p>Card machine linked to Table 12 · ' + rs(p.amount) + '. The card stays with the guest.</p><button class="sbtn pri" data-a="h.payOk">Approved</button><button class="sbtn" data-a="h.payDecline">Declined</button>';
    h += '<button class="sbtn" data-a="h.payCancel">Cancel</button></div>';
  } else if (L) h += '<p class="s-ban info">' + esc(L.channel === 'counter' ? L.holder + ' is paying at the counter' : L.holder + ' is paying in the app') + ' · do not take payment.</p>';
  else if (b.due > 0) h += '<div class="srow"><button class="sbtn" data-a="h.payStart" data-v="cash">Take cash at table</button><button class="sbtn" data-a="h.payStart" data-v="card_machine">Card machine</button><button class="sbtn" data-a="h.payStart" data-v="upi_qr">Show UPI QR</button></div>';
  else h += '<p class="ok-t">Paid ✓ · Balance ₹0</p>';
  if (s.receipts.filter(r => r.intent !== 'join').length) h += '<p class="s-mut">' + esc(s.receipts.map(r => 'Bill sent to ' + r.masked).join(' · ')) + '</p>';
  return h;
}
function readOutView(s, tk) {
  return '<main class="s-main readout"><h2>READ OUT TO KITCHEN</h2><p class="kflags big">' + esc(roundFlagHeader(s, tk.lines.map(l => s.items[l.itemId] || l), null)) + '</p>' + groupKot(s, tk.lines).map(l => kotLine(s, l)).join('') + '<p class="s-mut">Printer and POS are down. Read each line aloud, flags first.</p><button class="sbtn pri big" data-a="h.readDone" data-v="' + esc(tk.id) + '">Read out ✓</button></main>';
}
function hhSheet(st, u) {
  const s = st.s; const sh = u.sheet; let h = '';
  if (sh.type === 'open') {
    h = '<h2>Open Table 12</h2><p>Party size</p><div class="srow"><button class="sbtn" data-a="h.party" data-v="-1">−</button><b class="big">' + (sh.party || 9) + '</b><button class="sbtn" data-a="h.party" data-v="1">+</button> <span class="s-mut">+1 expected</span></div><p>Needs</p><div class="srow wrap">' +
      [['high_chair', 'High chair'], ['elders', 'Elders'], ['allergy', 'Allergy at table']].map(([k, l]) => '<button class="sbtn' + ((sh.needs || []).includes(k) ? ' on' : '') + '" data-a="h.openNeed" data-v="' + k + '" aria-pressed="' + (sh.needs || []).includes(k) + '">' + l + '</button>').join('') + '</div><button class="sbtn pri big" data-a="h.open">Open</button>';
  }
  if (sh.type === 'gate') {
    const r = roundOf(s, sh.n); const items = r.itemIds.map(id => s.items[id]).filter(i => i && i.status === 'sent');
    const allergy = items.filter(i => isAllergyLine(s, i)); const jain = items.filter(i => i.mods.jain || (s.persons[i.forWhom] && s.persons[i.forWhom].needs.jain)); const shared = items.filter(i => i.forWhom === 'TABLE' && sharedNotFor(s, i).length);
    const all = allergy.every(i => sh.ack[i.id]);
    h = '<h2 class="big">Allergy read-back · Round ' + r.n + '</h2><p>Tick each line after you tell the kitchen. There is no “tick all”.</p>' + allergy.map(i => { const p = s.persons[i.forWhom]; return '<label class="gate"><input type="checkbox" data-a="h.ack1" data-v="' + esc(i.id) + '"' + (sh.ack[i.id] ? ' checked' : '') + '> <span><b>' + esc((p.needs.allergies || []).map(allergenLabel).join(', ')) + ' allergy · ' + esc(byId[i.menuId].name) + (i.mods.noCashew ? ' without cashew' : '') + ' · ' + esc(p.name) + '</b><br>Told kitchen ✓</span></label>'; }).join('') +
      (jain.length ? '<p class="s-mut">Read aloud (no tick needed): JAIN · ' + esc(jain.map(i => byId[i.menuId].name + ' (' + pName(s, i.forWhom) + ')').join(', ')) + '</p>' : '') +
      (shared.length ? '<p class="s-mut">Not for: ' + esc(shared.map(i => byId[i.menuId].name + ' · not for ' + sharedNotFor(s, i).map(x => x.name).join(', ')).join(' · ')) + '</p>' : '') +
      '<button class="sbtn pri big" data-a="h.gateOk"' + (all ? '' : ' disabled') + '>' + (all ? 'Yes, confirmed · Confirm round' : 'Tick every allergy line to confirm') + '</button>';
  }
  if (sh.type === 'line') {
    const it = s.items[sh.itemId]; if (!it) return ''; const m = byId[it.menuId]; const mods = sh.mods;
    const after = !['draft', 'sent'].includes(it.status);
    h = '<h2>' + esc(m.name) + ' · ' + esc(pName(s, it.forWhom)) + '</h2>' + (after ? '<p class="s-ban warn">Kitchen already has this round. A CHANGE ticket will print.' + (it.status === 'held' ? ' It stays HELD.' : '') + '</p>' : '') +
      '<div class="srow"><button class="sbtn" data-a="h.lqty" data-v="-1">−</button><b class="big">' + sh.qty + '</b><button class="sbtn" data-a="h.lqty" data-v="1">+</button></div>' +
      (m.spiceAdjustable ? '<div class="srow wrap">' + [['chef', 'As usual'], ['none', 'No spice'], ['mild', 'Less spicy'], ['hot', 'Extra spicy']].map(([k, l]) => '<button class="sbtn' + ((mods.spice || 'chef') === k ? ' on' : '') + '" data-a="h.lmod" data-k="spice" data-v="' + k + '">' + l + '</button>').join('') + '</div>' : '') +
      '<div class="srow wrap">' + [['jain', 'Jain', m.jain === 'can'], ['noCashew', 'No cashew', (m.removable || []).includes('cashew')], ['noGhee', 'No ghee', (m.removable || []).includes('dairy')], ['lessSalt', 'Less salt', m.course === 'mains'], ['serveFirst', 'Serve first', true]].filter(x => x[2]).map(([k, l]) => '<button class="sbtn' + (mods[k] ? ' on' : '') + '" data-a="h.lmodt" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<button class="sbtn pri big" data-a="h.lsave">' + (after ? 'Send change' : 'Save') + '</button>' + (after ? '' : '<button class="sbtn" data-a="h.lremove">Remove line</button>');
  }
  if (sh.type === 'pick') {
    const m = byId[sh.menuId]; const p = s.persons[sh.pid];
    h = '<h2>' + esc(m.name) + ' · for ' + esc(pName(s, sh.pid)) + '</h2>' + (sh.dup ? '<p class="s-ban warn">' + esc(pName(s, sh.pid)) + ' already has ' + esc(m.name) + ', added by ' + esc(sh.dup.by) + '. Edit that instead?<br><button class="sbtn pri" data-a="h.editDup">Edit that</button><button class="sbtn" data-a="h.addAnyway">Add anyway</button></p>' : '') +
      (p ? (conflicts(m.id, sh.mods, p, s).map(x => '<p class="s-ban warn">' + esc(x.text) + '</p>').join('')) : '') +
      '<div class="srow"><button class="sbtn" data-a="h.pqty" data-v="-1">−</button><b class="big">' + sh.qty + '</b><button class="sbtn" data-a="h.pqty" data-v="1">+</button></div>' +
      (m.half ? '<div class="srow"><button class="sbtn' + (sh.portion === 'half' ? ' on' : '') + '" data-a="h.pport" data-v="half">Half ₹' + m.half + '</button><button class="sbtn' + (sh.portion !== 'half' ? ' on' : '') + '" data-a="h.pport" data-v="full">Full ₹' + m.price + '</button></div>' : '') +
      (m.spiceAdjustable ? '<div class="srow wrap">' + [['chef', 'As usual'], ['none', 'No spice'], ['mild', 'Less spicy'], ['hot', 'Extra spicy']].map(([k, l]) => '<button class="sbtn' + ((sh.mods.spice || 'chef') === k ? ' on' : '') + '" data-a="h.pmod" data-k="spice" data-v="' + k + '">' + l + '</button>').join('') + '</div>' : '') +
      '<div class="srow wrap">' + [['jain', 'Jain', m.jain === 'can'], ['noCashew', 'No cashew', (m.removable || []).includes('cashew')], ['noGhee', 'No ghee', (m.removable || []).includes('dairy')], ['lessSalt', 'Less salt', m.course === 'mains'], ['serveFirst', 'Serve first', true]].filter(x => x[2]).map(([k, l]) => '<button class="sbtn' + (sh.mods[k] ? ' on' : '') + '" data-a="h.pmodt" data-k="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<button class="sbtn pri big" data-a="h.pAdd">Add · added by Ravi</button>';
  }
  if (sh.type === 'clear') {
    const b = billOf(st, 'confirmed'); const unserved = liveItems(s).filter(i => ['sent', 'held', 'cooking', 'ready'].includes(i.status)).length; const blocked = (b.due > 0 || unserved) && !s.mgrOverride;
    h = '<h2>Clear Table 12?</h2><p>' + (b.due <= 0 ? 'Paid ✓' : 'Unpaid balance ' + rs(b.due)) + ' · ' + (unserved ? unserved + ' not served' : 'all served ✓') + '</p>' + (blocked ? '<p class="s-ban warn">Needs a manager override (Mr. Kumar) because something is unpaid or unserved.</p>' : '<p>Names, needs and phone tokens are deleted. The restaurant keeps items, prices and payments as Guest 1…n.</p>') + '<button class="sbtn pri big" data-a="h.clear"' + (blocked ? ' disabled' : '') + '>Clear</button>';
  }
  return '<div class="s-scrim" data-a="h.scrim"><div class="s-sheet" role="dialog" aria-modal="true"><button class="sbtn sm x" data-a="h.close" aria-label="Close">✕</button>' + h + '</div></div>';
}
const HA = {
  'h.tab': (d, el) => { const u = hu(); u.tab = el.dataset.v; u.sheet = null; u.msg = null; scheduleRender(); },
  'h.openSheet': () => { const u = hu(); u.sheet = { type: 'open', party: 9, needs: [] }; scheduleRender(); },
  'h.party': (d, el) => { const sh = hu().sheet; sh.party = Math.max(1, (sh.party || 9) + (+el.dataset.v)); scheduleRender(); },
  'h.openNeed': (d, el) => { const sh = hu().sheet; const v = el.dataset.v; sh.needs = sh.needs.includes(v) ? sh.needs.filter(x => x !== v) : sh.needs.concat([v]); scheduleRender(); },
  'h.open': () => { const sh = hu().sheet; A.openTable('hh', { party: sh.party, needs: sh.needs }); hu().sheet = null; hu().tab = 't12'; },
  'h.close': () => { hu().sheet = null; scheduleRender(); },
  'h.scrim': (d, el, ev) => { if (ev.target === el) { hu().sheet = null; scheduleRender(); } },
  'h.confirm': (d, el) => {
    const n = +el.dataset.v; const s = getState().s; const r = roundOf(s, n);
    if (r.status === 'confirmed') { hu().msg = 'Already confirmed by ' + r.confirmedBy + '. No second ticket.'; scheduleRender(); return; }
    const allergy = r.itemIds.map(id => s.items[id]).filter(i => i && isAllergyLine(s, i));
    if (allergy.length) { hu().sheet = { type: 'gate', n, ack: {}, dev: 'hh' }; scheduleRender(); return; }
    const res = A.confirm('hh', n, {}); hu().msg = res.already ? 'Already confirmed by ' + res.already.confirmedBy + '. No second ticket.' : 'Round ' + n + ' confirmed · tickets sent' + (getState().sim.posOnline ? '' : ' · LOCAL PRINT (POS offline)');
  },
  'h.confirmFire': (d, el) => { A.confirm('hh', +el.dataset.v, {}, true); hu().msg = 'Round ' + el.dataset.v + ' confirmed + held dessert fired'; },
  'h.ack1': (d, el) => { const sh = (DEV[d].kind === 'mgr' ? ui('mgr') : hu()).sheet; sh.ack[el.dataset.v] = !sh.ack[el.dataset.v]; scheduleRender(); },
  'h.gateOk': (d) => { const u = DEV[d].kind === 'mgr' ? ui('mgr') : hu(); const sh = u.sheet; const res = A.confirm(d, sh.n, sh.ack); u.sheet = null; u.msg = res.already ? 'Already confirmed by ' + res.already.confirmedBy + '. No second ticket.' : 'Round ' + sh.n + ' confirmed'; scheduleRender(); },
  'h.fire': (d, el) => { A.fire('hh', el.dataset.v); hu().msg = 'Fired ' + el.dataset.v + ' · FIRE ticket sent'; },
  'h.serve1': (d, el) => A.serve('hh', [el.dataset.v]),
  'h.readback': (d, el) => A.serve('hh', [el.dataset.v], [el.dataset.v]),
  'h.serveCourse': (d, el) => { const s = getState().s; const ids = liveItems(s).filter(i => i.course === el.dataset.v && ['cooking', 'ready'].includes(i.status) && !isAllergyLine(s, i)).map(i => i.id); A.serve('hh', ids); },
  'h.ack': (d, el) => A.ack('hh', el.dataset.v),
  'h.seen': (d, el) => A.reqSeen('hh', el.dataset.v),
  'h.done': (d, el) => A.reqDone('hh', el.dataset.v),
  'h.remake': (d, el) => { A.remake('hh', el.dataset.v); hu().msg = 'REMAKE ticket sent · priority'; },
  'h.claimOk': (d, el) => A.approveClaim('hh', el.dataset.v, true),
  'h.claimNo': (d, el) => A.approveClaim('hh', el.dataset.v, false),
  'h.line': (d, el) => { const it = getState().s.items[el.dataset.v]; if (!it) return; hu().sheet = { type: 'line', itemId: it.id, qty: it.qty, mods: Object.assign({}, it.mods), req: el.dataset.q || null }; scheduleRender(); },
  'h.lqty': (d, el) => { const sh = hu().sheet; sh.qty = Math.max(1, sh.qty + (+el.dataset.v)); scheduleRender(); },
  'h.lmod': (d, el) => { hu().sheet.mods[el.dataset.k] = el.dataset.v; scheduleRender(); },
  'h.lmodt': (d, el) => { const m = hu().sheet.mods; m[el.dataset.k] = !m[el.dataset.k]; scheduleRender(); },
  'h.lsave': () => { const sh = hu().sheet; const it = getState().s.items[sh.itemId]; if (['draft', 'sent'].includes(it.status)) A.editItem('hh', it.id, { qty: sh.qty, mods: sh.mods }); else A.change('hh', it.id, { qty: sh.qty !== it.qty ? sh.qty : null, mods: sh.mods }); if (sh.req) A.reqDone('hh', sh.req); hu().sheet = null; scheduleRender(); },
  'h.lremove': () => { const sh = hu().sheet; A.removeItem('hh', sh.itemId); hu().sheet = null; scheduleRender(); },
  'h.addFor': (d, el) => { const u = hu(); u.addPid = el.dataset.v; u.tab = 'add'; scheduleRender(); },
  'h.pick': (d, el) => { const u = hu(); const s = getState().s; const p = s.persons[u.addPid]; u.sheet = { type: 'pick', menuId: el.dataset.v, pid: u.addPid, qty: 1, portion: 'full', mods: autoMods(el.dataset.v, p) }; scheduleRender(); },
  'h.pqty': (d, el) => { const sh = hu().sheet; sh.qty = Math.max(1, sh.qty + (+el.dataset.v)); scheduleRender(); },
  'h.pport': (d, el) => { hu().sheet.portion = el.dataset.v; scheduleRender(); },
  'h.pmod': (d, el) => { hu().sheet.mods[el.dataset.k] = el.dataset.v; scheduleRender(); },
  'h.pmodt': (d, el) => { const m = hu().sheet.mods; m[el.dataset.k] = !m[el.dataset.k]; scheduleRender(); },
  'h.pAdd': () => { const u = hu(); const sh = u.sheet; const r = doAdd('hh', { menuId: sh.menuId, targets: [sh.pid], qty: sh.qty, portion: sh.portion, mods: sh.mods, dupOk: sh.dupOk, qtyOk: true });
    if (!r.ok && r.need === 'dup') { sh.dup = r.info; scheduleRender(); return; } u.sheet = null; u.msg = 'Added for ' + pName(getState().s, sh.pid) + ' · guests see “added by Ravi”'; scheduleRender(); },
  'h.addAnyway': () => { hu().sheet.dupOk = true; HA['h.pAdd'](); },
  'h.editDup': () => { const sh = hu().sheet; const it = getState().s.items[sh.dup.itemId]; hu().sheet = { type: 'line', itemId: it.id, qty: it.qty, mods: Object.assign({}, it.mods) }; scheduleRender(); },
  'h.payStart': (d, el) => { const st = getState(); const b = billOf(st, 'confirmed'); const r = A.payLock('hh', { channel: 'table', method: el.dataset.v, amount: b.due, payer: 'Table 12', covers: { kind: 'rest' } }); if (!r.ok) hu().msg = 'Another payment is in progress.'; scheduleRender(); },
  'h.payOk': () => { const s = getState().s; if (s.lock) A.payResult('hh', s.lock.id, 'success'); },
  'h.payDecline': () => { const s = getState().s; if (s.lock) A.payResult('hh', s.lock.id, 'declined'); },
  'h.payCancel': () => { const s = getState().s; if (s.lock) A.payCancel('hh', s.lock.id); },
  'h.cashOk': () => { const s = getState().s; const g = Math.round(+(hu().form.cash || 0) * 100); if (s.lock) A.payResult('hh', s.lock.id, 'success', { cashGiven: g, method: 'cash' }); hu().form.cash = ''; },
  'h.readDone': (d, el) => { const u = hu(); u.readDone = u.readDone || {}; u.readDone[el.dataset.v] = true; scheduleRender(); },
  'h.clearSheet': () => { hu().sheet = { type: 'clear' }; scheduleRender(); },
  'h.clear': () => { A.clear('hh'); hu().sheet = null; hu().tab = 'floor'; scheduleRender(); },
};
/* ---------------- manager ---------------- */
function renderMGR() {
  CUR_LANG = 'en'; const st = getState(); const s = st.s; const u = ui('mgr'); const nowMs = now();
  const al = alerts(st, nowMs).filter(a => a.target === 'mgr' || a.target === 'both');
  let h = staffHeader('Mr. Kumar · manager', 'Alerts only. One per table and cause.', '<span class="s-badge">' + al.length + '</span>');
  h += '<main class="s-main">';
  if (u.msg) h += '<div class="s-ban info" role="status">' + esc(u.msg) + '</div>';
  h += al.length ? '<ul class="s-alerts">' + al.map(a => '<li class="' + a.level + '"><b>' + esc(a.text) + '</b><div class="srow">' + mgrActions(st, a) + '</div></li>').join('') + '</ul>' : '<p class="s-mut">No alerts. Quiet floor.</p>';
  if (s.status === 'open') {
    const b = billOf(st, 'confirmed');
    h += '<section class="s-card"><h2>Table 12 · bill ' + rs(b.total) + ' · paid ' + rs(b.paid) + ' · due ' + rs(Math.max(0, b.due)) + '</h2>' +
      (s.sc ? '<p>Service charge ' + s.sc.pct + '% chosen at the table by ' + esc(s.sc.chosenBy) + ' (' + rs(b.sc) + ' + GST ' + rs(b.scGst) + ') <button class="sbtn sm" data-a="m.scRemove">Remove service charge (guest request)</button></p>' : '<p class="s-mut">No service charge. Staff can remove it, never add it.</p>') +
      Object.values(s.items).filter(i => i.remakeOf).map(i => '<p>Remake: ' + esc(byId[i.menuId].name) + ' for ' + esc(pName(s, i.forWhom)) + ' · ₹0 · ' + (i.comped ? 'comped by ' + esc(i.comped.by) : '<button class="sbtn sm" data-a="m.comp" data-v="' + esc(i.id) + '">Comp remake</button>') + '</p>').join('') +
      '<button class="sbtn" data-a="m.override">Override clear (reason: paid outside / walk-out)</button></section>';
    h += '<section class="s-card"><h2>Order history (prices and offers shown to the table)</h2>' + s.offersShown.map(o => '<p>' + fmtTime(o.at, 'en') + ' · ' + esc(MENU.combos.find(c => c.id === o.comboId).name) + ' applied · shown to table · items: ' + esc(o.units.join(', ')) + ' · saves ' + rs(o.saving) + '</p>').join('') +
      (st.sim.mapError && !s.honoured ? '<button class="sbtn pri" data-a="m.honour">Honour price shown to table</button>' : s.honoured ? '<p class="ok-t">Honoured by ' + esc(s.honoured.by) + ' ' + fmtTime(s.honoured.at, 'en') + '</p>' : '') +
      s.history.slice(-8).map(x => '<p class="s-mut">' + fmtTime(x.at, 'en') + ' · ' + esc(x.text) + '</p>').join('') + '</section>';
  }
  const fb = s.feedback.length ? s.feedback : (st.lastClosing && st.lastClosing.feedback) || [];
  if (s.feedback.length) { const easy = s.feedback.filter(f => f.easy === '3').length; const five = s.feedback.filter(f => f.stars === 5).length; h += '<section class="s-card"><h2>T12 feedback</h2><p>easy 😀 ×' + easy + ' · Ravi ★5 ×' + five + ' · ' + s.feedback.length + ' answers (no names, no numbers)</p></section>'; }
  h += '</main>' + (u.sheet ? '<div class="s-scrim" data-a="m.scrim"><div class="s-sheet light" role="dialog" aria-modal="true"><button class="sbtn sm x" data-a="m.close" aria-label="Close">✕</button>' + hhSheet(st, u).replace(/^[\s\S]*?<button class="sbtn sm x"[^>]*>✕<\/button>/, '').replace(/<\/div><\/div>$/, '') + '</div></div>' : '');
  return '<div class="mgr">' + h + '</div>';
}
function mgrActions(st, a) {
  switch (a.rule) {
    case 'round_wait_mgr': return '<button class="sbtn pri" data-a="m.confirm" data-v="' + a.ref + '">Confirm for Ravi</button><button class="sbtn" data-a="m.ping">Ping Ravi</button>';
    case 'late_mgr': return '<button class="sbtn" data-a="m.ack" data-v="' + esc(a.ref) + '">Check pass</button>';
    case 'request_mgr': return '<button class="sbtn" data-a="m.done" data-v="' + esc(a.ref) + '">Assign busboy</button>';
    case 'mismatch': return '<button class="sbtn pri" data-a="m.honour">Honour price shown to table</button>';
    case 'pay_pending': return '<button class="sbtn pri" data-a="m.payOk" data-v="' + esc(a.ref) + '">Checked: received</button><button class="sbtn" data-a="m.payNo" data-v="' + esc(a.ref) + '">Checked: not received → release</button>';
    default: return '';
  }
}
const MA = {
  'm.confirm': (d, el) => { const n = +el.dataset.v; const s = getState().s; const r = roundOf(s, n); const allergy = r.itemIds.map(id => s.items[id]).filter(i => i && isAllergyLine(s, i)); if (allergy.length) { ui('mgr').sheet = { type: 'gate', n, ack: {} }; scheduleRender(); return; } const res = A.confirm('mgr', n, {}); ui('mgr').msg = res.already ? 'Already confirmed by ' + res.already.confirmedBy : 'Confirmed for Ravi'; },
  'm.ping': () => { ui('mgr').msg = 'Ravi pinged.'; scheduleRender(); },
  'm.ack': (d, el) => A.ack('mgr', el.dataset.v),
  'm.done': (d, el) => A.reqDone('mgr', el.dataset.v),
  'm.honour': () => { A.honour('mgr'); ui('mgr').msg = 'Honoured: POS now matches the table bill.'; },
  'm.payOk': (d, el) => A.payResult('mgr', el.dataset.v, 'success'),
  'm.payNo': (d, el) => A.payCancel('mgr', el.dataset.v, true),
  'm.scRemove': () => A.scRemove('mgr'),
  'm.comp': (d, el) => emit('mgr', 'remake.comp', { id: el.dataset.v }),
  'm.override': () => { emit('mgr', 'mgr.override', { reason: 'manager override' }); ui('mgr').msg = 'Override recorded. Ravi can clear the table.'; },
  'm.close': () => { ui('mgr').sheet = null; scheduleRender(); },
  'm.scrim': (d, el, ev) => { if (ev.target === el) { ui('mgr').sheet = null; scheduleRender(); } },
};
/* ---------------- kitchen display ---------------- */
function renderKDS() {
  CUR_LANG = 'en'; const st = getState(); const s = st.s; const u = ui('kds'); const f = u.station || 'all'; const nowMs = now();
  let h = staffHeader('Kitchen display · Shankar', 'Tickets by round · ' + (st.sim.posOnline ? 'POS online' : 'POS OFFLINE · local print') + (st.sim.printerOnline ? '' : ' · PRINTER OFFLINE'));
  h += '<div class="srow wrap kbar">' + ['all', 'tandoor', 'curry', 'fry', 'bar', 'dessert'].map(k => '<button class="sbtn' + (f === k ? ' on' : '') + '" data-a="k.station" data-v="' + k + '">' + k[0].toUpperCase() + k.slice(1) + '</button>').join('') + '<button class="sbtn pri" data-a="k.delay" data-v="tandoor">Tandoor +5</button></div>';
  const tks = s.tickets.slice().sort((a, b) => (b.kind === 'REMAKE') - (a.kind === 'REMAKE') || b.at - a.at);
  const lineOk = l => f === 'all' || byId[l.menuId].station === f;
  const cols = { NEW: [], HELD: [], READY: [] };
  for (const tk of tks) {
    const lines = tk.lines.filter(lineOk).concat((tk.fireHeld || []).filter(lineOk));
    if (!lines.length) continue;
    const items = lines.map(l => s.items[l.itemId]).filter(Boolean);
    const sorted = lines.slice().sort((a, b) => (b.mods && b.mods.serveFirst ? 1 : 0) - (a.mods && a.mods.serveFirst ? 1 : 0));
    const sect = (title, ls, held) => ls.length ? '<div class="ksec' + (held ? ' held' : '') + '"><p class="ksh">-- ' + title + ' --</p>' + groupKot(s, ls).map(l => { const it = s.items[l.itemId]; const stt = it ? it.status : '';
      const late = it && ['cooking', 'ready'].includes(it.status) && (nowMs - it.startAt) / MIN >= rangeOf(s, it)[1] + 2;
      const ctl = !it ? '' : it.status === 'held' ? '<button class="sbtn sm" disabled>Start (wait for FIRE)</button>' : it.status === 'cooking' ? '<button class="sbtn sm" data-a="k.ready" data-v="' + esc(l.itemIds.join(',')) + '">Ready</button>' : '<span class="kst">' + esc(stt.toUpperCase()) + '</span>';
      return '<div class="' + (late ? 'klate' : '') + '">' + kotLine(s, l, { ctl: (late ? '<span class="kst late">LATE</span>' : '') + ctl }) + '</div>'; }).join('') + '</div>' : '';
    const now_ = sorted.filter(l => { const it = s.items[l.itemId]; return !it || it.fire !== 'held' || it.status !== 'held'; }).filter(l => !(tk.kind === 'NEW' && s.items[l.itemId] && s.items[l.itemId].status === 'held'));
    const heldL = sorted.filter(l => { const it = s.items[l.itemId]; return it && it.status === 'held'; });
    const head = tk.kind === 'NEW' ? 'T12 · ROUND ' + tk.round + ' · ' + fmtTime(tk.at, 'en') + ' · confirmed by ' + tk.by.toUpperCase() : tk.kind === 'FIRE' ? 'T12 · FIRE R' + tk.round + ' ' + (tk.course || '').toUpperCase() + ' · ' + fmtTime(tk.at, 'en') : tk.kind === 'CHANGE' ? 'T12 · CHANGE to R' + tk.round + ' · ' + fmtTime(tk.at, 'en') : tk.kind === 'REMAKE' ? 'T12 · REMAKE · PRIORITY · ' + fmtTime(tk.at, 'en') : 'T12 · VOID R' + tk.round;
    let body = '';
    if (tk.kind === 'CHANGE') { const l = tk.lines[0]; body = '<p class="kchg">' + esc(byId[l.menuId].name.toUpperCase()) + ' (' + esc(pName(s, l.forWhom).toUpperCase()) + '): ' + esc(tk.change.before) + ' → ' + esc(tk.change.after) + (tk.change.held ? ' · still HELD' : '') + '</p>'; }
    else if (tk.kind === 'REMAKE') body = sect('REMAKE', now_, false) + (tk.wrong ? '<p class="kchg">Wrong dish sent: ' + esc(byId[tk.wrong].name.toUpperCase()) + '</p>' : '');
    else body = (tk.fireHeld && tk.fireHeld.length ? sect('FIRE HELD', tk.fireHeld.filter(lineOk), false) : '') + sect(tk.kind === 'FIRE' ? 'FIRE NOW' : 'FIRE NOW', now_.filter(l => !(tk.fireHeld || []).includes(l)), false) + sect('HOLD (wait for FIRE)', heldL, true);
    const card = '<article class="kot k-' + tk.kind.toLowerCase() + '" aria-label="' + esc(tk.kind + ' ticket') + '"><header><span class="kkind">' + tk.kind + '</span> ' + esc(head) + (tk.station === 'bar' ? ' · BAR' : ' · KITCHEN') + '</header>' +
      (tk.printedVia !== 'pos' ? '<p class="kstamp">' + (tk.printedVia === 'local' ? 'LOCAL PRINT (POS OFFLINE)' : 'READ OUT (PRINTER + POS OFFLINE)') + (tk.posSynced ? ' · synced to billing ✓' : ' · will sync') + '</p>' : '') +
      '<p class="kflags">' + esc(roundFlagHeader(s, items, null)) + '</p>' + body + (items.some(i => i.status === 'cooking') ? '<button class="sbtn" data-a="k.bump" data-v="' + esc(tk.id) + '">Bump ticket</button>' : '') + '</article>';
    const allDone = items.length && items.every(i => ['ready', 'served', 'cancelled'].includes(i.status));
    const allHeld = items.length && items.every(i => i.status === 'held');
    (allDone ? cols.READY : allHeld ? cols.HELD : cols.NEW).push(card);
  }
  h += '<main class="s-main kcols"><section><h2>NEW · COOKING</h2>' + (cols.NEW.join('') || '<p class="s-mut">Nothing cooking.</p>') + '</section><section><h2>HELD</h2>' + (cols.HELD.join('') || '<p class="s-mut">—</p>') + '</section><section><h2>READY · DONE</h2>' + (cols.READY.slice(0, 6).join('') || '<p class="s-mut">—</p>') + '</section></main>';
  return '<div class="kds">' + h + '</div>';
}
const KA = {
  'k.station': (d, el) => { ui('kds').station = el.dataset.v; scheduleRender(); },
  'k.ready': (d, el) => A.ready('kds', el.dataset.v.split(',')),
  'k.bump': (d, el) => { const s = getState().s; const tk = s.tickets.find(x => x.id === el.dataset.v); A.ready('kds', tk.lines.concat(tk.fireHeld || []).map(l => l.itemId).filter(id => s.items[id] && s.items[id].status === 'cooking')); },
  'k.delay': (d, el) => A.delay(el.dataset.v, 5),
};
/* ---------------- counter POS ---------------- */
function renderPOS() {
  CUR_LANG = 'en'; const st = getState(); const s = st.s; const u = ui('pos'); const b = billOf(st, 'confirmed'); const pm = posMirror(st);
  let h = staffHeader('Counter · Lakshmi', 'Swaad POS (mock) · Table 12 · ' + (st.sim.posOnline ? 'online' : 'OFFLINE'));
  h += '<main class="s-main pos">';
  if (s.status !== 'open') return '<div class="pos-w">' + h + '<p class="s-mut">Table 12 has no open bill.</p></main></div>';
  if (u.msg) h += '<div class="s-ban info" role="status">' + esc(u.msg) + '</div>';
  if (pm.diff) h += '<div class="s-ban bad" role="alert"><b>POS total ' + rs(pm.total) + ' (before service charge) does not match the table bill ' + rs(pm.tableBefore) + '.</b> Difference: ' + MENU.combos.filter(c => b.picks.some(p => p.comboId === c.id)).map(c => c.name).join(', ') + ' ' + rs(-pm.comboDiff) + ' and GST ' + rs(pm.gstDiff) + '. Payment is paused until they match. <button class="sbtn sm" data-a="p.history">Open order history</button></div>';
  if (u.history) h += '<div class="s-card">' + s.offersShown.map(o => '<p>' + fmtTime(o.at, 'en') + ' · ' + esc(MENU.combos.find(c => c.id === o.comboId).name) + ' applied · shown to table · items: ' + esc(o.units.join(', ')) + '</p>').join('') + '<p class="s-mut">Honour is a manager action (Mr. Kumar).</p></div>';
  const L = s.lock; const lp = L && s.payments.find(x => x.id === L.id);
  const succ = s.payments.filter(p => p.status === 'success');
  let status;
  if (b.due <= 0 && b.total > 0) status = '<b class="ok-t">Already paid · Balance ₹0</b>';
  else if (L && lp && lp.status === 'pending') status = '<b class="warn-t">In-app payment pending (' + esc(lp.payer) + ') · do not take payment</b>';
  else if (L && L.channel === 'table') status = '<b class="warn-t">Ravi is taking payment at the table</b>';
  else if (L && L.channel === 'app') status = '<b class="warn-t">' + esc(L.holder) + ' is paying in the app · do not take payment</b>';
  else if (L && L.channel === 'counter') status = '<b>Payment in progress at the counter · started ' + fmtTime(L.at, 'en') + ' by Lakshmi · ' + esc(L.holder) + ' · Due ' + rs(b.due) + '</b>';
  else if (b.paid) status = 'Part-paid ' + succ.map(p => rs(p.amount) + ' (' + payMethodLabel(p) + ', ' + p.channel + ')').join(' + ') + ' · Remaining ' + rs(b.due) + ' · no payment in progress';
  else status = 'Unpaid · Due ' + rs(b.due);
  h += '<div class="s-card hi" role="status">' + status + '</div>';
  h += '<div class="pos-grid"><section class="s-card"><h2>Bill · same calculation as the phones</h2>';
  for (const r of s.rounds.filter(r => r.status === 'confirmed')) { const ls = b.lines.filter(l => l.round === r.n && l.billable !== false); if (ls.length) h += '<p class="s-mut">Round ' + r.n + '</p>' + ls.map(l => '<div class="brow"><span>' + (byId[l.menuId].veg ? '● ' : '▲ ') + esc(byId[l.menuId].name) + ' ×' + l.qty + ' · ' + esc(pName(s, l.forWhom)) + (byId[l.menuId].mrp ? ' · MRP' : '') + '</span><b>' + rs(unitPrice(l) * l.qty) + '</b></div>').join(''); }
  h += '<div class="brow"><span>Items</span><b>' + rs(b.items) + '</b></div>' + b.picks.map(p => '<div class="brow"><span>' + esc(MENU.combos.find(c => c.id === p.comboId).name) + (pm.diff ? ' (not mapped in POS)' : '') + '</span><b>' + rs(-p.saving) + '</b></div>').join('') +
    '<div class="brow"><span>GST 5% on food (CGST + SGST)</span><b>' + rs(b.gst) + '</b></div><div class="brow"><span>MRP items · tax included · no GST added</span><b>' + rs(b.mrp) + '</b></div>' +
    (s.sc ? '<div class="brow"><span>Service charge ' + s.sc.pct + '% chosen at the table by ' + esc(s.sc.chosenBy) + ' (' + rs(b.sc) + ' + GST ' + rs(b.scGst) + ')</span><b>' + rs(b.sc + b.scGst) + '</b></div><button class="sbtn" data-a="p.scRemove">Remove (guest request)</button>' : (s.scRemoved ? '<p class="s-mut">Service charge removed (guest\'s choice) by ' + esc(s.scRemoved.by) + '</p>' : '<p class="s-mut">Service charge: none (only a guest can add it)</p>')) +
    (b.roundOff ? '<div class="brow"><span>Round off</span><b>' + rs(b.roundOff) + '</b></div>' : '') + '<div class="brow tot"><span>Total</span><b>' + rs(b.total) + '</b></div>' +
    succ.map(p => '<div class="brow"><span>Paid ' + (p.channel === 'app' ? 'in app' : p.channel === 'counter' ? 'at counter' : 'at table') + ' by ' + esc(p.payer) + ' (' + esc(payMethodLabel(p)) + (p.ref ? ', mock ref ' + esc(p.ref) : '') + ')' + (p.change ? ' · change ' + rs(p.change) : '') + '</span><b>' + rs(-p.amount) + '</b></div>').join('') +
    '<div class="brow tot"><span>Due</span><b>' + rs(Math.max(0, b.due)) + '</b></div>' +
    Object.values(s.items).filter(i => i.status === 'returned').map(i => '<p class="s-mut">Not billed: ' + esc(byId[i.menuId].name) + ' (sent by mistake) · remake log</p>').join('') + '</section>';
  // take payment
  h += '<section class="s-card"><h2>Take payment</h2>';
  const canTake = !L && b.due > 0 && !pm.diff;
  if (L && L.channel === 'counter' && lp) {
    if (!u.method) u.method = 'card';
    h += '<p>Paying: <b>' + esc(lp.payer) + '</b> · ' + rs(b.due) + '</p><div class="srow wrap"><button class="sbtn' + (u.method === 'card' ? ' on' : '') + '" data-a="p.method" data-v="card">Card machine</button><button class="sbtn' + (u.method === 'upi' ? ' on' : '') + '" data-a="p.method" data-v="upi">UPI stand</button><button class="sbtn' + (u.method === 'cash' ? ' on' : '') + '" data-a="p.method" data-v="cash">Cash</button><button class="sbtn" data-a="p.cancel">Cancel</button></div>';
    if (u.method === 'card') h += '<button class="sbtn pri big" data-a="p.ok">Card approved ' + rs(b.due) + '</button><button class="sbtn" data-a="p.decline">Declined</button>';
    if (u.method === 'upi') h += '<div class="qrbox">' + qrSvg('stand' + lp.id) + '<p>SWAAD FAMILY KITCHEN · Table 12 · ' + rs(b.due) + '</p></div><button class="sbtn pri big" data-a="p.ok">UPI received</button>';
    if (u.method === 'cash') { const g = +(u.form.pcash || 0) * 100; h += '<label class="s-field"><span>Cash received ₹</span><input data-f="pcash" inputmode="numeric" value="' + esc(u.form.pcash || '') + '"></label><p>' + (g >= b.due ? 'Give change ' + rs(g - b.due) : '') + '</p><button class="sbtn pri" data-a="p.cashOk"' + (g >= b.due ? '' : ' disabled') + '>Confirm cash</button>'; }
  } else {
    const ps = people(s);
    h += '<label class="s-field"><span>Who is paying?</span><select data-f="payer">' + ps.map(p => '<option' + ((u.form.payer || 'Murugan') === p.name ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label><button class="sbtn pri big" data-a="p.take"' + (canTake ? '' : ' disabled') + '>' + (b.due <= 0 ? 'Already paid · Balance ₹0' : 'Take payment at counter') + '</button>';
  }
  h += '<hr><button class="sbtn" data-a="p.print">Print bill (no number needed)</button>' + (s.receipts.filter(r => r.intent !== 'join').length ? '<p>' + esc(s.receipts.filter(r => r.intent !== 'join').map(r => 'Bill sent to ' + r.masked).join(' · ')) + '</p>' : '') +
    '<p class="s-mut">Tickets: ' + s.tickets.length + ' · ' + s.tickets.filter(x => x.printedVia === 'local').map(x => x.id + (x.posSynced ? ' synced once ✓' : ' waiting to sync')).join(' · ') + '</p></section></div></main>';
  return '<div class="pos-w">' + h + '</div>';
}
const PA = {
  'p.history': () => { const u = ui('pos'); u.history = !u.history; scheduleRender(); },
  'p.scRemove': () => A.scRemove('pos'),
  'p.take': () => { const u = ui('pos'); const st = getState(); const b = billOf(st, 'confirmed'); const payer = u.form.payer || 'Murugan'; const r = A.payLock('pos', { channel: 'counter', amount: b.due, payer, covers: { kind: 'rest' } }); u.method = 'card'; u.msg = r.ok ? null : 'Another payment is in progress.'; scheduleRender(); },
  'p.method': (d, el) => { ui('pos').method = el.dataset.v; const s = getState().s; if (s.lock) A.payUpdate('pos', s.lock.id, { method: el.dataset.v === 'card' ? 'card_machine' : el.dataset.v === 'upi' ? 'upi_stand' : 'cash' }); scheduleRender(); },
  'p.ok': () => { const st = getState(); const s = st.s; const b = billOf(st, 'confirmed'); if (s.lock) { A.payUpdate('pos', s.lock.id, { amount: b.due }); A.payResult('pos', s.lock.id, 'success'); } },
  'p.decline': () => { const s = getState().s; if (s.lock) A.payResult('pos', s.lock.id, 'declined'); },
  'p.cancel': () => { const s = getState().s; if (s.lock) A.payCancel('pos', s.lock.id); },
  'p.cashOk': () => { const st = getState(); const s = st.s; const b = billOf(st, 'confirmed'); const g = Math.round(+(ui('pos').form.pcash || 0) * 100); if (s.lock) { A.payUpdate('pos', s.lock.id, { amount: b.due, method: 'cash' }); A.payResult('pos', s.lock.id, 'success', { cashGiven: g, method: 'cash' }); } },
  'p.print': () => { ui('pos').msg = 'Bill printed. No phone number on it.'; scheduleRender(); },
};

/* ---- src/07_story.js ---- */
/* ===== 07 Story mode: screenplay scenes with automatic non-guest actions ===== */
const PX = n => { const s = getState().s; const p = people(s).find(x => x.name.toLowerCase() === String(n).toLowerCase()); return p ? p.id : null; };
function IT(menuId, who, pred) {
  const s = getState().s; const pid = who === 'TABLE' ? 'TABLE' : PX(who);
  return liveItems(s).find(i => i.menuId === menuId && i.forWhom === pid && !i.remakeOf && (!pred || pred(i)));
}
function sAdd(devId, menuId, who, o) {
  const targets = (Array.isArray(who) ? who : [who]).map(n => n === 'TABLE' || n === 'ALL' ? n : PX(n));
  return doAdd(devId, Object.assign({ menuId, targets, auto: true, dupOk: true, qtyOk: true }, o || {}));
}
function serveIds(ids, readBackAllergy) { const s = getState().s; const rb = readBackAllergy ? ids.filter(id => isAllergyLine(s, s.items[id])) : []; if (ids.length) A.serve('hh', ids, rb); }
function cookingIds(pred) { return liveItems(getState().s).filter(i => ['cooking', 'ready'].includes(i.status) && pred(i)).map(i => i.id); }
const au = (t, cap, run) => ({ t, who: 'auto', cap, run });
const yo = (t, cap, run, tab) => ({ t, who: 'you', cap, run, tab });
const dueNow = () => billOf(getState(), 'confirmed').due;
function payInApp(devId, payer, amount, covers, result) {
  const r = A.payLock(devId, { channel: 'app', method: 'upi', amount, covers: covers || { kind: 'rest', label: 'everything left' }, payer, payerPid: PX(payer) });
  if (r.ok) A.payResult(devId, r.id, result || 'success'); return r;
}
const SCENES = [
  { id: 'S01', t: -2, dev: 'priya', title: 'Scan before the table is open', phase: 'MVP', cap: 'Priya scans before Ravi opens Table 12. Menu only, no Send. Her Mango Juice for Myra is saved on the phone. Ravi\'s handheld: “Free · 1 phone browsing”.',
    check: 'Menu only for now · no Send · draft saved for Myra', steps: [au(-2, 'Priya scans the Table 12 QR', () => A.scan('priya', 12)), yo(-2, 'Tap Mango Juice → Add, type “Myra” → Add', () => A.saveDraft('priya', { menuId: 'mango_juice', qty: 1, portion: 'full', mods: {}, forName: 'Myra' }))] },
  { id: 'S02', t: 0, dev: 'priya', title: 'Ravi opens the table', phase: 'MVP', cap: 'Ravi opens Table 12 in 3 taps (High chair). Priya\'s phone flips live. Join asks a name only. Her draft moves in under Myra.',
    check: '“You\'re at Table 12” · name only · Myra · Mango Juice · before the table opened', steps: [au(0, 'Ravi: Table 12 → Open · party 9 · High chair → Open', () => A.openTable('hh', { party: 9, needs: ['high_chair'] })), au(0, 'Ravi hurries to Table 9 (busy)', () => A.sim('waiterBusy', true)), yo(0, 'Type “Priya” → Join the table', () => A.join('priya', { name: 'Priya' }))] },
  { id: 'S03', t: 1, dev: 'karthik', title: 'Wrong table guard', phase: 'MVP', cap: 'Karthik scanned Table 13\'s code. Nothing joins silently. Language picker at join, each non-English one marked “MT”.',
    check: '“This is Table 13…” · no silent join · language row with MT marker', steps: [au(1, 'Karthik scans the QR on Table 13 by mistake', () => A.scan('karthik', 13)), yo(1, 'Tap “I\'m at Table 12: scan again” → name “Karthik” → Join', () => { A.scan('karthik', 12); A.join('karthik', { name: 'Karthik' }); })] },
  { id: 'S04', t: 2, dev: 'rahul', title: 'Rahul joins · Adding as', phase: 'MVP', cap: 'Same people list on every phone. “Adding as: Rahul ▾” sits above the tabs. Photos (drawn), veg marks with text, prices.',
    check: 'Adding as visible · marks + text · 16 px body', steps: [au(2, 'Rahul scans', () => A.scan('rahul', 12)), yo(2, 'Name “Rahul” → Join', () => A.join('rahul', { name: 'Rahul' }))] },
  { id: 'S05', t: 3, dev: 'priya', title: 'People without phones and their needs', phase: 'MVP', cap: 'Priya adds Nani (Jain) and Nana (diabetic), marks Myra as a little one. Karthik adds Vasanthi with a cashew allergy. HH flag strip updates before any round.',
    check: 'no phone · added by Priya · needs stored · “Ravi will confirm with the kitchen”', steps: [
      yo(3, 'People → Add someone without a phone: Nani (Jain, serve first) · Nana (Diabetic, serve first) · Edit Myra: Little one', () => { A.addPerson('priya', { name: 'Nani', needs: { jain: true, vegetarian: true, elder: true } }); A.addPerson('priya', { name: 'Nana', needs: { diabetic: true, vegetarian: true, elder: true } }); A.updatePerson('priya', PX('Myra'), { needs: { kid: true, ageBand: 'under6', noSpice: true, vegetarian: true } }); }),
      au(3.3, 'Karthik adds Vasanthi (no phone) · Allergy: cashew', () => A.addPerson('karthik', { name: 'Vasanthi', needs: { allergies: ['cashew'] } }))] },
  { id: 'S06', t: 4, dev: 'priya', title: 'High chair and a kid plate', phase: 'Next', cap: 'The high chair Ravi noted at opening is already a request. A second tap raises it, no duplicate. Asked → Seen → Done.',
    check: 'Asked → Ravi has seen it → Done ✓ · no duplicate', steps: [
      yo(4, 'Ask → High chair → “Remind Ravi”; then Ask → Kid plate and spoon', () => { const q = getState().s.requests.find(x => x.kind === 'high_chair'); if (q) A.remind('priya', q.id); A.request('priya', { kind: 'kid_plate', note: 'small plate for a 4-year-old' }); }, 'ask'),
      au(4.3, 'Ravi (at Table 9) taps Seen on both', () => getState().s.requests.filter(q => q.status === 'asked').forEach(q => A.reqSeen('hh', q.id)))] },
  { id: 'S07', t: 5, dev: 'priya', title: 'Extra large text · warm water', phase: 'MVP', cap: 'Nana reads prices himself at 200%. The table sees an honest line: Ravi is with another table. Warm water is free.',
    check: '200% text, no clipping · busy-waiter line · warm water not billed', steps: [
      yo(5, 'Aa → Extra large; Ask → Water → For Nana → Warm', () => { devPatch('priya', { size: 2 }); savePrefs('priya'); A.request('priya', { kind: 'water', sub: 'warm', forPid: PX('Nana') }); }, 'ask'),
      au(5.3, 'Ravi taps Seen', () => { const q = getState().s.requests.find(x => x.kind === 'water' && x.status === 'asked'); if (q) A.reqSeen('hh', q.id); })] },
  { id: 'S08', tab: 'table', t: 6, dev: 'priya', title: 'Kannada for Nani', phase: 'MVP', cap: 'Language switch keeps every item and person. Strings, flags and buttons turn Kannada; dish names are the spoken ones. “Machine translated · being checked”.',
    check: 'nothing lost · MT badge · Rahul and Karthik stay English', steps: [
      au(6, 'Busboy brings the high chair and kid plate: Ravi taps Done', () => getState().s.requests.filter(q => ['high_chair', 'kid_plate'].includes(q.kind)).forEach(q => A.reqDone('hh', q.id))),
      yo(6, 'Language → ಕನ್ನಡ', () => { devPatch('priya', { lang: 'kn' }); savePrefs('priya'); })] },
  { id: 'S09', t: 6.5, dev: 'karthik', title: 'Drinks for the table', phase: 'Next', cap: 'Karthik adds Sweet Lassi for everyone: one line per person. Warnings for Nana (diabetic) and Myra (already has a drink) do not block.',
    check: '9 lines · warnings shown, Keep allowed · flag stays on the line', steps: [
      au(6.3, 'Rahul adds Sweet Lassi for himself and Priya (“for the combo”)', () => sAdd('rahul', 'sweet_lassi', ['Rahul', 'Priya'])),
      yo(6.5, 'Sweet Lassi → + Person “Aarav” → + Person “Murugan” → Everyone → Keep it (both) → Add', () => { A.addPerson('karthik', { name: 'Aarav' }); A.addPerson('karthik', { name: 'Murugan' }); sAdd('karthik', 'sweet_lassi', 'ALL', { auto: false }); })] },
  { id: 'S10', tab: 'table', t: 7, dev: 'priya', title: 'Fixes · duplicates · MRP water', phase: 'MVP', cap: 'Priya swaps Nana\'s lassi for Masala Chaas, removes Myra\'s, and removes Rahul\'s two duplicates. Rahul is told who removed them. Water shows “MRP · no GST added”.',
    check: 'edited by Priya · “Priya removed your…” · MRP line · 7 lassi + chaas + mango + water', steps: [
      yo(7, 'Table: Nana\'s lassi → Change to Masala Chaas; Myra\'s lassi → Remove; Rahul\'s two duplicate lines → Remove', () => { const n = IT('sweet_lassi', 'Nana'); if (n) A.editItem('priya', n.id, { menuId: 'masala_chaas', kept: [] }); const m = IT('sweet_lassi', 'Myra'); if (m) A.removeItem('priya', m.id); const rp = PX('Rahul'); ['Rahul', 'Priya'].forEach(w => { const x = IT('sweet_lassi', w, i => i.byPid === rp); if (x) A.removeItem('priya', x.id); }); }, 'table'),
      au(7.3, 'Karthik adds Packaged water 1 L for the table', () => sAdd('karthik', 'water_1l', 'TABLE'))] },
  { id: 'S11', tab: 'table', t: 8, dev: 'priya', title: 'Table check · serve first', phase: 'MVP', cap: 'Myra\'s dosa (no spice pre-applied, serve first). Table check by person with flags, GST and MRP shown separately, no service charge, no app fee.',
    check: 'grouped by person · serve first · totals ₹1,150 + GST ₹57.50 + MRP ₹20', steps: [yo(8, 'Kids → Kids\' Plain Dosa → for Myra (No spice + Serve first already on) → Add', () => sAdd('priya', 'kids_plain_dosa', 'Myra'))] },
  { id: 'S12', t: 9, dev: 'priya', title: 'Myra taps Send twice', phase: 'MVP', cap: 'Two taps make one round. The button shows progress, then “Already sent”. HH gets one alert. Nothing reaches the kitchen yet.',
    check: 'exactly one round · one HH alert · no KOT', steps: [yo(9, 'Table → Send round 1 to Ravi (tap it twice)', () => { A.send('priya', { holdMains: false }); A.send('priya', { holdMains: false }); }, 'table')] },
  { id: 'S13', tab: 'table', t: 10, dev: 'priya', title: 'Ravi confirms round 1', phase: 'MVP', cap: 'One tap on HH. Bar and kitchen tickets (KIDS FIRST). Phones: “Confirmed by Ravi · 8:10”, ranges not countdowns.',
    check: 'Confirmed by Ravi · 2 tickets · ranges', steps: [au(10, 'Ravi is back from Table 9', () => A.sim('waiterBusy', false)), au(10, 'Ravi taps Confirm (no allergy line: 1 tap)', () => A.confirm('hh', 1, {}))] },
  { id: 'S14', t: 11, dev: 'murugan', title: 'Murugan joins late', phase: 'MVP', cap: 'He claims “Murugan · added by Karthik”, so there is no second Murugan. Tamil UI. He sees round 1 and his lassi.',
    check: 'no duplicate person · Tamil · round 1 visible', steps: [au(11, 'Murugan scans (weak signal; the cached shell loads)', () => A.scan('murugan', 12)), yo(11.2, 'Are you one of these? → Murugan; language → தமிழ்', () => { A.claim('murugan', PX('Murugan')); devPatch('murugan', { lang: 'ta' }); savePrefs('murugan'); })] },
  { id: 'S15', tab: 'table', t: 14, dev: 'priya', title: 'Drinks served', phase: 'Next', cap: 'Ravi marks the bar lines served in one tap. “10 of 11 served”; the dosa is still cooking. Warm water done.',
    check: '10 of 11 served · flags kept on served lines', steps: [au(14, 'Ravi: Serve all drinks (1 tap) · warm water Done', () => { serveIds(cookingIds(i => i.round === 1 && i.course === 'drinks')); const q = getState().s.requests.find(x => x.kind === 'water' && x.status !== 'done'); if (q) A.reqDone('hh', q.id); })] },
  { id: 'S16', tab: 'table', t: 15, dev: 'rahul', title: 'Best price across rounds', phase: 'Next', cap: 'Rahul adds Paneer Tikka and 2 Butter Naan for the table. The Starter Combo applies with lassis already confirmed in round 1. Nobody\'s dish changes.',
    check: '“Best price applied… saves ₹120” · items used · See how', steps: [yo(15, 'Starters → Paneer Tikka → For the table → Add; Breads → Butter Naan ×2 → For the table → Add', () => { sAdd('rahul', 'paneer_tikka', 'TABLE'); sAdd('rahul', 'butter_naan', 'TABLE', { qty: 2 }); })] },
  { id: 'S17', t: 16, dev: 'rahul', title: 'Other-app offers · Chrome killed · no signal', phase: 'Next', cap: 'Offers from other apps show a plain reason before ordering. Chrome is killed in the background; at the door there is no signal: the cached table opens with a time stamp and “Rahul”.',
    check: 'Dineout not valid tonight · offline “as of 8:16” · name restored', steps: [yo(16, 'Menu → Combos and offers: read Dineout and District', null, 'menu'), au(16.2, 'Rahul switches to GPay; Chrome is killed; he reopens the link at the door with no signal', () => A.network('rahul', false))] },
  { id: 'S18', tab: 'table', t: 17, dev: 'rahul', title: 'Aarav on Rahul\'s phone', phase: 'MVP', cap: '“Adding as: Aarav · on Rahul\'s phone”. Desserts are held automatically. A soft check at 4 of one dish.',
    check: 'credited to Aarav · Dessert · held until you ask · soft check', steps: [au(17, 'Back at the table: signal returns, nothing lost', () => A.network('rahul', true)), yo(17.2, 'Adding as → Aarav; add French Fries, Coke, Cheese Naan, Chocolate Sundae ×4 → “Yes”', () => { A.setAdding('rahul', PX('Aarav')); ['french_fries', 'coke_300', 'cheese_naan'].forEach(m => sAdd('rahul', m, 'Aarav')); sAdd('rahul', 'chocolate_sundae', 'Aarav', { qty: 4 }); })] },
  { id: 'S19', tab: 'table', t: 18, dev: 'priya', title: 'Kids first', phase: 'Next', cap: 'Myra\'s dosa comes out before any starter. Round 1 “All served ✓”. Priya adds Jain Dal Tadka for Nani.',
    check: 'All served ✓ 8:18 · KDS sorted kids first', steps: [au(18, 'Kitchen bumps the dosa; Ravi taps Served', () => serveIds(cookingIds(i => i.menuId === 'kids_plain_dosa'))), yo(18.2, 'Mains → Jain Dal Tadka → for Nani → Add', () => sAdd('priya', 'jain_dal_tadka', 'Nani'))] },
  { id: 'S20', tab: 'table', t: 19, dev: 'karthik', title: 'Cashew allergy · Tamil mid-order', phase: 'MVP', cap: 'Chettinad for Vasanthi: “Contains cashew · Make it without cashew · Ravi will confirm”. Switching to Tamil keeps every line and the scroll.',
    check: 'ALLERGY tag on the line · Tamil keeps cart · HH allergy to confirm', steps: [yo(19, 'Chicken Dum Biryani for you; Adding as → Vasanthi; Fish Fry; Chicken Chettinad (Make it without cashew); language → தமிழ்', () => { sAdd('karthik', 'chicken_dum_biryani', 'Karthik'); A.setAdding('karthik', PX('Vasanthi')); sAdd('karthik', 'fish_fry', 'Vasanthi'); sAdd('karthik', 'chicken_chettinad', 'Vasanthi'); devPatch('karthik', { lang: 'ta' }); savePrefs('karthik'); })] },
  { id: 'S21', tab: 'table', t: 20, dev: 'murugan', title: 'Offline adds · sold out', phase: 'MVP', cap: 'No signal: adds are saved on the phone with a clock; a double tap is one line. Back online, the queue syncs once. Then Chicken Lollipop sells out: Send is blocked only by that line.',
    check: '“Saved on this phone” · no duplicate · “just sold out · Pick another”', steps: [
      au(20, 'Signal drops on Murugan\'s phone', () => A.network('murugan', false)),
      yo(20.2, 'Add Chicken Lollipop (tap Add twice) and Mutton Chukka', () => { sAdd('murugan', 'chicken_lollipop', 'Murugan', { idem: 's21lolly' }); sAdd('murugan', 'chicken_lollipop', 'Murugan', { idem: 's21lolly' }); sAdd('murugan', 'mutton_chukka', 'Murugan'); }),
      au(20.7, 'Signal returns: the queue syncs once', () => A.network('murugan', true)),
      au(20.9, 'Kitchen marks Chicken Lollipop sold out', () => A.soldOut('chicken_lollipop', true)),
      yo(21, 'On the red line: Pick another → Chicken 65 → Add', () => { const l = IT('chicken_lollipop', 'Murugan'); if (l) A.removeItem('murugan', l.id); sAdd('murugan', 'chicken_65', 'Murugan'); })] },
  { id: 'S22', t: 21.3, dev: 'hh', title: 'Ravi orders for Nana and Nani', phase: 'MVP', cap: 'Ravi adds on the handheld with needs pre-applied. A duplicate guard turns his Jain Dal into an edit of Priya\'s line. Half Paneer Butter Masala is ₹200.',
    check: 'added by Ravi · edited by Ravi · Jain/less salt/no ghee as modifiers · half ₹200', steps: [
      au(21.3, 'Add for Nana: Dal Tadka (Less salt) · Phulka ×2 (No ghee)', () => { sAdd('hh', 'dal_tadka', 'Nana', { mods: { lessSalt: true } }); sAdd('hh', 'phulka', 'Nana', { qty: 2, mods: { noGhee: true } }); }),
      au(21.5, 'Nani: “already has Jain Dal Tadka, added by Priya. Edit that instead?” → Less spicy', () => { const l = IT('jain_dal_tadka', 'Nani'); if (l) A.editItem('hh', l.id, { mods: { spice: 'mild' } }); }),
      au(21.7, 'Nani: Paneer Butter Masala Half · Jain; Phulka ×2; Hara Bhara Kebab (Jain) for the table', () => { sAdd('hh', 'paneer_butter_masala', 'Nani', { portion: 'half' }); sAdd('hh', 'phulka', 'Nani', { qty: 2 }); sAdd('hh', 'hara_bhara_kebab', 'TABLE', { mods: { jain: true } }); })] },
  { id: 'S23', tab: 'table', t: 22, dev: 'rahul', title: 'Shared plates · not for', phase: 'MVP', cap: 'Veg Kolhapuri and Butter Chicken for the table show who they are not for, and reassure that Nani and Vasanthi have their own.',
    check: '“Not for: Nani (Jain…)” · “has their own ✓” · never blocks', steps: [yo(22, 'Adding as → Rahul; Chicken 65 for you; Veg Kolhapuri and Butter Chicken → For the table', () => { A.setAdding('rahul', PX('Rahul')); sAdd('rahul', 'chicken_65', 'Rahul'); sAdd('rahul', 'veg_kolhapuri', 'TABLE'); sAdd('rahul', 'butter_chicken', 'TABLE'); })] },
  { id: 'S24', t: 23, dev: 'priya', title: 'Table check before round 2', phase: 'MVP', cap: 'By person and by course. Mains default to Held. Desserts held. 4 sundaes flagged; down to 1: 29 → 26 items.',
    check: 'summary line · Held · 29 → 26 items', steps: [
      yo(23, 'Add Kids\' Curd Rice for Myra and Tandoori Roti ×2 for yourself', () => { sAdd('priya', 'kids_curd_rice', 'Myra'); sAdd('priya', 'tandoori_roti', 'Priya', { qty: 2 }); }),
      yo(23.3, 'Table → Chocolate Sundae ×4 → tap − until 1', () => { const l = IT('chocolate_sundae', 'Aarav'); if (l) A.editItem('priya', l.id, { qty: 1 }); }, 'table')] },
  { id: 'S25', t: 24, dev: 'priya', title: 'Send round 2', phase: 'MVP', cap: 'Ravi is at Table 9. HH alert within seconds. The table sees “Ravi confirming”; no kitchen state yet. The 3-minute timer starts.',
    check: 'Ravi confirming · HH alert · no kitchen', steps: [au(24, 'Ravi is taking a 12-person order at Table 9', () => A.sim('waiterBusy', true)), yo(24, 'Mains: “Hold until we say” · tick “Serve elders first” → Send round 2', () => A.send('priya', { holdMains: true, eldersFirst: true }), 'table')] },
  { id: 'S26', t: 26, dev: 'mgr', title: 'Manager confirms for Ravi', phase: 'MVP', cap: '2 min: the table gets an honest line. 3 min: one manager alert. Kumar confirms, ticking the cashew line. Ravi\'s late tap: “Already confirmed”, no second ticket.',
    check: '“taking a little longer” · MGR alert · allergy tick · Confirmed by Mr. Kumar', steps: [
      yo(26, 'Look at any phone: “Ravi is with another table. Taking a little longer…”', null),
      yo(27, 'Look at the manager phone: “Table 12 · round 2 waiting 3 min · Ravi at Table 9”', null),
      au(27.1, 'Kumar: Confirm for Ravi → ticks “Cashew allergy · Chicken Chettinad without cashew · Told kitchen ✓”', () => { const s = getState().s; const r = roundOf(s, 2); const ack = {}; r.itemIds.forEach(id => { if (isAllergyLine(s, s.items[id])) ack[id] = true; }); A.confirm('mgr', 2, ack); }),
      au(27.2, 'Ravi taps Confirm a second later', () => { A.confirm('hh', 2, {}); hu().msg = 'Already confirmed by Mr. Kumar. No second ticket.'; })] },
  { id: 'S27', t: 27.5, dev: 'kds', title: 'One kitchen ticket', phase: 'MVP', cap: 'One kitchen ticket + one bar ticket. Flags in capitals, allergy boxed, mains and dessert under HOLD (Start disabled), every line names a person or TABLE.',
    check: 'JAIN x5 · ALLERGY boxed · HOLD · NOT FOR', steps: [] },
  { id: 'S28', t: 29, dev: 'hh', title: 'Change after confirm', phase: 'MVP', cap: 'Ravi changes the held Mutton Chukka to extra spicy. A CHANGE ticket prints; it stays held. The table sees “changed by Ravi after sending”.',
    check: 'CHANGE … MEDIUM → EXTRA SPICY · still HELD', steps: [au(29, 'Ravi is free again', () => A.sim('waiterBusy', false)), au(29.1, 'Ravi: Round 2 → Mutton Chukka → Change → Extra spicy → Send change', () => { const l = IT('mutton_chukka', 'Murugan'); if (l) A.change('hh', l.id, { mods: { spice: 'hot' } }); })] },
  { id: 'S29', tab: 'table', t: 33, dev: 'rahul', title: 'Tandoor running late', phase: 'Next', cap: 'Shankar taps “Tandoor +5”. Paneer Tikka widens its range with a one-line reason; fry-station dishes say they are on time. No red alarms.',
    check: 'ranges only · reason line · on time', steps: [au(33, 'Kitchen: Tandoor +5', () => A.delay('tandoor', 5))] },
  { id: 'S30', tab: 'table', t: 38, dev: 'priya', title: 'Starters served', phase: 'Next', cap: 'All starters served. A quiet “We\'re ready for mains” button on the held block. No timed prompts.',
    check: 'All served ✓ · ready for mains button', steps: [au(38, 'Ravi: Serve all starters', () => serveIds(cookingIds(i => i.round === 2), true))] },
  { id: 'S31', t: 40, dev: 'priya', title: 'Ready for mains → fire', phase: 'Next', cap: 'Any guest can tell Ravi; only Ravi fires. FIRE ticket. Desserts stay held.',
    check: 'Fired 8:40 · range · dessert held', steps: [yo(40, 'Table → Mains → “We\'re ready for mains”', () => A.request('priya', { kind: 'ready_course', sub: 'mains' }), 'table'), au(40.2, 'Ravi taps Fire mains (1 tap)', () => A.fire('hh', 'mains'))] },
  { id: 'S32', tab: 'table', t: 53, dev: 'priya', title: 'Mains served, elders first', phase: 'Next', cap: 'Ravi\'s list puts Nani and Nana first; the Chettinad needs a read-back tap. Phones show Jain ✓ and “read back by Ravi”. Cheese Naan still cooking.',
    check: 'Jain ✓ · read back · 17 of 18', steps: [au(53, 'Ravi serves Nani and Nana first, then the rest; Chettinad with read-back; Cheese Naan stuck at the tandoor', () => {
      const naan = IT('cheese_naan', 'Aarav'); if (naan) A.stuck(naan.id, true);
      const s = getState().s; const el = people(s).filter(p => p.needs.elder).map(p => p.id);
      serveIds(cookingIds(i => i.round === 2 && el.includes(i.forWhom)), true);
      serveIds(cookingIds(i => i.round === 2 && i.course !== 'desserts' && (!naan || i.id !== naan.id)), true); })] },
  { id: 'S33', t: 55, dev: 'priya', title: 'Breads and refills', phase: 'MVP', cap: 'One-tap “More of…” breads; free onion and chutney as tracked requests; Ravi adds Nani\'s Jain phulka from his handheld. Breads send as ready.',
    check: 'More of… · added by Ravi · free requests', steps: [
      yo(55, 'Menu → More of… → + Butter Naan ×2 (table); + Tandoori Roti ×2 for Murugan; Ask → Onion and chutney → Onion salad, Green chutney', () => { sAdd('priya', 'butter_naan', 'TABLE', { qty: 2 }); sAdd('priya', 'tandoori_roti', 'Murugan', { qty: 2 }); A.request('priya', { kind: 'refill', sub: 'onion' }); A.request('priya', { kind: 'refill', sub: 'chutney' }); }),
      au(55.2, 'Ravi: Add for guest → Nani → Phulka · Jain (from her recent list)', () => sAdd('hh', 'phulka', 'Nani')),
      yo(55.5, 'Table → Send round 3 (breads “as ready”)', () => A.send('priya', { holdMains: false }), 'table'),
      au(55.6, 'Ravi taps Seen on onion and chutney', () => getState().s.requests.filter(q => q.kind === 'refill' && q.status === 'asked').forEach(q => A.reqSeen('hh', q.id)))] },
  { id: 'S34', t: 56, dev: 'hh', title: 'POS down', phase: 'MVP', cap: 'The billing POS freezes. Ravi\'s confirm still works: LOCAL PRINT (POS OFFLINE), manager told. Guests see only “Confirmed by Ravi”.',
    check: 'LOCAL PRINT · MGR alert · guests unaffected', steps: [au(56, 'POS goes offline', () => A.sim('posOnline', false)), au(56.1, 'Ravi confirms round 3', () => A.confirm('hh', 3, {}))] },
  { id: 'S35', tab: 'table', t: 57, dev: 'karthik', title: 'Wrong dish → remake', phase: 'MVP', cap: 'Karthik flags the veg biryani in 3 taps. HH shows ordered ▲ vs came ●. REMAKE ticket; “you won\'t be charged twice”; Veg Biryani not billed.',
    check: 'REMAKE · remaking 10–15 min · not billed', steps: [yo(57, 'Chicken Dum Biryani → Something\'s not right → Wrong dish → Veg Biryani → Send', () => { const l = IT('chicken_dum_biryani', 'Karthik'); if (l) A.problem('karthik', l.id, 'wrong', 'veg_biryani'); }, 'table'), au(57.3, 'Ravi taps Remake', () => { const l = IT('chicken_dum_biryani', 'Karthik'); if (l) A.remake('hh', l.id); })] },
  { id: 'S36', tab: 'table', t: 60, dev: 'rahul', title: 'Forgotten naan, auto-nudge', phase: 'Next', cap: 'Cheese Naan passed the top of its range + 2 min: Ravi and the tandoor are nudged; Aarav\'s line says “taking longer than usual · Ravi has been reminded”. POS is back and round 3 syncs once.',
    check: 'auto-nudge · no red alarm · synced once', steps: [au(60, 'POS is back online: round 3 syncs to billing once', () => A.sim('posOnline', true)), yo(60.1, 'Look at Table → Aarav: Cheese Naan “taking longer than usual · Ravi has been reminded”', null, 'table'),
      au(60.6, 'Ravi finds it at the tandoor: Cheese Naan served; round 3 breads served', () => { const n = IT('cheese_naan', 'Aarav'); if (n) { A.stuck(n.id, false); serveIds([n.id]); } serveIds(cookingIds(i => i.round === 3)); })] },
  { id: 'S37', tab: 'table', t: 61, dev: 'rahul', title: 'Priya\'s phone dies', phase: 'MVP', cap: 'The order lives on the table. On Rahul\'s phone: Adding as → Someone else → “Are you one of these?” → Priya (idle 1 min) in 2 taps. Settings follow only if she says yes.',
    check: 'reclaimed in ≤2 taps · Rahul, Aarav, Priya on one phone · old phone cannot act', steps: [au(61, 'Priya\'s iPhone dies (5% battery)', () => A.power('priya', 'dead')), yo(62, 'Adding as → Someone else is using this phone → Priya → Yes (Kannada · Extra large)', () => { A.claim('rahul', PX('Priya')); const p = getState().s.persons[PX('Priya')]; if (p && p.prefs) devPatch('rahul', { lang: p.prefs.lang, size: p.prefs.size }); })] },
  { id: 'S38', t: 63, dev: 'karthik', title: 'Incognito rescan', phase: 'MVP', cap: 'No token: “Are you one of these? / I\'m new”. Rahul is active elsewhere, so claiming him needs approval. Karthik reclaims himself.',
    check: 'guard on active name · Welcome back, Karthik · nothing duplicated', steps: [
      au(61, 'Karthik closed his incognito tab to check the score', () => A.closeTab('karthik')),
      au(63, 'He rescans Table 12 (no token)', () => A.scan('karthik', 12)),
      yo(63.1, 'Tap Rahul (by mistake) → see the warning → Cancel; then tap Karthik', () => A.claim('karthik', PX('Karthik'))),
      yo(63.3, 'Ask → Water → For Vasanthi → Water jug', () => A.request('karthik', { kind: 'water', sub: 'jug', forPid: PX('Vasanthi') }), 'ask'),
      au(63.5, 'Ravi taps Seen', () => getState().s.requests.filter(q => q.kind === 'water' && q.status === 'asked').forEach(q => A.reqSeen('hh', q.id)))] },
  { id: 'S39', t: 64, dev: 'rahul', title: 'Show to Nani', phase: 'Next', cap: 'Priya turns the phone (Kannada, extra large) to Nani: her Jain dishes, and “Not for Nani: Veg Kolhapuri”. When Rahul takes it back, his own settings return.',
    check: 'Nani\'s view · not for · per-person settings', steps: [yo(64, 'Table → Nani → Show big', () => { ui('rahul').showTo = PX('Nani'); devPatch('rahul', { tab: 'table' }); }, 'table'), yo(64.5, 'Close; Adding as → Rahul → Yes (English · Normal)', () => { ui('rahul').showTo = null; A.setAdding('rahul', PX('Rahul')); devPatch('rahul', { lang: 'en', size: 1 }); })] },
  { id: 'S40', t: 69, dev: 'karthik', title: 'Remake served · request re-nudge', phase: 'Later', cap: 'Remade biryani: “Served ✓ (remake)”. The water jug, Seen 6 min ago, re-nudged Ravi once: “Ravi has been reminded” → Done.',
    check: 'Served ✓ (remake) · reminded once · Done', steps: [au(69, 'The remade biryani arrives: Served', () => serveIds(cookingIds(i => !!i.remakeOf))), yo(69.1, 'Look at Ask: “Water jug · Ravi has been reminded”', null, 'ask'), au(69.5, 'Busboy brings the jug: Done', () => getState().s.requests.filter(q => q.kind === 'water' && q.status !== 'done').forEach(q => A.reqDone('hh', q.id)))] },
  { id: 'S41', tab: 'table', t: 72, dev: 'rahul', title: 'Dessert round + fire the held sundae', phase: 'Next', cap: '“We\'re ready for dessert”. Round 4 + the held sundae (exactly 1) fire in one tap. Nana\'s kulfi: “No added sugar · contains milk sugars”.',
    check: 'Confirm + fire held · 1 sundae · honest sugar copy', steps: [
      yo(72, 'Adding as → Priya (No to her settings); Table → Desserts → “We\'re ready for dessert”; Kids\' Ice Cream Cup for Myra, note “strawberry”', () => { A.setAdding('rahul', PX('Priya')); A.request('rahul', { kind: 'ready_course', sub: 'desserts' }); sAdd('rahul', 'kids_ice_cream_cup', 'Myra', { note: 'strawberry' }); }),
      au(72.3, 'Murugan adds Gulab Jamun ×2 for the table; Ravi adds Kulfi (no added sugar) for Nana on HH', () => { sAdd('murugan', 'gulab_jamun', 'TABLE', { qty: 2 }); sAdd('hh', 'kulfi_no_sugar', 'Nana'); }),
      yo(73, 'Table → Send round 4', () => A.send('rahul', { holdMains: false }), 'table'),
      au(74, 'Ravi: Confirm + fire held dessert (1 tap)', () => A.confirm('hh', 4, {}, true)),
      au(79, 'Desserts served', () => serveIds(cookingIds(i => i.course === 'desserts')))] },
  { id: 'S42', t: 80, dev: 'rahul', title: 'The bill', phase: 'Next', cap: 'Items ₹7,060 · Starter Combo −₹120 · GST 5% ₹347 · MRP ₹60 no GST · service charge not added · Total ₹7,347. Readable at 200%.',
    check: 'Total ₹7,347 · no app fee · optional service charge', steps: [yo(80, 'Bill → Ask Ravi for the bill; Aa → Extra large for Nana', () => { A.request('rahul', { kind: 'bill' }); devPatch('rahul', { size: 2, tab: 'bill' }); }, 'bill'), au(80.3, 'Ravi taps Seen', () => getState().s.requests.filter(q => q.kind === 'bill' && q.status === 'asked').forEach(q => A.reqSeen('hh', q.id)))] },
  { id: 'S43', t: 81, dev: 'karthik', title: 'Service charge by choice · Karthik pays his lassis', phase: 'Later', cap: 'Rahul chooses 5% (labelled). Karthik pays by item: ₹360 + GST ₹18 = ₹378. Verified merchant. First try declined: “No money left your account”. Then paid.',
    check: '₹7,711 · ₹378 · Remaining ₹7,333', steps: [
      au(81, 'Rahul takes his phone back (Adding as: Rahul) and sets service charge 5%', () => { A.setAdding('rahul', PX('Rahul')); A.scSet('rahul', 5); }),
      au(81.05, '(The mock bank will decline the first attempt)', () => A.sim('payMode', 'fail_once')),
      yo(81.2, 'Bill → Pay for some items → Sweet Lassi for Karthik, Vasanthi, Murugan → ₹378 → Pay by UPI → declined → Try again', () => {
        const ids = ['Karthik', 'Vasanthi', 'Murugan'].map(n => IT('sweet_lassi', n)).filter(Boolean).map(i => i.id); const b = billOf(getState(), 'confirmed'); const amt = byItemAmount(b.sess, whenOf(now()), ids);
        payInApp('karthik', 'Karthik', amt, { kind: 'item', itemIds: ids, label: '3 Sweet Lassi' }, 'failed'); A.sim('payMode', 'success'); payInApp('karthik', 'Karthik', amt, { kind: 'item', itemIds: ids, label: '3 Sweet Lassi' }, 'success'); }, 'bill')] },
  { id: 'S44', t: 83, dev: 'pos', title: 'Counter mismatch → honour', phase: 'Next', cap: 'The POS missed the combo: ₹7,473 vs ₹7,347 (combo ₹120 + GST ₹6). Payment paused. Kumar honours the price shown at 8:15 in one tap. Phones never change.',
    check: 'exact difference · order history · honour', steps: [au(83, 'POS did not map the Starter Combo', () => A.sim('mapError', true)), yo(83.1, 'Look at the counter: payment paused with the exact difference', null), au(83.5, 'Kumar: Order history → Honour price shown to table', () => A.honour('mgr'))] },
  { id: 'S45', t: 84, dev: 'pos', title: 'Counter payment locks the bill', phase: 'Next', cap: 'Take payment locks in-app pay on every phone (“Murugan is paying at the counter”). Service charge removed on request. Due ₹6,969.',
    check: 'lock banner · ₹6,969', steps: [au(84, 'Lakshmi: Take payment at counter (Murugan)', () => A.payLock('pos', { channel: 'counter', amount: dueNow(), payer: 'Murugan', covers: { kind: 'rest' } })), au(84.2, 'Lakshmi: Remove service charge (guest request)', () => A.scRemove('pos'))] },
  { id: 'S46', t: 85, dev: 'rahul', title: 'Rahul tries to pay', phase: 'Later', cap: 'Blocked before any UPI app opens. The card is approved at the counter; every phone shows Paid with who, how and where. Balance ₹0.',
    check: 'blocked copy · Paid ✓ · ₹6,969 card · ₹378 UPI', steps: [yo(85, 'Bill → Pay everything left', () => { devPatch('rahul', { tab: 'bill' }); ui('rahul').sheet = { type: 'pay', step: 'screen', amount: dueNow(), covers: { kind: 'rest' } }; }, 'bill'), au(85.5, 'Card machine approved at the counter', () => { const s = getState().s; if (s.lock) { ui('rahul').sheet = null; A.payUpdate('pos', s.lock.id, { amount: dueNow(), method: 'card_machine' }); A.payResult('pos', s.lock.id, 'success'); } })] },
  { id: 'S47', t: 86, dev: 'rahul', title: 'Bill without a number · WhatsApp by choice', phase: 'Later', cap: 'Murugan\'s bill prints with no number. Priya asks for WhatsApp: separate consents, offers unticked. Staff see 98•••••210.',
    check: 'masked number · no number needed', steps: [au(86, 'Lakshmi prints the bill (no number)', () => { ui('pos').msg = 'Bill printed. No phone number on it.'; }), yo(86.2, 'Bill → Send to WhatsApp → 9876543210 → tick “Use my number only to send this bill” → Send', () => A.receipt('rahul', '9876543210', false), 'bill')] },
  { id: 'S47A-A', alt: 'S44', t: 84, dev: 'pos', title: 'Alt A: Rahul pays in the app first', phase: 'Later', cap: 'Rahul pays ₹6,969 by mock UPI before the counter. POS: “Paid in app by Rahul” · “Already paid · Balance ₹0”, Take payment disabled.',
    check: 'Already paid · Take payment disabled', steps: [au(84, 'Rahul chooses no service charge', () => A.scSet('rahul', null)), yo(84.2, 'On Rahul\'s phone: Pay everything left → Pay by UPI', () => payInApp('rahul', 'Rahul', dueNow()))] },
  { id: 'S47A-B', alt: 'S44', t: 84, dev: 'rahul', title: 'Alt B: card machine at the table', phase: 'Later', cap: '“Card machine coming to your table · Ravi.” The bill is locked “at the table”. Ravi\'s handheld links the payment. The card stays with the guest.',
    check: 'locked at the table · Paid', steps: [au(84, 'Rahul chooses no service charge', () => A.scSet('rahul', null)), yo(84.2, 'Bill → Or pay Ravi → Card machine to the table → Call Ravi', () => { const r = A.payLock('rahul', { channel: 'table', method: 'card_machine', amount: dueNow(), payer: 'Rahul', payerPid: PX('Rahul') }); if (r.ok) A.request('rahul', { kind: 'call', sub: 'pay_card_machine' }); }, 'bill'), au(85, 'Ravi brings the machine: Approved', () => { const s = getState().s; if (s.lock) A.payResult('hh', s.lock.id, 'success'); })] },
  { id: 'S47A-C', alt: 'S44', t: 84, dev: 'hh', title: 'Alt C: cash to Ravi', phase: 'Later', cap: 'Ravi enters ₹7,000 received: change ₹31. Phones: “Paid ✓ in cash to Ravi”.',
    check: 'change ₹31', steps: [au(84, 'Rahul chooses no service charge', () => A.scSet('rahul', null)), au(84.2, 'Rahul taps Pay Ravi → Cash', () => { const r = A.payLock('rahul', { channel: 'table', method: 'cash', amount: dueNow(), payer: 'Rahul', payerPid: PX('Rahul') }); if (r.ok) A.request('rahul', { kind: 'call', sub: 'pay_cash' }); hu().tab = 'pay'; }), yo(85, 'Handheld → Pay → Cash received ₹7000 → Confirm', () => { const s = getState().s; if (s.lock) A.payResult('hh', s.lock.id, 'success', { cashGiven: 700000, method: 'cash' }); })] },
  { id: 'S47A-D', alt: 'S44', t: 84, dev: 'rahul', title: 'Alt D: payment stuck pending', phase: 'Later', cap: 'No answer from the bank: after 60 s “Don\'t pay again…”. The bill stays locked; the counter shows “do not take payment”; at 2 min the manager is alerted.',
    check: 'Don\'t pay again · locked · MGR alert', steps: [au(84, 'Rahul chooses no service charge; the mock bank will not answer', () => { A.scSet('rahul', null); A.sim('payMode', 'pending'); }), yo(84.2, 'Bill → Pay everything left → Pay by UPI', () => { const r = A.payLock('rahul', { channel: 'app', method: 'upi', amount: dueNow(), payer: 'Rahul', payerPid: PX('Rahul') }); if (r.ok) { A.payResult('rahul', r.id, 'pending'); ui('rahul').sheet = { type: 'pay', step: 'screen', payId: r.id }; devPatch('rahul', { tab: 'bill' }); } }, 'bill'),
      yo(85.3, 'Look after 60 s: “We couldn\'t confirm your payment yet. Don\'t pay again…”; the counter says do not take payment', null), au(86.4, '2 min: Kumar is alerted; the bank confirms: Paid', () => { const p = getState().s.payments.find(x => x.status === 'pending'); if (p) A.payResult('mgr', p.id, 'success'); A.sim('payMode', 'success'); })] },
  { id: 'S48', tab: 'bill', t: 88, dev: 'rahul', title: 'Pack the rest · feedback', phase: 'Next', cap: 'Pack the rest is a tracked request. Feedback appears only after payment, 2 taps, skippable; the manager sees totals without names.',
    check: 'pack tracked · feedback after paid', steps: [yo(88, 'Ask → Pack the rest → Veg Kolhapuri; Bill → 😀 Easy · ★★★★★ → Done', () => { A.request('rahul', { kind: 'pack', menuId: 'veg_kolhapuri' }); A.feedback('rahul', { easy: '3', stars: 5, note: 'Ravi remembered Appa\'s phulka. Amma\'s Jain was perfect.' }); devPatch('rahul', { feedbackDone: true }); }, 'ask'),
      au(88.3, 'Karthik answers in 2 taps; Ravi: pack Seen → Done', () => { A.feedback('karthik', { easy: '3', stars: 5 }); devPatch('karthik', { feedbackDone: true }); getState().s.requests.filter(q => q.kind === 'pack').forEach(q => { A.reqSeen('hh', q.id); A.reqDone('hh', q.id); }); })] },
  { id: 'S49', t: 95, dev: 'hh', title: 'Clear the table', phase: 'MVP', cap: 'Clear in 2 taps (blocked if unpaid without a manager). Open phones get the closing card; a new scan shows the menu only, no names, items or bill.',
    check: 'session closed · menu only · labels deleted', steps: [au(95, 'Ravi: Clear table → Clear', () => A.clear('hh')), au(95.5, 'In the car park Karthik rescans the photo of the QR', () => A.scan('karthik', 12))] },
  { id: 'S50', t: 100, dev: 'rahul', title: 'Closing card', phase: 'Later', cap: '“Table 12 · 9 of you · 4 rounds · everyone ordered.” Nani\'s Jain dishes; Vasanthi\'s no-cashew. Opt-in “Save your table\'s usual on this phone”, no number.',
    check: 'closing card once · save on this phone', steps: [yo(100, 'Save on this phone', () => { const L = getState().lastClosing; if (L) devPatch('rahul', { usual: L.usual, closingSeen: L.sid }); })] },
];
const SCENE_IDX = {}; SCENES.forEach((s, i) => { SCENE_IDX[s.id] = i; });
let STORY = SS.get('ek2.story', { scene: -1, step: 0 });
function saveStory() { SS.set('ek2.story', STORY); scheduleRender(); }
function setSim(minutes) { setClock({ baseSim: T0 + Math.round(minutes * MIN), paused: true }); }
function runStep(step) {
  if (step.t != null) setSim(step.t);
  try { if (step.run) step.run(); } catch (e) { console.warn('story step', e); }
  serverTick();
}
function playScene() {
  const sc = SCENES[STORY.scene]; if (!sc) return;
  while (STORY.step < sc.steps.length && sc.steps[STORY.step].who !== 'you') { runStep(sc.steps[STORY.step]); STORY.step++; }
  if (STORY.step < sc.steps.length) { const y = sc.steps[STORY.step]; setSim(y.t); if (y.tab && DEV[sc.dev].kind === 'guest') devPatch(sc.dev, { tab: y.tab }); }
  else if (sc.tab && DEV[sc.dev].kind === 'guest') devPatch(sc.dev, { tab: sc.tab });
  saveStory();
}
function doMyTap() { const sc = SCENES[STORY.scene]; if (!sc) return; const st = sc.steps[STORY.step]; if (st && st.who === 'you') { runStep(st); STORY.step++; } playScene(); }
function skipMyTap() { const sc = SCENES[STORY.scene]; if (!sc) return; const st = sc.steps[STORY.step]; if (st && st.who === 'you') { if (st.t != null) setSim(st.t); serverTick(); STORY.step++; } playScene(); }
function runSceneFully(sc) { for (const st of sc.steps) runStep(st); }
function enterScene(i, replay) {
  const sc = SCENES[i]; if (!sc) return;
  if (replay) {
    resetAll(true);
    const base = sc.alt ? SCENE_IDX[sc.alt] + 1 : i;
    for (let k = 0; k < base; k++) if (!SCENES[k].alt) runSceneFully(SCENES[k]);
  }
  STORY = { scene: i, step: 0 }; setSim(sc.t);
  setPrimary(sc.dev);
  saveStory();
}
function nextScene() {
  const i = STORY.scene + 1; if (i >= SCENES.length) return;
  const cur = SCENES[STORY.scene]; const nx = SCENES[i];
  if (cur && STORY.step < cur.steps.length) { while (STORY.step < cur.steps.length) { runStep(cur.steps[STORY.step]); STORY.step++; } }
  enterScene(i, !!(nx.alt || (cur && cur.alt)));
}
function prevScene() { if (STORY.scene > 0) enterScene(STORY.scene - 1, true); }
function resetAll(storyMode) {
  LOG = []; IDS = new Set(); VERSION++; persistLog(); DEVS = {}; LS.set(K.devs, DEVS);
  for (const k of Object.keys(UI)) delete UI[k];
  CLOCK = { baseReal: Date.now(), baseSim: T0 - 4 * MIN, speed: 1, paused: !!storyMode }; LS.set(K.clock, CLOCK);
  bcPost({ k: 'reset' });
  if (storyMode) appendEvents([mkEv('sim.set', { key: 'autopilot', value: false }, { role: 'presenter', name: 'presenter' }, { at: T0 - 5 * MIN })]);
  STORY = { scene: -1, step: 0 }; SS.set('ek2.story', STORY);
}

/* ---- src/08_boot.js ---- */
/* ===== 08 presenter panel, rendering, event delegation, boot ===== */
let PRIMARY = 'priya', SECOND = null;
function parseHash() {
  const m = /#device-([a-z0-9]+)(?:\+([a-z0-9]+))?/.exec(location.hash || '');
  if (m && DEV[m[1]]) { PRIMARY = m[1]; SECOND = m[2] && DEV[m[2]] ? m[2] : null; }
}
function setPrimary(id, second) {
  PRIMARY = id; if (second !== undefined) SECOND = second;
  const h = '#device-' + PRIMARY + (SECOND ? '+' + SECOND : '');
  try { if (location.hash !== h) history.replaceState(history.state, '', h); } catch (e) { }
  scheduleRender();
}
function renderDevice(id) {
  const k = DEV[id].kind;
  try { return k === 'guest' ? renderGuest(id) : k === 'hh' ? renderHH() : k === 'mgr' ? renderMGR() : k === 'kds' ? renderKDS() : renderPOS(); }
  catch (e) { console.warn('render', id, e); return '<div class="g"><p class="banner bad">Something went wrong drawing this screen. Nothing is lost.</p></div>'; }
}
function frameClass(id) { const k = DEV[id].kind; return k === 'guest' ? 'phone' : k === 'hh' ? 'phone hhf' : k === 'mgr' ? 'phone mgrf' : 'tab'; }
/* ---------- presenter panel ---------- */
function renderPanel() {
  const st = getState(); const s = st.s; const nowMs = now(); const b = billOf(st, 'confirmed');
  const sc = SCENES[STORY.scene];
  let h = '<h2>Presenter</h2><p class="pmut">Ek Table v3 · demo only, no real money or orders</p>';
  h += '<div class="pclock"><b>' + fmtTime(nowMs, 'en') + '</b> <span>' + tPlus(nowMs) + ' · Fri 4 Dec</span><div class="pb">' +
    '<button data-a="x.pause" aria-pressed="' + !!CLOCK.paused + '">' + (CLOCK.paused ? '▶ Play' : '⏸ Pause') + '</button>' + [1, 10, 60].map(v => '<button data-a="x.speed" data-v="' + v + '" aria-pressed="' + (CLOCK.speed === v && !CLOCK.paused) + '">' + v + '×</button>').join('') + '<button data-a="x.plus" data-v="1">+1 min</button><button data-a="x.plus" data-v="5">+5 min</button></div></div>';
  h += '<h3>Show device</h3><div class="pb">' + DEVICES.map(d => '<button data-a="x.dev" data-v="' + d.id + '" aria-pressed="' + (PRIMARY === d.id) + '">' + esc(d.short) + '</button>').join('') + '</div>';
  h += '<label class="psel">Second screen <select data-a="x.second" data-f="__second"><option value="">None</option>' + DEVICES.filter(d => d.id !== PRIMARY).map(d => '<option value="' + d.id + '"' + (SECOND === d.id ? ' selected' : '') + '>' + esc(d.label) + '</option>').join('') + '</select></label>';
  // story
  h += '<h3>Story mode (SCREENPLAY S01–S50)</h3><label class="psel">Scene <select data-a="x.scene" data-f="__scene"><option value="-1">Free play</option>' + SCENES.map((x, i) => '<option value="' + i + '"' + (STORY.scene === i ? ' selected' : '') + '>' + esc(x.id + ' · ' + x.title) + '</option>').join('') + '</select></label>';
  if (sc) {
    const nextStep = sc.steps[STORY.step];
    h += '<div class="pcap"><p class="pk">' + esc(sc.id) + ' · ' + tPlus(T0 + sc.t * MIN) + ' · ' + esc(sc.phase) + ' · shows ' + esc(DEV[sc.dev].short) + '</p><h4>' + esc(sc.title) + '</h4><p>' + esc(sc.cap) + '</p><p class="pchk">Check: ' + esc(sc.check) + '</p>' +
      '<ol class="psteps">' + sc.steps.map((x, i) => '<li class="' + (i < STORY.step ? 'done' : i === STORY.step ? 'now' : '') + '"><span>' + (x.who === 'you' ? 'YOU' : 'AUTO') + '</span> ' + esc(x.cap) + '</li>').join('') + '</ol>' +
      (nextStep && nextStep.who === 'you' ? '<p class="pyou" role="status">Your turn on ' + esc(DEV[sc.dev].short) + ': ' + esc(nextStep.cap) + '</p>' : '') + '</div>';
    h += '<div class="pb"><button data-a="x.prev">◀ Prev</button>' + (nextStep && nextStep.who !== 'you' ? '<button class="pri" data-a="x.play">▶ Play scene</button>' : '') + (nextStep && nextStep.who === 'you' ? '<button class="pri" data-a="x.doit">Do it for me</button><button data-a="x.skip">I did it · continue</button>' : '') + '<button data-a="x.next">Next ▶</button></div>';
  } else h += '<div class="pb"><button class="pri" data-a="x.start">Start story at S01</button></div><p class="pmut">Story mode resets the table, pauses the clock and turns kitchen autopilot off. Each scene performs the other people\'s and staff actions; you tap the guest\'s own steps (or press “Do it for me”).</p>';
  // triggers
  const g = DEV[PRIMARY].kind === 'guest' ? PRIMARY : 'priya'; const gd = dev(g);
  h += '<h3>Failures and triggers</h3><div class="pb">' +
    '<button data-a="x.net" aria-pressed="' + (gd.online === false) + '">' + (gd.online === false ? 'Network back: ' : 'No signal: ') + esc(DEV[g].short) + '</button>' +
    '<button data-a="x.kill" aria-pressed="' + (gd.power === 'dead') + '">' + (gd.power === 'dead' ? 'Revive phone' : 'Kill phone') + ': ' + esc(DEV[g].short) + '</button>' +
    '<button data-a="x.closeTab">Close tab / incognito: ' + esc(DEV[g].short) + '</button>' +
    '<button data-a="x.sim" data-k="posOnline" aria-pressed="' + !st.sim.posOnline + '">POS ' + (st.sim.posOnline ? 'offline' : 'back online') + '</button>' +
    '<button data-a="x.sim" data-k="printerOnline" aria-pressed="' + !st.sim.printerOnline + '">Printer ' + (st.sim.printerOnline ? 'offline' : 'back online') + '</button>' +
    '<button data-a="x.sold" aria-pressed="' + !!st.sim.soldOut.chicken_lollipop + '">Sell out Chicken Lollipop</button>' +
    '<button data-a="x.price" aria-pressed="' + (st.sim.prices.paneer_tikka != null) + '">Price change: Paneer Tikka ₹340</button>' +
    '<button data-a="x.sim" data-k="waiterBusy" aria-pressed="' + !!st.sim.waiterBusy + '">Ravi busy at Table 9</button>' +
    '<button data-a="x.sim" data-k="autopilot" aria-pressed="' + !!st.sim.autopilot + '">Kitchen autopilot</button>' +
    '<button data-a="x.sim" data-k="mapError" aria-pressed="' + !!st.sim.mapError + '">POS combo mapping error</button>' +
    '<button data-a="x.tandoor">Tandoor +5</button><button data-a="x.late">Force a cooking line late</button><button data-a="x.wrong">Wrong dish served</button></div>' +
    '<p class="pmut">Mock payment result:</p><div class="pb">' + [['success', 'Success'], ['fail', 'Decline'], ['fail_once', 'Decline once'], ['pending', 'Pending']].map(([k, l]) => '<button data-a="x.pay" data-v="' + k + '" aria-pressed="' + (st.sim.payMode === k) + '">' + l + '</button>').join('') +
    (s.payments.some(p => p.status === 'pending') ? '<button data-a="x.settle" data-v="success">Bank: received</button><button data-a="x.settle" data-v="not">Bank: not received</button>' : '') + '</div>';
  // checks
  h += '<h3>Checks</h3><div class="pchecks"><div><span>Items</span><b>' + rs(b.items) + '</b></div><div><span>Offers</span><b>' + rs(-b.offers) + '</b></div><div><span>GST</span><b>' + rs(b.gst) + '</b></div><div><span>MRP</span><b>' + rs(b.mrp) + '</b></div><div><span>Service</span><b>' + rs(b.sc + b.scGst) + '</b></div><div><span>Total</span><b>' + rs(b.total) + '</b></div><div><span>Paid</span><b>' + rs(b.paid) + '</b></div><div><span>Due</span><b>' + rs(Math.max(0, b.due)) + '</b></div></div>' +
    '<p class="pmut">' + LOG.length + ' events · session ' + s.sid + ' · ' + s.status + ' · rounds ' + s.rounds.length + ' · tickets ' + s.tickets.length + '</p>';
  h += '<div class="pb"><button data-a="x.phase" aria-pressed="' + PHASE_ON + '">MVP / Next / Later labels</button><button data-a="x.reset">Reset everything</button><button data-a="x.newwin">Open this device in a new window</button></div>';
  return h;
}
const XA = {
  'x.pause': () => setClock({ paused: !CLOCK.paused }),
  'x.speed': (d, el) => setClock({ speed: +el.dataset.v, paused: false }),
  'x.plus': (d, el) => { setClock({ baseSim: now() + (+el.dataset.v) * MIN }); serverTick(); },
  'x.dev': (d, el) => { closePsheet(); setPrimary(el.dataset.v, SECOND === el.dataset.v ? null : SECOND); },
  'x.start': () => enterScene(0, true),
  'x.play': () => playScene(),
  'x.doit': () => doMyTap(),
  'x.skip': () => skipMyTap(),
  'x.next': () => nextScene(),
  'x.prev': () => prevScene(),
  'x.net': () => { const g = DEV[PRIMARY].kind === 'guest' ? PRIMARY : 'priya'; A.network(g, dev(g).online === false); },
  'x.kill': () => { const g = DEV[PRIMARY].kind === 'guest' ? PRIMARY : 'priya'; A.power(g, dev(g).power === 'dead' ? 'on' : 'dead'); },
  'x.closeTab': () => { const g = DEV[PRIMARY].kind === 'guest' ? PRIMARY : 'priya'; A.closeTab(g); },
  'x.sim': (d, el) => { const k = el.dataset.k; A.sim(k, !getState().sim[k]); },
  'x.sold': () => A.soldOut('chicken_lollipop', !getState().sim.soldOut.chicken_lollipop),
  'x.price': () => A.price('paneer_tikka', getState().sim.prices.paneer_tikka != null ? null : 340),
  'x.tandoor': () => A.delay('tandoor', 5),
  'x.late': () => { const it = liveItems(getState().s).find(i => i.status === 'cooking'); if (it) { A.stuck(it.id, true); setClock({ baseSim: it.startAt + (rangeOf(getState().s, it)[1] + 2.2) * MIN }); } },
  'x.wrong': () => { const it = liveItems(getState().s).filter(i => i.status === 'served' && !i.problem && !i.remakeOf).pop(); if (it) { const m = byId[it.menuId]; const came = MENU.items.find(x => x.cat === m.cat && x.id !== m.id && x.veg !== m.veg) || MENU.items.find(x => x.cat === m.cat && x.id !== m.id); A.problem('system', it.id, 'wrong', came && came.id); } },
  'x.pay': (d, el) => A.sim('payMode', el.dataset.v),
  'x.settle': (d, el) => { const p = getState().s.payments.find(x => x.status === 'pending'); if (p) { if (el.dataset.v === 'success') A.payResult('mgr', p.id, 'success'); else A.payCancel('mgr', p.id, true); } },
  'x.phase': () => { PHASE_ON = !PHASE_ON; SS.set('ek2.phase', PHASE_ON); scheduleRender(); },
  'x.reset': () => { resetAll(false); setPrimary('priya', null); },
  'x.newwin': () => { try { window.open(location.pathname + '#device-' + PRIMARY, '_blank', 'noopener'); } catch (e) { } },
};
/* ---------- render loop ---------- */
let RENDER_PENDING = false; const LAST = {};
function scheduleRender() { if (RENDER_PENDING) return; RENDER_PENDING = true; (window.requestAnimationFrame || setTimeout)(() => { RENDER_PENDING = false; renderAll(); }); }
function patchHTML(el, html, key) {
  if (LAST[key] === html && el.childElementCount) return;
  LAST[key] = html;
  const act = document.activeElement; let fkey = null, s0 = null, s1 = null;
  if (act && el.contains(act)) { fkey = act.dataset.f ? 'f:' + act.dataset.f : act.dataset.a ? 'a:' + act.dataset.a + ':' + (act.dataset.v || '') : null; try { s0 = act.selectionStart; s1 = act.selectionEnd; } catch (e) { } }
  const scrolls = {}; el.querySelectorAll('[data-scroll],.sheet,.s-sheet').forEach(x => { scrolls[(x.dataset.scroll || x.className)] = x.scrollTop; });
  el.innerHTML = html;
  el.querySelectorAll('[data-scroll],.sheet,.s-sheet').forEach(x => { const k = x.dataset.scroll || x.className; if (scrolls[k] != null) x.scrollTop = scrolls[k]; });
  if (fkey) {
    const sel = fkey.startsWith('f:') ? '[data-f="' + fkey.slice(2) + '"]' : '[data-a="' + fkey.split(':')[1] + '"]' + (fkey.split(':')[2] ? '[data-v="' + fkey.split(':').slice(2).join(':') + '"]' : '');
    let n = null; try { n = el.querySelector(sel); } catch (e) { }
    if (n) { try { n.focus({ preventScroll: true }); if (s0 != null && n.setSelectionRange) n.setSelectionRange(s0, s1); } catch (e) { } }
  }
}
function renderAll() {
  const frames = document.getElementById('frames'); if (!frames) return;
  const ids = [PRIMARY].concat(SECOND ? [SECOND] : []);
  // real text scaling: root rem follows the primary guest phone
  const g = ids.find(i => DEV[i].kind === 'guest');
  const size = g ? (dev(g).power === 'dead' ? 1 : dev(g).size || 1) : 1;
  document.documentElement.style.setProperty('--s', String(size));
  ids.forEach(id => { FRAME_ZOOM[id] = DEV[id].kind === 'guest' && dev(id).power !== 'dead' ? (dev(id).size || 1) / size : 1; });
  const lang = g ? dev(g).lang || 'en' : 'en'; document.documentElement.lang = lang;
  if (frames.dataset.ids !== ids.join(',')) { frames.dataset.ids = ids.join(','); frames.innerHTML = ids.map((id, i) => '<div class="slot" data-slot="' + i + '"><p class="flabel">' + esc(DEV[id].label) + '</p><div class="frame ' + frameClass(id) + '" data-dev="' + id + '" id="frame-' + i + '"></div></div>').join(''); for (const k in LAST) delete LAST[k]; }
  ids.forEach((id, i) => { const f = document.getElementById('frame-' + i); if (f) { f.className = 'frame ' + frameClass(id); patchHTML(f, renderDevice(id), 'f' + i + id); } });
  const p = document.getElementById('panel'); if (p) patchHTML(p, renderPanel(), 'panel');
  const ps = document.getElementById('psheetIn'); if (ps && document.getElementById('psheet').classList.contains('on')) patchHTML(ps, renderPanel(), 'psheet');
}
function closePsheet() { const p = document.getElementById('psheet'); if (p) p.classList.remove('on'); }
/* ---------- back button ---------- */
function pushBack(devId) { if (devId !== PRIMARY) return; try { history.pushState({ ek: Date.now() }, '', location.hash); } catch (e) { } }
window.addEventListener('popstate', () => {
  const d = PRIMARY; if (!DEV[d] || DEV[d].kind !== 'guest') return; const u = ui(d);
  if (u.sheet) { u.sheet = null; ttsStop(); }
  else if (u.showTo) u.showTo = null;
  else if ((dev(d).tab || 'menu') !== 'menu') devPatch(d, { tab: 'menu' });
  else if (getState().s.status === 'open') { toast(d, t('err.leave_confirm') + ' ' + t('reclaim.order_safe'), 6000); try { history.pushState({ ek: 1 }, '', location.hash); } catch (e) { } }
  scheduleRender();
});
/* ---------- event delegation ---------- */
const HANDLERS = { g: GA, h: HA, m: MA, k: KA, p: PA, x: XA };
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return;
  if (el.tagName === 'SELECT') return;
  const a = el.dataset.a; const fr = el.closest('[data-dev]'); const devId = fr ? fr.dataset.dev : PRIMARY;
  const fn = (HANDLERS[a.split('.')[0]] || {})[a]; if (!fn) return;
  if (el.tagName === 'SUMMARY' || el.tagName === 'A') ev.preventDefault();
  try { fn(devId, el, ev); } catch (e) { console.warn('action', a, e); }
  scheduleRender();
});
function onField(ev) {
  const el = ev.target; if (!el || !el.dataset) return;
  if (el.tagName === 'SELECT' && el.dataset.a) { const a = el.dataset.a; if (a === 'x.second') setPrimary(PRIMARY, el.value || null); if (a === 'x.scene') { const i = +el.value; if (i >= 0) enterScene(i, true); else { STORY = { scene: -1, step: 0 }; saveStory(); } } return; }
  const f = el.dataset.f; if (!f) return;
  const fr = el.closest('[data-dev]'); const devId = fr ? fr.dataset.dev : PRIMARY;
  const u = ui(devId); const v = el.type === 'checkbox' ? el.checked : el.value;
  if (f === 'q') u.q = v; else u.form[f] = v;
  if (el.dataset.live || el.type === 'checkbox' || el.tagName === 'SELECT' || ev.type === 'change' || /^(name|number|wa|cash|pcash|payAmt|pname|fbNote|eqN|kidExit|newPerson)$/.test(f)) scheduleRender();
}
document.addEventListener('input', onField);
document.addEventListener('change', onField);
// press-and-hold to leave kid mode (with a tap alternative in the sheet)
let HOLD_T = null;
document.addEventListener('pointerdown', ev => { const el = ev.target.closest('[data-hold]'); if (!el) return; const fr = el.closest('[data-dev]'); const d = fr ? fr.dataset.dev : PRIMARY; HOLD_T = setTimeout(() => { HOLD_T = null; GA['g.kidHold'](d); }, 1000); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => document.addEventListener(t, () => { if (HOLD_T) { clearTimeout(HOLD_T); HOLD_T = null; } }));
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { const u = UI[PRIMARY]; if (u && (u.sheet || u.showTo)) { u.sheet = null; u.showTo = null; scheduleRender(); } const h = UI.hh; if (h && h.sheet) { h.sheet = null; scheduleRender(); } closePsheet(); } });
/* ---------- cross-tab sync ---------- */
function onSync(msg) {
  if (!msg) return;
  if (msg.k === 'ev') { mergeIn(msg.evts || []); }
  else if (msg.k === 'devs') { DEVS = LS.get(K.devs, DEVS) || {}; }
  else if (msg.k === 'clock') { CLOCK = LS.get(K.clock, CLOCK); }
  else if (msg.k === 'reset') { loadLog(); DEVS = LS.get(K.devs, {}) || {}; CLOCK = LS.get(K.clock, CLOCK); for (const k of Object.keys(UI)) delete UI[k]; STORY = SS.get('ek2.story', STORY); }
  scheduleRender();
}
if (BC) BC.onmessage = e => onSync(e.data);
window.addEventListener('storage', e => {
  if (e.key === K.log) { mergeIn(LS.get(K.log, [])); scheduleRender(); }
  else if (e.key === K.devs) { DEVS = LS.get(K.devs, {}) || {}; scheduleRender(); }
  else if (e.key === K.clock) { CLOCK = LS.get(K.clock, CLOCK); scheduleRender(); }
});
/* ---------- boot ---------- */
function boot() {
  loadLog(); parseHash(); PHASE_ON = !!SS.get('ek2.phase', false);
  const fab = document.getElementById('fab'); const ps = document.getElementById('psheet');
  if (fab) fab.addEventListener('click', () => { ps.classList.toggle('on'); LAST.psheet = null; scheduleRender(); });
  if (ps) ps.addEventListener('click', e => { if (e.target === ps) closePsheet(); });
  window.addEventListener('hashchange', () => { parseHash(); scheduleRender(); });
  renderAll();
  setInterval(() => { serverTick(); scheduleRender(); }, 700);
  setInterval(() => { for (const id in UI) { const t2 = UI[id].toast; if (t2 && t2.until < Date.now()) { UI[id].toast = null; scheduleRender(); } } }, 500);
  try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { }); } catch (e) { }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
// Debug handle for automated tests and curious presenters (read-mostly; not used by the app itself).
try { window.EK_DEBUG = { getState, billOf, A, doAdd, SCENES, enterScene, playScene, doMyTap, skipMyTap, nextScene, resetAll, setPrimary, now, setClock, dev, people, splitByPerson, splitPerson, whenOf, byItemAmount, alerts, viewState, STORY: () => STORY, serverTick, devPatch }; } catch (e) { }

})();
