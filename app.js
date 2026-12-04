/* Ek Table v4 — guest app. One shared order for the whole table.
   Simple, self-explanatory prototype: Join → Menu → Our table → Track → Bill.
   Everything runs in this browser (no server); "Rahul" and "Ravi" are simulated. */
(function () {
'use strict';
const D = window.EK_DATA.menu;
const MENU = D.items;
const BY = Object.fromEntries(MENU.map(m => [m.id, m]));
const COMBOS = D.combos || [];
const GST = D.settings.gstRate || 0.05;
const MIN = 60000;
const KEY = 'ektable-v4';
const CATS = ['starters', 'mains', 'breads', 'rice', 'drinks', 'cold_drinks', 'desserts', 'kids'];
const LATER = new Set(['mains', 'breads', 'rice', 'desserts']);

/* ---------------- text ---------------- */
const TX = {
  en: {
    table: 'Table 12', join_t: 'Order together, phone or not', join_s: 'Everyone at the table adds to one shared order. No app, no OTP, no phone number.',
    your_name: 'Your name', join: 'Join the table', name_ph: 'e.g. Priya',
    tab_menu: 'Menu', tab_table: 'Our table', tab_track: 'Track', tab_bill: 'Bill',
    search: 'Search dishes', veg_only: 'Veg only', jain_only: 'Jain', add: 'Add', added: 'Added',
    cat_starters: 'Starters', cat_mains: 'Mains', cat_breads: 'Breads', cat_rice: 'Rice', cat_drinks: 'Drinks', cat_cold_drinks: 'Cold drinks', cat_desserts: 'Desserts', cat_kids: 'Kids',
    for_whom: 'Who is this for?', you: 'You', for_table: 'For the table', add_person: 'Someone without a phone',
    qty: 'How many', portion: 'Portion', full: 'Full', half: 'Half', spice: 'Spice', mild: 'Mild', medium: 'Medium', hot: 'Spicy',
    note: 'Note for the kitchen (optional)', note_ph: 'e.g. no onion', add_btn: 'Add to our table',
    people: 'People at the table', has_phone: 'own phone', no_phone: 'added by family',
    empty_cart: 'Nothing added yet. Open the Menu and tap Add.', go_menu: 'Open the menu',
    not_sent: 'Not sent yet', send: 'Send to Ravi', hold: 'Bring mains and desserts later. We’ll tell Ravi when we’re ready.',
    send_note: 'Ravi, your waiter, checks the order with you before it goes to the kitchen.',
    sent_ok: 'Sent. Ravi is checking your order.', confirmed_ok: 'Ravi confirmed round',
    track_empty: 'Once you send an order, you can follow every dish here, from the kitchen to your table.',
    st_waiting: 'Waiting for Ravi', st_confirmed: 'Confirmed by Ravi', st_kitchen: 'In the kitchen', st_way: 'On its way', st_served: 'Served', st_held: 'Held until you’re ready',
    round: 'Round', ready_mains: 'We’re ready for mains', all_served: 'All served', arriving: 'Arriving', any_min: 'Any minute now', mins: 'min', in_: 'in', took: 'took',
    late: 'is taking a little longer than usual. Ravi knows; no need to chase.',
    ask: 'Need something?', req_water: 'Water', req_plates: 'Extra plates', req_tissue: 'Tissues', req_ravi: 'Call Ravi', req_asked: 'Asked', req_seen: 'Ravi has seen it', req_done: 'Done',
    bill_empty: 'Your bill builds up here as Ravi confirms each round.', subtotal: 'Food and drinks', saved: 'Combo saving', gst: 'GST 5%', sc: 'Service charge', sc_note: 'Optional. Nothing is added unless you choose.', none: 'None',
    roundoff: 'Round off', total: 'Total to pay', mrp_note: 'Bottled drinks are billed at printed price (no extra GST).', who_had: 'Who had what', share_incl: 'Amounts include their part of tax and savings.', share_note: 'Shared dishes are split equally.',
    pay_how: 'How would you like to pay?', pay_table: 'Pay Ravi at the table', pay_table_s: 'Card or UPI on his machine', pay_counter: 'Pay at the counter', pay_counter_s: 'Cash, card or UPI', pay_upi: 'UPI from this phone', pay_upi_s: 'Demo only: no real money',
    pay_wait: 'Ravi has been told. He’ll bring the bill.', paid: 'Paid. Thank you for dining with us!', fb: 'How was ordering together today?', fb_thanks: 'Thanks for telling us.',
    menu_lang: 'Language', menu_text: 'Text size', normal: 'Normal', large: 'Large', menu_guide: 'How it works', menu_waiter: 'See Ravi’s screen', menu_reset: 'Start over', menu_close: 'Close',
    g1t: 'Everyone orders, phone or not', g1s: 'Add dishes for yourself, for the table, or for Nani and the kids. Their food needs go with every dish.',
    g2t: 'Ravi checks, the kitchen gets one ticket', g2s: 'Send when you’re ready. Ravi, your waiter, confirms it with you. Nothing is typed twice.',
    g3t: 'Know when your food is coming', g3s: 'Follow every dish like a delivery app: in the kitchen, on its way, served. No chasing.',
    next: 'Next', start: 'Start ordering', skip: 'Skip',
    joined: 'joined from his own phone', added_by: 'added by', table_word: 'Table', not_for: 'Not for', jain_ok: 'Jain', contains: 'Contains', sugar_free: 'Sugar-free', kid: 'Kids',
    needs: 'Food needs', n_jain: 'Jain', n_diab: 'Diabetic', n_cashew: 'Cashew allergy', n_nuts: 'Nut allergy', n_dairy: 'No dairy', n_kid: 'Child (mild, comes first)', save: 'Save',
    warn_conflict: 'Check before adding', add_anyway: 'Add anyway', jain_alt: 'Jain choices',
    demo_clock: 'Demo clock runs 10× faster', live: 'Live', tap_track: 'Tap to follow',
    waiter_title: 'Ravi’s handheld · Table 12', waiter_confirm: 'Confirm round', waiter_readback: 'I read this back to the table', waiter_none: 'Nothing waiting. New rounds appear here.', waiter_auto: 'Ravi confirms on his own after a few seconds',
    eta_check: 'Ravi is checking', eta_check_s: 'usually under 2 min', back: 'Back', remove: 'Remove', edit_needs: 'Food needs', you_suffix: '(you)', people_n: 'people', items_n: 'items',
  },
  hi: {
    table: 'टेबल 12', join_t: 'साथ मिलकर ऑर्डर करें, फ़ोन हो या न हो', join_s: 'टेबल पर सब एक ही ऑर्डर में जोड़ते हैं। न ऐप, न OTP, न फ़ोन नंबर।',
    your_name: 'आपका नाम', join: 'टेबल से जुड़ें', name_ph: 'जैसे प्रिया',
    tab_menu: 'मेन्यू', tab_table: 'हमारी टेबल', tab_track: 'ट्रैक', tab_bill: 'बिल',
    search: 'व्यंजन खोजें', veg_only: 'सिर्फ़ शाकाहारी', jain_only: 'जैन', add: 'जोड़ें', added: 'जुड़ गया',
    cat_starters: 'स्टार्टर', cat_mains: 'मेन कोर्स', cat_breads: 'रोटी', cat_rice: 'चावल', cat_drinks: 'पेय', cat_cold_drinks: 'ठंडे पेय', cat_desserts: 'मिठाई', cat_kids: 'बच्चों के लिए',
    for_whom: 'यह किसके लिए है?', you: 'आप', for_table: 'पूरी टेबल के लिए', add_person: 'जिनके पास फ़ोन नहीं',
    qty: 'कितने', portion: 'मात्रा', full: 'फ़ुल', half: 'हाफ़', spice: 'तीखापन', mild: 'कम', medium: 'मध्यम', hot: 'तीखा',
    note: 'किचन के लिए नोट (वैकल्पिक)', note_ph: 'जैसे बिना प्याज़', add_btn: 'टेबल में जोड़ें',
    people: 'टेबल पर लोग', has_phone: 'अपना फ़ोन', no_phone: 'परिवार ने जोड़ा',
    empty_cart: 'अभी कुछ नहीं जोड़ा। मेन्यू खोलें और जोड़ें दबाएँ।', go_menu: 'मेन्यू खोलें',
    not_sent: 'अभी नहीं भेजा', send: 'रवि को भेजें', hold: 'मेन कोर्स और मिठाई बाद में लाएँ। तैयार होने पर हम रवि को बताएँगे।',
    send_note: 'आपका वेटर रवि किचन भेजने से पहले आपके साथ ऑर्डर जाँचता है।',
    sent_ok: 'भेज दिया। रवि आपका ऑर्डर देख रहे हैं।', confirmed_ok: 'रवि ने पुष्टि की राउंड',
    track_empty: 'ऑर्डर भेजने के बाद हर व्यंजन को किचन से टेबल तक यहाँ देखें।',
    st_waiting: 'रवि की पुष्टि का इंतज़ार', st_confirmed: 'रवि ने पुष्टि की', st_kitchen: 'किचन में', st_way: 'आ रहा है', st_served: 'परोसा गया', st_held: 'आपके कहने तक रुका है',
    round: 'राउंड', ready_mains: 'अब मेन कोर्स लाएँ', all_served: 'सब परोसा गया', arriving: 'आने का समय', any_min: 'बस आने ही वाला है', mins: 'मिनट', in_: '', took: 'लगे',
    late: 'में थोड़ा ज़्यादा समय लग रहा है। रवि को पता है, पूछने की ज़रूरत नहीं।',
    ask: 'कुछ चाहिए?', req_water: 'पानी', req_plates: 'और प्लेट', req_tissue: 'टिशू', req_ravi: 'रवि को बुलाएँ', req_asked: 'माँगा', req_seen: 'रवि ने देख लिया', req_done: 'हो गया',
    bill_empty: 'रवि हर राउंड की पुष्टि करेंगे, बिल यहाँ बनता जाएगा।', subtotal: 'खाना और पेय', saved: 'कॉम्बो बचत', gst: 'GST 5%', sc: 'सर्विस चार्ज', sc_note: 'वैकल्पिक। आप न चुनें तो कुछ नहीं जुड़ता।', none: 'नहीं',
    roundoff: 'राउंड ऑफ़', total: 'कुल देय', mrp_note: 'बोतलबंद पेय छपी कीमत पर (अलग GST नहीं)।', who_had: 'किसने क्या लिया', share_incl: 'राशि में टैक्स और बचत का हिस्सा शामिल है।', share_note: 'साझा व्यंजन बराबर बँटे।',
    pay_how: 'भुगतान कैसे करेंगे?', pay_table: 'टेबल पर रवि को दें', pay_table_s: 'उनकी मशीन पर कार्ड या UPI', pay_counter: 'काउंटर पर दें', pay_counter_s: 'नकद, कार्ड या UPI', pay_upi: 'इस फ़ोन से UPI', pay_upi_s: 'सिर्फ़ डेमो: असली पैसे नहीं',
    pay_wait: 'रवि को बता दिया है। वे बिल लाएँगे।', paid: 'भुगतान हो गया। धन्यवाद!', fb: 'आज साथ ऑर्डर करना कैसा लगा?', fb_thanks: 'बताने के लिए धन्यवाद।',
    menu_lang: 'भाषा', menu_text: 'अक्षर का आकार', normal: 'सामान्य', large: 'बड़ा', menu_guide: 'यह कैसे काम करता है', menu_waiter: 'रवि की स्क्रीन देखें', menu_reset: 'फिर से शुरू', menu_close: 'बंद करें',
    g1t: 'सब ऑर्डर करें, फ़ोन हो या न हो', g1s: 'अपने लिए, पूरी टेबल के लिए, या नानी और बच्चों के लिए जोड़ें। उनकी खान-पान की ज़रूरतें हर व्यंजन के साथ जाती हैं।',
    g2t: 'रवि जाँचते हैं, किचन को एक ही टिकट', g2s: 'तैयार हों तो भेजें। वेटर रवि आपके साथ पुष्टि करते हैं। कुछ भी दोबारा टाइप नहीं होता।',
    g3t: 'जानिए खाना कब आएगा', g3s: 'हर व्यंजन को डिलीवरी ऐप की तरह देखें: किचन में, आ रहा है, परोसा गया।',
    next: 'आगे', start: 'ऑर्डर शुरू करें', skip: 'छोड़ें',
    joined: 'अपने फ़ोन से जुड़े', added_by: 'जोड़ा', table_word: 'टेबल', not_for: 'इनके लिए नहीं', jain_ok: 'जैन', contains: 'इसमें है', sugar_free: 'शुगर-फ़्री', kid: 'बच्चे',
    needs: 'खान-पान', n_jain: 'जैन', n_diab: 'डायबिटीज़', n_cashew: 'काजू से एलर्जी', n_nuts: 'मेवे से एलर्जी', n_dairy: 'डेयरी नहीं', n_kid: 'बच्चा (कम तीखा, पहले)', save: 'सहेजें',
    warn_conflict: 'जोड़ने से पहले देखें', add_anyway: 'फिर भी जोड़ें', jain_alt: 'जैन विकल्प',
    demo_clock: 'डेमो घड़ी 10 गुना तेज़', live: 'लाइव', tap_track: 'देखने के लिए दबाएँ',
    waiter_title: 'रवि का हैंडहेल्ड · टेबल 12', waiter_confirm: 'राउंड की पुष्टि करें', waiter_readback: 'मैंने टेबल को पढ़कर सुनाया', waiter_none: 'कुछ बाकी नहीं। नए राउंड यहाँ दिखेंगे।', waiter_auto: 'रवि कुछ सेकंड में खुद पुष्टि करते हैं',
    eta_check: 'रवि जाँच रहे हैं', eta_check_s: 'आमतौर पर 2 मिनट से कम', back: 'वापस', remove: 'हटाएँ', edit_needs: 'खान-पान', you_suffix: '(आप)', people_n: 'लोग', items_n: 'आइटम',
  },
};
const LANGS = [['en', 'English'], ['hi', 'हिंदी']];

/* ---------------- state ---------------- */
const fresh = () => ({
  v: 4, lang: 'en', big: false, guided: false, me: null,
  people: [], cart: [], rounds: [], reqs: [], seq: 1,
  clock: { realStart: Date.now(), simStart: Date.parse('2026-12-05T19:30:00+05:30'), speed: 10 },
  sc: 0, pay: null, paidAt: null, paidHow: null, fb: null, rahulDone: false, autoConfirm: true, manual: false, waiterLive: false, counterLive: false, theme: 'auto',
});
let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); if (S.v !== 4) S = fresh(); } catch (e) { S = fresh(); }
const ROLES = ['guest', 'waiter', 'kitchen', 'counter'];
const UI = { role: ROLES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'guest', tab: 'menu', cat: 'all', q: '', veg: false, jain: false, sheet: null, toast: null, menu: false, guide: 0, waiter: false };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
const t = k => (TX[S.lang] && TX[S.lang][k]) || TX.en[k] || k;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => S.clock.simStart + (Date.now() - S.clock.realStart) * S.clock.speed;
const uid = () => 'x' + (S.seq++);
const rs = n => '₹' + Math.round(n).toLocaleString('en-IN');
const hhmm = ms => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
const dname = m => (m.names && m.names[S.lang]) || m.name;
const person = id => S.people.find(p => p.id === id);
const pname = id => id === 'TABLE' ? t('for_table') : id === S.me ? t('you') : (person(id) || {}).name || '';

/* ---------------- food needs ---------------- */
function conflicts(m, p) {
  if (!p || !p.needs) return [];
  const out = [], n = p.needs;
  if (n.jain && !m.jainOk) out.push(t('n_jain'));
  if (n.diab && /sundae|gulab|ice_cream|sweet_lassi|rose_milk|mango|coke|thums/.test(m.id)) out.push(t('n_diab'));
  if (n.cashew && (m.allergens || []).includes('cashew')) out.push(t('n_cashew'));
  if (n.nuts && ((m.allergens || []).includes('nuts') || (m.allergens || []).includes('cashew'))) out.push(t('n_nuts'));
  if (n.dairy && (m.allergens || []).includes('dairy')) out.push(t('n_dairy'));
  return out;
}
const notForList = m => S.people.filter(p => conflicts(m, p).length).map(p => p.name);

/* ---------------- kitchen timing ---------------- */
function cookMin(m) { const [lo, hi] = m.prep; return m.id === 'paneer_tikka' ? hi + 3 : Math.round(lo + (hi - lo) * 0.55); }
function itemState(it, r, tm) {
  if (!r.confirmedAt) return { k: 'waiting' };
  if (it.held && !it.fireAt) return { k: 'held' };
  const m = BY[it.dish]; const start = it.startedAt || it.fireAt + 1 * MIN; const ready = it.readyAt || start + cookMin(m) * MIN; const served = it.servedAt || ready + 1.5 * MIN;
  const lo = start + m.prep[0] * MIN + 1.5 * MIN, hi = start + m.prep[1] * MIN + 1.5 * MIN;
  if (it.servedAt) return { k: 'served', at: it.servedAt };
  if (S.manual) {
    if (it.readyAt) return { k: 'way', lo, hi, readyAt: it.readyAt };
    return { k: 'kitchen', lo, hi, start, cooking: !!it.startedAt, late: tm > start + m.prep[1] * MIN };
  }
  if (tm < start) return { k: 'kitchen', lo, hi, start };
  if (tm < ready) return { k: 'kitchen', lo, hi, start, late: tm > start + m.prep[1] * MIN };
  if (tm < served) return { k: 'way', lo, hi };
  return { k: 'served', at: served };
}
function roundSummary(r, tm) {
  const st = r.items.map(it => itemState(it, r, tm));
  const live = st.filter(s => s.k !== 'held');
  let stage = 0;
  if (r.confirmedAt) stage = 1;
  if (live.some(s => ['kitchen', 'way', 'served'].includes(s.k))) stage = 2;
  if (live.some(s => s.k === 'way' || s.k === 'served')) stage = 3;
  if (live.length && live.every(s => s.k === 'served')) stage = 4;
  const open = live.filter(s => s.k === 'kitchen' || s.k === 'way');
  const lo = open.length ? Math.max(...open.map(s => s.lo)) : null, hi = open.length ? Math.max(...open.map(s => s.hi)) : null;
  const doneAt = stage === 4 ? Math.max(...live.map(s => s.at)) : null;
  const t0 = r.sentAt, end = doneAt || hi || tm + 15 * MIN;
  const pct = stage === 4 ? 100 : Math.max(5, Math.min(95, 100 * (tm - t0) / Math.max(1, end - t0)));
  return { st, stage, lo, hi, doneAt, pct, held: st.filter(s => s.k === 'held').length, late: open.some(s => s.late), lateItems: r.items.filter((it, i) => st[i].late) };
}

/* ---------------- bill ---------------- */
function bill() {
  const items = []; S.rounds.filter(r => r.confirmedAt).forEach(r => r.items.forEach(it => items.push(it)));
  let food = 0, mrp = 0; const unit = it => (it.half && BY[it.dish].half ? BY[it.dish].half : BY[it.dish].price);
  items.forEach(it => { const v = unit(it) * it.qty; if (BY[it.dish].mrp) mrp += v; else food += v; });
  // combos: count full-portion units, apply best savings greedily
  const pool = {}; items.forEach(it => { if (!it.half && !BY[it.dish].mrp) pool[it.dish] = (pool[it.dish] || 0) + it.qty; });
  const applied = [];
  const value = c => c.type === 'fixed_price' ? c.components.reduce((a, k) => a + Math.min(...k.ids.map(i => BY[i].price)) * k.qty, 0) - c.price : (c.amountOff || 0);
  COMBOS.slice().sort((a, b) => value(b) - value(a)).forEach(c => {
    for (let guard = 0; guard < 20; guard++) {
      const pick = []; let ok = true;
      for (const k of c.components) { const id = k.ids.find(i => (pool[i] || 0) >= k.qty); if (!id) { ok = false; break; } pick.push([id, k.qty]); }
      if (!ok) break;
      let save = c.type === 'fixed_price' ? pick.reduce((a, [i, q]) => a + BY[i].price * q, 0) - c.price : (c.amountOff || 0);
      if (save <= 0) break;
      pick.forEach(([i, q]) => pool[i] -= q); applied.push({ name: c.name, save });
    }
  });
  const saved = applied.reduce((a, c) => a + c.save, 0);
  const base = food - saved; const sc = base * (S.sc / 100); const gst = (base + sc) * GST;
  const raw = base + sc + gst + mrp; const total = Math.round(raw);
  // who had what (before tax), table dishes split equally
  const share = {}; S.people.forEach(p => share[p.id] = 0);
  items.forEach(it => { const v = unit(it) * it.qty; if (it.for === 'TABLE') S.people.forEach(p => share[p.id] += v / S.people.length); else share[it.for] = (share[it.for] || 0) + v; });
  const gross = food + mrp; if (gross) Object.keys(share).forEach(k => share[k] = share[k] * total / gross);
  return { items, food, mrp, applied, saved, sc, gst, roundoff: total - raw, total, share };
}

/* ---------------- actions ---------------- */
function toast(msg) { UI.toast = msg; renderToast(); clearTimeout(toast.h); toast.h = setTimeout(() => { UI.toast = null; renderToast(); }, 3200); }
function join(name) {
  name = (name || '').trim().slice(0, 24); if (!name) return;
  const id = 'p' + uid(); S.people.push({ id, name, phone: true, needs: {} }); S.me = id; save(); render();
  setTimeout(rahulJoins, 6000);
}
function rahulJoins() {
  if (S.rahulDone || !S.me || UI.role !== 'guest') return; S.rahulDone = true;
  const id = 'p' + uid(); S.people.push({ id, name: 'Rahul', phone: true, needs: {} });
  S.cart.push({ uid: uid(), dish: 'butter_naan', for: 'TABLE', qty: 2, by: id });
  save(); render(); toast('Rahul ' + t('joined'));
}
function addItem(o) { S.cart.push(Object.assign({ uid: uid(), by: S.me }, o)); save(); }
function send(hold) {
  if (!S.cart.length) return;
  const r = { n: S.rounds.length + 1, sentAt: now(), sentBy: S.me, items: S.cart.map(c => Object.assign({}, c, { held: hold && LATER.has(BY[c.dish].cat) })), confirmedAt: null };
  S.rounds.push(r); S.cart = []; save(); UI.tab = 'track'; render(); toast(t('sent_ok'));
  if (S.autoConfirm && !S.waiterLive) setTimeout(() => { if (!S.waiterLive) confirmRound(r.n); }, 4000);
}
function confirmRound(n) {
  const r = S.rounds.find(x => x.n === n); if (!r || r.confirmedAt) return;
  r.confirmedAt = now(); r.items.forEach(it => { if (!it.held) it.fireAt = r.confirmedAt; }); save(); render(); toast(t('confirmed_ok') + ' ' + n);
}
function fireHeld() { const tm = now(); S.rounds.forEach(r => r.items.forEach(it => { if (it.held && !it.fireAt && r.confirmedAt) it.fireAt = tm; })); save(); render(); }
function request(k) { S.reqs.push({ k, at: now() }); save(); render(); }
function reqState(q, tm) { if (q.doneAt) return 'req_done'; if (q.seenAt) return 'req_seen'; if (S.waiterLive) return 'req_asked'; const m = (tm - q.at) / MIN; return m < 1 ? 'req_asked' : m < 4 ? 'req_seen' : 'req_done'; }
function pay(how) { S.pay = how; save(); render(); if (!S.counterLive) setTimeout(() => { if (!S.paidAt) { S.paidAt = now(); S.paidHow = how; save(); render(); } }, 3500); }
function reset() { const lang = S.lang, big = S.big, theme = S.theme; S = fresh(); S.lang = lang; S.big = big; S.theme = theme; S.guided = true; save(); UI.tab = 'menu'; UI.menu = false; UI.sheet = null; render(); }

/* ---------------- icons ---------------- */
const IC = {
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>', table: '<circle cx="12" cy="12" r="5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
  track: '<path d="M4 17l5-5 4 4 7-7"/><path d="M15 9h5v5"/>', bill: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  check: '<path d="M5 12l5 5 9-10"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.01"/>',
};
const ic = (k, c) => '<svg class="i ' + (c || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>';
const vegMark = m => '<span class="vm ' + (m.veg ? 'veg' : 'nv') + '" title="' + (m.veg ? 'Veg' : 'Non-veg') + '"><i></i></span>';

/* ---------------- views ---------------- */
function vJoin() {
  return '<div class="join"><div class="brand"><span class="logo"></span><div><b>Swaad Family Kitchen</b><small>Indiranagar · ' + t('table') + '</small></div></div>' +
    '<h1>' + t('join_t') + '</h1><p class="lead">' + t('join_s') + '</p>' +
    '<form data-form="join"><label class="lbl" for="nm">' + t('your_name') + '</label><input id="nm" class="input" name="nm" autocomplete="given-name" maxlength="24" placeholder="' + t('name_ph') + '" required>' +
    '<button class="btn pri" type="submit">' + t('join') + '</button></form>' + langRow() + '</div>';
}
function langRow() { return '<div class="langs">' + LANGS.map(([k, n]) => '<button class="chip' + (S.lang === k ? ' on' : '') + '" data-act="lang" data-v="' + k + '">' + n + '</button>').join('') + '</div>'; }

function vMenu() {
  const q = UI.q.trim().toLowerCase();
  let list = MENU.filter(m => (UI.cat === 'all' || m.cat === UI.cat) && (!UI.veg || m.veg) && (!UI.jain || m.jainOk) && (!q || (m.name + ' ' + Object.values(m.names || {}).join(' ')).toLowerCase().includes(q)));
  let h = '<div class="search">' + ic('search') + '<input class="input" data-in="q" type="search" placeholder="' + t('search') + '" value="' + esc(UI.q) + '" aria-label="' + t('search') + '"></div>';
  h += '<div class="chips scroll">' + ['all'].concat(CATS).map(c => '<button class="chip' + (UI.cat === c ? ' on' : '') + '" data-act="cat" data-v="' + c + '">' + (c === 'all' ? 'All' : t('cat_' + c)) + '</button>').join('') + '</div>';
  h += '<div class="chips"><button class="chip sm' + (UI.veg ? ' on' : '') + '" data-act="veg">' + vegMark({ veg: true }) + t('veg_only') + '</button><button class="chip sm' + (UI.jain ? ' on' : '') + '" data-act="jain">' + t('jain_only') + '</button></div>';
  if (!list.length) h += '<p class="muted pad">No dishes match.</p>';
  const groups = UI.cat === 'all' && !q ? CATS.map(c => [c, list.filter(m => m.cat === c)]).filter(g => g[1].length) : [[null, list]];
  groups.forEach(([c, ms]) => {
    if (c) h += '<h2 class="sec">' + t('cat_' + c) + '</h2>';
    h += ms.map(dishCard).join('');
  });
  return h;
}
function dishCard(m) {
  const inCart = S.cart.filter(c => c.dish === m.id).reduce((a, c) => a + c.qty, 0);
  const tags = [];
  if (m.jainOk) tags.push('<span class="tag ok">' + t('jain_ok') + '</span>');
  if (m.spicy >= 2) tags.push('<span class="tag">' + '🌶'.repeat(Math.min(3, m.spicy)) + '</span>');
  (m.allergens || []).filter(a => a === 'cashew' || a === 'nuts').forEach(a => tags.push('<span class="tag warn">' + t('contains') + ' ' + a + '</span>'));
  if (m.kid) tags.push('<span class="tag">' + t('kid') + '</span>');
  const nf = notForList(m);
  return '<article class="dish">' + dishArt(m) + '<div class="dbody"><div class="dname">' + vegMark(m) + '<h3>' + esc(dname(m)) + '</h3></div>' +
    (m.desc ? '<p class="desc">' + esc(m.desc) + '</p>' : '') + '<div class="tags">' + tags.join('') + '</div>' +
    (nf.length ? '<p class="nf">' + ic('warn') + t('not_for') + ' ' + esc(nf.join(', ')) + '</p>' : '') +
    '<div class="drow"><b class="price">' + rs(m.price) + (m.half ? ' <small>· ' + t('half') + ' ' + rs(m.half) + '</small>' : '') + '</b>' +
    '<button class="addb" data-act="add" data-v="' + m.id + '">' + (inCart ? '✓ ' + inCart : t('add')) + '</button></div></div></article>';
}

function vTable() {
  let h = '<h2 class="sec first">' + t('people') + ' <small>· ' + S.people.length + '</small></h2><div class="people">';
  h += S.people.map(p => '<button class="pp" data-act="person" data-v="' + p.id + '"><span class="av">' + esc(p.name[0] || '?') + '</span><span><b>' + esc(p.name) + (p.id === S.me ? ' ' + t('you_suffix') : '') + '</b><small>' + (p.phone ? t('has_phone') : t('no_phone')) + needsText(p) + '</small></span></button>').join('');
  h += '<button class="pp add" data-act="newperson"><span class="av">' + ic('plus') + '</span><span><b>' + t('add_person') + '</b><small>Nani, Nana, kids…</small></span></button></div>';
  h += '<h2 class="sec">' + t('not_sent') + '</h2>';
  if (!S.cart.length) return h + '<div class="empty"><p>' + t('empty_cart') + '</p><button class="btn sec" data-act="tab" data-v="menu">' + t('go_menu') + '</button></div>' + sentSummary();
  const groups = {}; S.cart.forEach(c => (groups[c.for] = groups[c.for] || []).push(c));
  const order = ['TABLE'].concat(S.people.map(p => p.id)).filter(k => groups[k]);
  order.forEach(k => {
    h += '<div class="grp"><h3>' + esc(pname(k)) + '</h3>';
    groups[k].forEach(c => {
      const m = BY[c.dish]; const p = person(c.for); const cf = p ? conflicts(m, p) : []; const nf = k === 'TABLE' ? notForList(m) : [];
      h += '<div class="li">' + vegMark(m) + '<div class="lb"><b>' + esc(dname(m)) + (c.half ? ' · ' + t('half') : '') + '</b><small>' + [c.spice, c.note].filter(Boolean).map(esc).join(' · ') + (c.by !== S.me ? (c.spice || c.note ? ' · ' : '') + t('added_by') + ' ' + esc(pname(c.by)) : '') + '</small>' +
        (cf.length ? '<span class="nf">' + ic('warn') + esc(cf.join(', ')) + '</span>' : '') + (nf.length ? '<span class="nf">' + ic('warn') + t('not_for') + ' ' + esc(nf.join(', ')) + '</span>' : '') + '</div>' +
        '<div class="step"><button data-act="dec" data-v="' + c.uid + '" aria-label="Less">' + ic('minus') + '</button><b>' + c.qty + '</b><button data-act="inc" data-v="' + c.uid + '" aria-label="More">' + ic('plus') + '</button></div></div>';
    });
    h += '</div>';
  });
  const later = S.cart.some(c => LATER.has(BY[c.dish].cat)) && S.cart.some(c => !LATER.has(BY[c.dish].cat));
  const est = S.cart.reduce((a, c) => a + (c.half && BY[c.dish].half ? BY[c.dish].half : BY[c.dish].price) * c.qty, 0);
  h += '<div class="sendbox">' + (later ? '<label class="tick"><input type="checkbox" id="hold" checked> <span>' + t('hold') + '</span></label>' : '') +
    '<button class="btn pri" data-act="send">' + t('send') + ' · ' + S.cart.reduce((a, c) => a + c.qty, 0) + ' ' + t('items_n') + ' · ' + rs(est) + '</button><p class="muted small">' + t('send_note') + '</p></div>';
  return h + sentSummary();
}
function needsText(p) { const n = p.needs || {}; const a = []; if (n.jain) a.push(t('n_jain')); if (n.diab) a.push(t('n_diab')); if (n.cashew) a.push(t('n_cashew')); if (n.nuts) a.push(t('n_nuts')); if (n.dairy) a.push(t('n_dairy')); if (n.kid) a.push(t('kid')); return a.length ? ' · ' + esc(a.join(', ')) : ''; }
function sentSummary() { if (!S.rounds.length) return ''; return '<button class="linkcard" data-act="tab" data-v="track">' + ic('track') + '<span>' + S.rounds.length + ' ' + t('round') + (S.rounds.length > 1 ? 's' : '') + ' · ' + t('tap_track') + '</span>' + ic('chev') + '</button>'; }

const STAGES = ['st_waiting', 'st_confirmed', 'st_kitchen', 'st_way', 'st_served'];
function vTrack() {
  const tm = Math.floor(now() / MIN) * MIN; // whole minutes: the page changes calmly, not every second
  if (!S.rounds.length) return '<div class="empty big">' + ic('track', 'xl') + '<p>' + t('track_empty') + '</p><button class="btn sec" data-act="tab" data-v="menu">' + t('go_menu') + '</button></div>' + vAsk(tm);
  let h = '<p class="clocknote">' + ic('clock') + hhmm(tm) + ' · ' + t('demo_clock') + '</p>';
  S.rounds.slice().reverse().forEach(r => {
    const k = roundSummary(r, tm);
    const head = k.stage === 4 ? t('all_served') : t(STAGES[k.stage]);
    let eta;
    if (k.stage === 4) eta = '<b>' + hhmm(k.doneAt) + '</b><small>' + t('took') + ' ' + Math.round((k.doneAt - r.sentAt) / MIN) + ' ' + t('mins') + '</small>';
    else if (!k.hi) eta = '<b>' + (k.stage === 0 ? t('eta_check') : t('st_confirmed')) + '</b><small>' + (k.stage === 0 ? t('eta_check_s') : t('round') + ' ' + r.n) + '</small>';
    else if (tm >= k.lo) eta = '<b>' + t('any_min') + '</b><small>' + t('arriving') + '</small>';
    else eta = '<b>' + hhmm(k.lo) + '–' + hhmm(k.hi) + '</b><small>' + t('in_') + ' ' + Math.round((k.lo - tm) / MIN) + '–' + Math.round((k.hi - tm) / MIN) + ' ' + t('mins') + '</small>';
    h += '<section class="trk' + (k.stage === 4 ? ' done' : '') + (k.late ? ' late' : '') + '"><div class="trk-h"><div><small>' + t('round') + ' ' + r.n + ' · ' + r.items.reduce((a, i) => a + i.qty, 0) + ' ' + t('items_n') + '</small><h3>' + head + '</h3></div><div class="eta">' + eta + '</div></div>';
    h += '<div class="bar"><i style="width:' + k.pct.toFixed(0) + '%"></i></div><ol class="steps">' + [0, 1, 2, 3, 4].map(i => '<li class="' + (i < k.stage || k.stage === 4 ? 'd' : i === k.stage ? 'n' : '') + '">' + t(STAGES[i]) + '</li>').join('') + '</ol>';
    if (k.late) h += '<p class="why">' + ic('clock') + esc(k.lateItems.map(i => dname(BY[i.dish])).join(', ')) + ' ' + t('late') + '</p>';
    h += '<ul class="its">' + r.items.map((it, i) => { const s = k.st[i]; const m = BY[it.dish]; let pill;
      if (s.k === 'served') pill = '<span class="pill ok">' + t('st_served') + ' ' + hhmm(s.at) + '</span>';
      else if (s.k === 'way') pill = '<span class="pill go">' + t('st_way') + '</span>';
      else if (s.k === 'held') pill = '<span class="pill hold">' + t('st_held') + '</span>';
      else if (s.k === 'waiting') pill = '<span class="pill">' + t('st_waiting') + '</span>';
      else pill = '<span class="pill' + (s.late ? ' late' : '') + '">' + (tm >= s.lo ? t('any_min') : Math.max(1, Math.round((s.lo - tm) / MIN)) + '–' + Math.max(2, Math.round((s.hi - tm) / MIN)) + ' ' + t('mins')) + '</span>';
      return '<li><span>' + (it.qty > 1 ? it.qty + '× ' : '') + esc(dname(m)) + ' <small>' + esc(pname(it.for)) + '</small></span>' + pill + '</li>'; }).join('') + '</ul>';
    if (k.held && r.confirmedAt) h += '<button class="btn pri" data-act="fire">' + t('ready_mains') + '</button>';
    h += '</section>';
  });
  return h + vAsk(tm);
}
function vAsk(tm) {
  let h = '<h2 class="sec">' + t('ask') + '</h2><div class="reqs">' + [['req_water', 'drop'], ['req_plates', 'plate'], ['req_tissue', 'tissue'], ['req_ravi', 'hand']].map(([k, e]) => '<button class="req" data-act="req" data-v="' + k + '">' + ic(e) + t(k) + '</button>').join('') + '</div>';
  if (S.reqs.length) h += '<ul class="reqlist">' + S.reqs.slice().reverse().slice(0, 4).map(q => { const st = reqState(q, tm); return '<li><span>' + t(q.k) + '</span><span class="pill ' + (st === 'req_done' ? 'ok' : st === 'req_seen' ? 'go' : '') + '">' + t(st) + '</span></li>'; }).join('') + '</ul>';
  return h;
}

function vBill() {
  const b = bill();
  if (!b.items.length) return '<div class="empty big">' + ic('bill', 'xl') + '<p>' + t('bill_empty') + '</p></div>';
  if (S.paidAt) return '<div class="done-card">' + ic('check', 'xl') + '<h2>' + t('paid') + '</h2><p class="big-total">' + rs(b.total) + '</p>' +
    '<p>' + t('fb') + '</p><div class="chips center">' + ['😞', '😐', '🙂', '😍'].map((e, i) => '<button class="chip emo' + (S.fb === i ? ' on' : '') + '" data-act="fb" data-v="' + i + '">' + e + '</button>').join('') + '</div>' + (S.fb != null ? '<p class="muted">' + t('fb_thanks') + '</p>' : '') +
    '<button class="btn sec" data-act="reset">' + t('menu_reset') + '</button></div>';
  let h = '<div class="totalcard"><small>' + t('total') + '</small><b>' + rs(b.total) + '</b></div><div class="lines">';
  const row = (a, v, c) => '<div class="bl' + (c ? ' ' + c : '') + '"><span>' + a + '</span><b>' + v + '</b></div>';
  h += row(t('subtotal'), rs(b.food + b.mrp));
  b.applied.forEach(c => h += row(esc(c.name), '−' + rs(c.save), 'save'));
  h += '<div class="bl"><span>' + t('sc') + '<small>' + t('sc_note') + '</small></span><span class="seg">' + [0, 5, 10].map(v => '<button class="' + (S.sc === v ? 'on' : '') + '" data-act="sc" data-v="' + v + '">' + (v ? v + '%' : t('none')) + '</button>').join('') + '</span></div>';
  if (b.sc) h += row(t('sc') + ' ' + S.sc + '%', rs(b.sc));
  h += row(t('gst'), rs(b.gst)) + (Math.abs(b.roundoff) >= 0.01 ? row(t('roundoff'), (b.roundoff < 0 ? '−' : '') + '₹' + Math.abs(b.roundoff).toFixed(2)) : '') + row(t('total'), rs(b.total), 'tot') + '</div>';
  if (b.mrp) h += '<p class="muted small">' + t('mrp_note') + '</p>';
  h += '<details class="who"><summary>' + t('who_had') + '</summary>' + S.people.map(p => '<div class="bl"><span>' + esc(p.name) + (p.id === S.me ? ' ' + t('you_suffix') : '') + '</span><b>' + rs(b.share[p.id] || 0) + '</b></div>').join('') + '<p class="muted small">' + t('share_note') + ' ' + t('share_incl') + '</p></details>';
  h += '<h2 class="sec">' + t('pay_how') + '</h2>';
  if (S.pay) return h + '<div class="note">' + ic('clock') + t('pay_wait') + '</div>';
  h += [['table', 'pay_table'], ['counter', 'pay_counter'], ['upi', 'pay_upi']].map(([k, l]) => '<button class="paybtn" data-act="pay" data-v="' + k + '"><span><b>' + t(l) + '</b><small>' + t(l + '_s') + '</small></span>' + ic('chev') + '</button>').join('');
  return h;
}

/* ---------------- sheets ---------------- */
function sAdd(id) {
  const m = BY[id]; const sh = UI.sheet; const f = sh.f;
  const who = [[S.me, t('you')]].concat(S.people.filter(p => p.id !== S.me).map(p => [p.id, p.name]), [['TABLE', t('for_table')]]);
  const target = person(f.for); const cf = target ? conflicts(m, target) : []; const nf = f.for === 'TABLE' ? notForList(m) : [];
  let h = '<div class="sh-top">' + dishArt(m, 'art lg') + '<div><div class="dname">' + vegMark(m) + '<h2>' + esc(dname(m)) + '</h2></div><p class="desc">' + esc(m.desc || '') + '</p></div></div>';
  h += '<p class="lbl">' + t('for_whom') + '</p><div class="chips">' + who.map(([k, n]) => '<button class="chip' + (f.for === k ? ' on' : '') + '" data-act="f-for" data-v="' + k + '">' + esc(n) + '</button>').join('') + '<button class="chip dash" data-act="newperson">' + ic('plus') + t('add_person') + '</button></div>';
  if (cf.length || nf.length) {
    h += '<div class="warnbox">' + ic('warn') + '<div><b>' + t('warn_conflict') + '</b><p>' + (cf.length ? esc(pname(f.for)) + ': ' + esc(cf.join(', ')) : t('not_for') + ' ' + esc(nf.join(', '))) + '</p>';
    if (target && target.needs && target.needs.jain && !m.jainOk) { const alts = MENU.filter(x => x.cat === m.cat && x.jainOk).slice(0, 3); if (alts.length) h += '<p class="small">' + t('jain_alt') + ': ' + alts.map(a => '<button class="linkb" data-act="swap" data-v="' + a.id + '">' + esc(dname(a)) + '</button>').join(' · ') + '</p>'; }
    h += '</div></div>';
  }
  if (m.half) h += '<p class="lbl">' + t('portion') + '</p><div class="seg wide">' + [[false, t('full') + ' ' + rs(m.price)], [true, t('half') + ' ' + rs(m.half)]].map(([v, l]) => '<button class="' + (!!f.half === v ? 'on' : '') + '" data-act="f-half" data-v="' + (v ? 1 : 0) + '">' + l + '</button>').join('') + '</div>';
  if (m.spicy > 0) h += '<p class="lbl">' + t('spice') + '</p><div class="seg wide">' + ['mild', 'medium', 'hot'].map(v => '<button class="' + (f.spice === v ? 'on' : '') + '" data-act="f-spice" data-v="' + v + '">' + t(v) + '</button>').join('') + '</div>';
  h += '<p class="lbl">' + t('qty') + '</p><div class="step big"><button data-act="f-dec" aria-label="Less">' + ic('minus') + '</button><b>' + f.qty + '</b><button data-act="f-inc" aria-label="More">' + ic('plus') + '</button></div>';
  h += '<label class="lbl" for="fnote">' + t('note') + '</label><input id="fnote" class="input" data-in="note" maxlength="60" placeholder="' + t('note_ph') + '" value="' + esc(f.note || '') + '">';
  const price = (f.half ? m.half : m.price) * f.qty;
  h += '<button class="btn pri" data-act="f-add">' + (cf.length ? t('add_anyway') : t('add_btn')) + ' · ' + rs(price) + '</button>';
  return h;
}
function sPerson(pid) {
  const p = pid ? person(pid) : null; const n = UI.sheet.n;
  let h = '<h2>' + (p ? esc(p.name) : t('add_person')) + '</h2>';
  if (!p) h += '<label class="lbl" for="pn">' + t('your_name').replace(/Your |आपका /, '') + '</label><input id="pn" class="input" data-in="pname" maxlength="20" placeholder="Nani" value="' + esc(UI.sheet.name || '') + '">';
  h += '<p class="lbl">' + t('needs') + '</p><div class="chips">' + [['jain', 'n_jain'], ['diab', 'n_diab'], ['cashew', 'n_cashew'], ['nuts', 'n_nuts'], ['dairy', 'n_dairy'], ['kid', 'n_kid']].map(([k, l]) => '<button class="chip' + (n[k] ? ' on' : '') + '" data-act="need" data-v="' + k + '">' + t(l) + '</button>').join('') + '</div>';
  h += '<button class="btn pri" data-act="psave">' + t('save') + '</button>';
  if (p && p.id !== S.me && !S.rounds.some(r => r.items.some(i => i.for === p.id)) && !S.cart.some(c => c.for === p.id)) h += '<button class="btn ghost" data-act="premove" data-v="' + p.id + '">' + t('remove') + '</button>';
  return h;
}
function sMore() {
  return '<h2>Ek Table</h2><p class="lbl">' + t('menu_lang') + '</p>' + langRow() +
    '<p class="lbl">' + t('menu_text') + '</p><div class="seg wide"><button class="' + (!S.big ? 'on' : '') + '" data-act="big" data-v="0">' + t('normal') + '</button><button class="' + (S.big ? 'on' : '') + '" data-act="big" data-v="1">' + t('large') + '</button></div>' +
    '<button class="row" data-act="guide">' + ic('user') + t('menu_guide') + ic('chev', 'ch') + '</button>' +
    '<p class="lbl">Theme</p><div class="seg wide">' + [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => '<button class="' + (S.theme === k ? 'on' : '') + '" data-act="theme" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
    '<p class="muted small">Dish photos: WordPress Photo Directory contributors (CC0). Other dishes are illustrations. Sample restaurant, menu and prices.</p>' + '<button class="row danger" data-act="reset">' + ic('x') + t('menu_reset') + '</button>';
}
function vGuide() {
  const i = UI.guide - 1; const steps = [['g1t', 'g1s', 'people'], ['g2t', 'g2s', 'bell'], ['g3t', 'g3s', 'track']];
  const [a, b, e] = steps[i];
  return '<div class="guide" role="dialog" aria-modal="true" aria-label="' + t('menu_guide') + '"><div class="gcard"><div class="gemo">' + e + '</div><h2>' + t(a) + '</h2><p>' + t(b) + '</p><div class="dots">' + steps.map((_, k) => '<i class="' + (k === i ? 'on' : '') + '"></i>').join('') + '</div>' +
    '<button class="btn pri" data-act="gnext">' + (i < 2 ? t('next') : t('start')) + '</button>' + (i < 2 ? '<button class="btn ghost" data-act="gskip">' + t('skip') + '</button>' : '') + '</div></div>';
}
function vWaiter() {
  const pend = S.rounds.filter(r => !r.confirmedAt);
  let h = '<div class="waiter"><header><button class="iconb" data-act="waiter-x" aria-label="' + t('back') + '">' + ic('x') + '</button><b>' + t('waiter_title') + '</b></header><div class="wbody">';
  h += '<div class="wpeople">' + S.people.map(p => '<span>' + esc(p.name) + needsText(p) + '</span>').join('') + '</div>';
  if (!pend.length) h += '<p class="wmut">' + t('waiter_none') + '</p>';
  pend.forEach(r => {
    const risky = r.items.some(it => { const p = person(it.for); return (p && conflicts(BY[it.dish], p).length) || (it.for === 'TABLE' && notForList(BY[it.dish]).length) || S.people.some(p => p.needs && (p.needs.cashew || p.needs.jain)); });
    h += '<div class="wcard"><h3>' + t('round') + ' ' + r.n + '</h3>' + r.items.map(it => { const m = BY[it.dish]; const p = person(it.for); const cf = p ? conflicts(m, p) : []; return '<div class="wl"><b>' + it.qty + '× ' + esc(m.name) + '</b> <span>' + esc(pname(it.for)) + (it.spice ? ' · ' + esc(it.spice) : '') + (it.note ? ' · ' + esc(it.note) : '') + (it.held ? ' · LATER' : '') + '</span>' + (cf.length ? '<em>⚠ ' + esc(cf.join(', ')) + '</em>' : '') + '</div>'; }).join('') +
      (risky ? '<label class="tick w"><input type="checkbox" id="rb' + r.n + '"> ' + t('waiter_readback') + '</label>' : '') + '<button class="btn pri" data-act="wconfirm" data-v="' + r.n + '" data-rb="' + (risky ? 1 : 0) + '">' + t('waiter_confirm') + '</button></div>';
  });
  h += '<label class="tick w"><input type="checkbox" data-act="auto"' + (S.autoConfirm ? ' checked' : '') + '> ' + t('waiter_auto') + '</label></div></div>';
  return h;
}

/* ---------------- staff views: waiter, kitchen, counter/manager ---------------- */
function findItem(id) { for (const r of S.rounds) for (const it of r.items) if (it.uid === id) return it; return null; }
function goManual() { // kitchen takes control: freeze what demo timing has already done
  if (S.manual) return; const tm = now();
  S.rounds.forEach(r => r.items.forEach(it => { const s = itemState(it, r, tm); if (s.k === 'served' && !it.servedAt) it.servedAt = s.at; else if (s.k === 'way' && !it.readyAt) { it.readyAt = tm; it.startedAt = it.startedAt || s.lo; } else if (s.k === 'kitchen' && s.start && tm >= s.start && !it.startedAt) it.startedAt = s.start; }));
  S.manual = true;
}
const ROLE_LBL = { guest: 'Guest', waiter: 'Waiter', kitchen: 'Kitchen', counter: 'Counter' };
function roleBar() {
  return '<nav class="rolebar" aria-label="Switch view"><span>View</span>' + ROLES.map(r => '<button data-act="role" data-v="' + r + '"' + (UI.role === r ? ' aria-current="true"' : '') + '>' + ic(r === 'guest' ? 'user' : r === 'waiter' ? 'bell' : r === 'kitchen' ? 'flame' : 'bill') + '<span>' + ROLE_LBL[r] + '</span></button>').join('') +
    '<a class="newtab" href="#' + UI.role + '" target="_blank" rel="noopener" title="Open this view in a new tab" aria-label="Open this view in a new tab">' + ic('ext') + '</a></nav>';
}
function flagsFor(it) {
  const m = BY[it.dish]; const out = []; const p = person(it.for);
  if (p && p.needs) { if (p.needs.jain) out.push('JAIN'); if (p.needs.cashew) out.push('NO CASHEW'); if (p.needs.nuts) out.push('NO NUTS'); if (p.needs.dairy) out.push('NO DAIRY'); if (p.needs.diab) out.push('NO SUGAR'); if (p.needs.kid) out.push('KID · MILD'); }
  if (it.for === 'TABLE') S.people.forEach(q => { const c = conflicts(m, q); if (c.length) out.push('NOT FOR ' + q.name.toUpperCase() + ' (' + c.join(', ').toUpperCase() + ')'); });
  return out;
}
function staffHead(title, sub) { return '<header class="shead"><div><b>' + title + '</b><small>' + sub + '</small></div><span class="sclock">' + ic('clock') + hhmm(now()) + '</span></header>'; }
function noGuest() { return '<div class="empty big">' + ic('user', 'xl') + '<p>No guests at Table 12 yet. Open the <b>Guest</b> view, join the table and send an order.</p><button class="btn sec" data-act="role" data-v="guest">Open Guest view</button></div>'; }

function vRoleWaiter() {
  const tm = now(); let h = staffHead('Ravi · Waiter', 'Section B · Tables 10–14');
  h += '<div class="sbody">';
  if (!S.me) return h + noGuest() + '</div>';
  const pend = S.rounds.filter(r => !r.confirmedAt);
  const ready = []; S.rounds.forEach(r => r.items.forEach((it, i) => { const s = itemState(it, r, tm); if (s.k === 'way') ready.push([r, it]); }));
  const reqs = S.reqs.filter(q => reqState(q, tm) !== 'req_done');
  h += '<div class="kpis"><div><b>' + pend.length + '</b><small>To confirm</small></div><div><b>' + ready.length + '</b><small>Ready to serve</small></div><div><b>' + reqs.length + '</b><small>Requests</small></div></div>';
  h += '<h2 class="sec">Table 12 · ' + S.people.length + ' guests</h2><div class="wpeople">' + S.people.map(p => '<span>' + esc(p.name) + (p.phone ? '' : ' · no phone') + needsText(p) + '</span>').join('') + '</div>';
  h += '<h2 class="sec">To confirm</h2>';
  if (!pend.length) h += '<p class="muted">Nothing waiting. New rounds from the table appear here.</p>';
  pend.forEach(r => {
    const risky = r.items.some(it => flagsFor(it).length);
    h += '<div class="scard hi"><div class="scard-h"><b>Table 12 · Round ' + r.n + '</b><small>sent ' + Math.max(0, Math.round((tm - r.sentAt) / MIN)) + ' min ago by ' + esc(pname(r.sentBy)) + '</small></div>' +
      r.items.map(it => '<div class="wl"><b>' + it.qty + '× ' + esc(BY[it.dish].name) + (it.half ? ' (half)' : '') + '</b> <span>' + esc(pname(it.for)) + (it.spice ? ' · ' + esc(it.spice) : '') + (it.note ? ' · “' + esc(it.note) + '”' : '') + (it.held ? ' · <i>later</i>' : '') + '</span>' + (flagsFor(it).length ? '<em>' + flagsFor(it).map(esc).join(' · ') + '</em>' : '') + '</div>').join('') +
      (risky ? '<label class="tick"><input type="checkbox" id="rb' + r.n + '" data-rb="' + r.n + '"' + (UI.rb && UI.rb[r.n] ? ' checked' : '') + '> I read the flagged dishes back to the table</label>' : '') +
      '<button class="btn pri" data-act="wconfirm" data-v="' + r.n + '" data-rb="' + (risky ? 1 : 0) + '">' + ic('check') + 'Confirm round ' + r.n + ' · send to kitchen</button></div>';
  });
  h += '<h2 class="sec">Ready to serve</h2>';
  if (!ready.length) h += '<p class="muted">Nothing ready yet.</p>';
  ready.forEach(([r, it]) => h += '<div class="srow"><span><b>' + it.qty + '× ' + esc(BY[it.dish].name) + '</b><small>Table 12 · for ' + esc(pname(it.for)) + '</small></span><button class="btn pri sm" data-act="served" data-v="' + it.uid + '">Served</button></div>');
  h += '<h2 class="sec">Requests</h2>';
  if (!reqs.length) h += '<p class="muted">No open requests.</p>';
  reqs.forEach((q, i) => { const st = reqState(q, tm); h += '<div class="srow"><span><b>' + t(q.k) + '</b><small>Table 12 · ' + Math.max(0, Math.round((tm - q.at) / MIN)) + ' min ago</small></span><button class="btn sec sm" data-act="rq" data-v="' + S.reqs.indexOf(q) + '">' + (st === 'req_asked' ? 'On my way' : 'Done') + '</button></div>'; });
  return h + '</div>';
}

function vRoleKitchen() {
  const tm = now(); let h = staffHead('Kitchen display', 'Swaad Family Kitchen · all stations');
  h += '<div class="sbody kds">';
  if (!S.me) return h + noGuest() + '</div>';
  h += '<p class="note small">' + ic('flame') + (S.manual ? 'Cooks control the tickets: tap Start, then Ready. Guests see each change live.' : 'Running on demo timing. Tap any Start or Ready button to take control.') + '</p>';
  const tickets = S.rounds.filter(r => r.confirmedAt);
  if (!tickets.length) h += '<p class="muted">No tickets yet. A ticket appears when the waiter confirms a round.</p>';
  h += '<div class="tickets">';
  tickets.slice().reverse().forEach(r => {
    const rows = r.items.map(it => { const s = itemState(it, r, tm); return [it, s]; });
    const open = rows.filter(([it, s]) => s.k === 'kitchen' || s.k === 'held');
    const age = Math.round((tm - r.confirmedAt) / MIN);
    h += '<section class="ticket' + (open.some(([, s]) => s.late) ? ' late' : '') + (open.length ? '' : ' done') + '"><header><b>T12 · R' + r.n + '</b><span>' + age + ' min</span></header>';
    rows.forEach(([it, s]) => {
      const m = BY[it.dish]; const fl = flagsFor(it);
      let ctl;
      if (s.k === 'held') ctl = '<span class="kst hold">HELD · fire on guest’s word</span>';
      else if (s.k === 'kitchen') ctl = (S.manual && s.cooking ? '<span class="kst">Cooking' + (s.late ? ' · LATE' : '') + '</span><button class="kb go" data-act="kready" data-v="' + it.uid + '">Ready</button>' : '<button class="kb" data-act="kstart" data-v="' + it.uid + '">Start</button><button class="kb go" data-act="kready" data-v="' + it.uid + '">Ready</button>');
      else if (s.k === 'way') ctl = '<span class="kst ok">Ready · waiter</span>';
      else ctl = '<span class="kst ok">Served</span>';
      h += '<div class="kl' + (s.k === 'served' || s.k === 'way' ? ' dim' : '') + '"><div><b>' + it.qty + '× ' + esc(m.name) + (it.half ? ' (H)' : '') + '</b><small>' + esc(m.station.toUpperCase()) + ' · ' + esc(pname(it.for)) + (it.spice ? ' · ' + esc(it.spice) : '') + (it.note ? ' · “' + esc(it.note) + '”' : '') + '</small>' + (fl.length ? '<em>' + fl.map(esc).join(' · ') + '</em>' : '') + '</div><div class="kctl">' + ctl + '</div></div>';
    });
    h += '</section>';
  });
  return h + '</div></div>';
}

function vRoleCounter() {
  const tm = now(); let h = staffHead('Counter · Manager', 'Swaad Family Kitchen · tonight');
  h += '<div class="sbody wide">';
  const b = S.me ? bill() : null;
  const late = []; const unconf = []; S.rounds.forEach(r => { if (!r.confirmedAt && tm - r.sentAt > 3 * MIN) unconf.push(r); r.items.forEach(it => { const s = itemState(it, r, tm); if (s.late) late.push(it); }); });
  const served = []; S.rounds.forEach(r => { const k = roundSummary(r, tm); if (k.doneAt) served.push((k.doneAt - r.sentAt) / MIN); });
  const avg = served.length ? Math.round(served.reduce((a, x) => a + x, 0) / served.length) : null;
  h += '<div class="kpis four"><div><b>5</b><small>Tables open</small></div><div><b>' + (avg == null ? '—' : avg + ' min') + '</b><small>Send to served (T12)</small></div><div class="' + (late.length ? 'warnk' : '') + '"><b>' + late.length + '</b><small>Late dishes</small></div><div class="' + (unconf.length ? 'warnk' : '') + '"><b>' + unconf.length + '</b><small>Unconfirmed &gt; 3 min</small></div></div>';
  const alerts = [];
  unconf.forEach(r => alerts.push('Table 12 · Round ' + r.n + ' not confirmed for ' + Math.round((tm - r.sentAt) / MIN) + ' min. Ravi has been pinged.'));
  late.forEach(it => alerts.push('Table 12 · ' + BY[it.dish].name + ' is running late. Guests have been told why.'));
  if (S.pay && !S.paidAt) alerts.push('Table 12 wants to pay: ' + ({ table: 'at the table (Ravi)', counter: 'at the counter', upi: 'by UPI from the phone' }[S.pay]) + '.');
  h += '<h2 class="sec">Alerts</h2>' + (alerts.length ? '<ul class="alerts">' + alerts.map(a => '<li>' + ic('warn') + esc(a) + '</li>').join('') + '</ul>' : '<p class="muted">All good. Alerts appear here when a round waits too long or a dish runs late.</p>');
  const live = S.me ? (S.paidAt ? 'Paid' : S.pay ? 'Paying' : S.rounds.some(r => roundSummary(r, tm).stage < 4) ? 'Eating · food on the way' : S.rounds.length ? 'Eating' : 'Ordering') : 'Free';
  h += '<h2 class="sec">Floor</h2><div class="floor">' + [['T10', 'Eating', '4', '₹1,840'], ['T11', 'Free', '—', ''], ['T12', live, String(S.people.length || '—'), b && b.items.length ? rs(b.total) : ''], ['T13', 'Ordering', '2', '₹420'], ['T14', 'Paying', '6', '₹3,260']].map(([n, st, g, amt]) => '<div class="ft' + (n === 'T12' ? ' me' : '') + '"><b>' + n + '</b><span>' + st + '</span><small>' + g + ' guests' + (amt ? ' · ' + amt : '') + '</small></div>').join('') + '</div>';
  h += '<h2 class="sec">Table 12 · bill</h2>';
  if (!b || !b.items.length) return h + '<p class="muted">No confirmed orders yet.</p></div>';
  const row = (a, v, c) => '<div class="bl' + (c ? ' ' + c : '') + '"><span>' + a + '</span><b>' + v + '</b></div>';
  h += '<div class="lines">' + b.items.map(it => row(it.qty + '× ' + esc(BY[it.dish].name) + (it.half ? ' (half)' : '') + ' <small>' + esc(pname(it.for)) + '</small>', rs((it.half && BY[it.dish].half ? BY[it.dish].half : BY[it.dish].price) * it.qty))).join('') +
    b.applied.map(c => row(esc(c.name), '−' + rs(c.save), 'save')).join('') + (b.sc ? row('Service charge ' + S.sc + '% (chosen by guest)', rs(b.sc)) : '') + row('GST 5%', rs(b.gst)) + row('Total', rs(b.total), 'tot') + '</div>';
  if (S.paidAt) h += '<div class="note ok">' + ic('check') + 'Paid ' + rs(b.total) + (S.paidHow ? ' by ' + esc(S.paidHow) : '') + ' at ' + hhmm(S.paidAt) + '. Table 12 can be cleared.</div>';
  else h += '<p class="lbl">Mark as paid</p><div class="seg wide">' + ['Cash', 'Card', 'UPI'].map(x => '<button data-act="cpaid" data-v="' + x + '">' + x + '</button>').join('') + '</div>';
  return h + '</div>';
}

/* ---------------- render ---------------- */
const $ = s => document.querySelector(s);
function setHTML(el, html) { if (!el || el.__h === html) return false; el.innerHTML = html; el.__h = html; return true; } // only touch what changed, so taps never land on a vanished button
function render() {
  const app = $('#app'); const de = document.documentElement; de.lang = S.lang; de.classList.toggle('big', !!S.big); de.dataset.theme = S.theme || 'auto'; document.body.dataset.role = UI.role;
  if (UI.role !== 'guest') {
    const html = '<div class="shell">' + roleBar() + (UI.role === 'waiter' ? vRoleWaiter() : UI.role === 'kitchen' ? vRoleKitchen() : vRoleCounter()) + '</div>';
    if (html !== render.lastStaff || !app.querySelector('.shell')) { // only touch the page when something visible changed
      const sb = app.querySelector('.sbody'); const y = sb ? sb.scrollTop : 0;
      app.innerHTML = html + '<div id="toast" role="status" aria-live="polite"></div>'; render.lastStaff = html;
      const nb = app.querySelector('.sbody'); if (nb) nb.scrollTop = y;
    }
    renderToast(); return;
  }
  render.lastStaff = null;
  if (!S.me) { app.innerHTML = '<div class="shell">' + roleBar() + vJoin() + '</div>' + overlays(); return; }
  if (!app.querySelector('.shell.guest')) app.innerHTML = '<div class="shell guest"><div id="rb"></div><header class="top"></header><main id="main"></main><div id="live"></div><nav class="tabs"></nav></div><div id="ov"></div><div id="toast" role="status" aria-live="polite"></div>';
  setHTML($('#rb'), roleBar());
  const tableCount = S.people.length;
  setHTML($('.top'), '<span class="logo"></span><div class="tt"><b>Swaad Family Kitchen</b><small>' + t('table') + ' · ' + tableCount + ' ' + t('people_n') + '</small></div><button class="iconb" data-act="more" aria-label="Menu">' + ic('more') + '</button>');
  const main = $('#main'); const y = main.scrollTop; const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.in : null; const caret = focused ? document.activeElement.selectionStart : 0;
  if (setHTML(main, UI.tab === 'menu' ? vMenu() : UI.tab === 'table' ? vTable() : UI.tab === 'track' ? vTrack() : vBill())) main.scrollTop = y;
  if (focused) { const el = main.querySelector('[data-in="' + focused + '"]'); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) { } } }
  renderLive();
  const cartN = S.cart.reduce((a, c) => a + c.qty, 0);
  const active = S.rounds.some(r => roundSummary(r, now()).stage < 4);
  setHTML($('.tabs'), [['menu', 'menu'], ['table', 'table'], ['track', 'track'], ['bill', 'bill']].map(([k, i]) => '<button data-act="tab" data-v="' + k + '"' + (UI.tab === k ? ' aria-current="page"' : '') + '>' + ic(i) + '<span>' + t('tab_' + k) + '</span>' + (k === 'table' && cartN ? '<em>' + cartN + '</em>' : '') + (k === 'track' && active ? '<em class="dot"></em>' : '') + '</button>').join(''));
  setHTML($('#ov'), overlays()); renderToast();
}
function renderLive() {
  const el = $('#live'); if (!el) return;
  if (UI.tab === 'track') { setHTML(el, ''); return; }
  const tm = Math.floor(now() / MIN) * MIN; const r = S.rounds.slice().reverse().find(x => roundSummary(x, tm).stage < 4);
  if (!r) { setHTML(el, ''); return; }
  const k = roundSummary(r, tm); const eta = k.hi ? (tm >= k.lo ? t('any_min') : hhmm(k.lo) + '–' + hhmm(k.hi)) : t(STAGES[k.stage]);
  setHTML(el, '<button class="livebar" data-act="tab" data-v="track"><i class="pulse"></i><span><b>' + t('round') + ' ' + r.n + ' · ' + t(STAGES[k.stage]) + '</b><small>' + eta + ' · ' + t('tap_track') + '</small></span>' + ic('chev') + '<u style="width:' + k.pct.toFixed(0) + '%"></u></button>');
}
function overlays() {
  let h = '';
  if (S.me && !S.guided && !UI.guide) UI.guide = 1;
  if (UI.sheet) {
    const body = UI.sheet.kind === 'add' ? sAdd(UI.sheet.id) : UI.sheet.kind === 'person' ? sPerson(UI.sheet.id) : sMore();
    h += '<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true"><button class="iconb x" data-act="close" aria-label="' + t('menu_close') + '">' + ic('x') + '</button>' + body + '</div>';
  }
  if (UI.waiter) h += vWaiter();
  if (UI.guide && S.me) h += vGuide();
  return h;
}
function renderToast() { const el = $('#toast'); if (el) el.innerHTML = UI.toast ? '<div class="toast' + (UI.sheet || UI.waiter ? ' top' : '') + '">' + esc(UI.toast) + '</div>' : ''; }
function openAdd(id) { UI.sheet = { kind: 'add', id, f: { for: S.me, qty: 1, half: false, spice: BY[id].spicy > 0 ? 'medium' : null, note: '' } }; render(); }

/* ---------------- events ---------------- */
document.addEventListener('submit', e => { const f = e.target.closest('[data-form="join"]'); if (!f) return; e.preventDefault(); join(f.nm.value); });
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.in; if (!k) return;
  if (k === 'q') { UI.q = e.target.value; render(); }
  if (k === 'note' && UI.sheet) UI.sheet.f.note = e.target.value;
  if (k === 'pname' && UI.sheet) UI.sheet.name = e.target.value;
});
document.addEventListener('change', e => { if (!e.target.dataset) return; if (e.target.dataset.act === 'auto') { S.autoConfirm = e.target.checked; save(); } if (e.target.dataset.rb) { UI.rb = UI.rb || {}; UI.rb[e.target.dataset.rb] = e.target.checked; render.lastStaff = null; } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.act, v = b.dataset.v; const f = UI.sheet && UI.sheet.f;
  switch (a) {
    case 'lang': S.lang = v; save(); break;
    case 'tab': UI.tab = v; UI.sheet = null; render(); $('#main') && ($('#main').scrollTop = 0); return;
    case 'cat': UI.cat = v; break;
    case 'veg': UI.veg = !UI.veg; break;
    case 'jain': UI.jain = !UI.jain; break;
    case 'add': openAdd(v); return;
    case 'swap': UI.sheet.id = v; UI.sheet.f.half = false; UI.sheet.f.spice = BY[v].spicy > 0 ? 'medium' : null; break;
    case 'f-for': f.for = v; break;
    case 'f-half': f.half = v === '1'; break;
    case 'f-spice': f.spice = v; break;
    case 'f-inc': f.qty = Math.min(20, f.qty + 1); break;
    case 'f-dec': f.qty = Math.max(1, f.qty - 1); break;
    case 'f-add': { const m = BY[UI.sheet.id]; addItem({ dish: m.id, for: f.for, qty: f.qty, half: !!(f.half && m.half), spice: f.spice ? t(f.spice) : '', note: (f.note || '').trim() }); UI.sheet = null; toast(t('added') + ': ' + dname(m) + ' · ' + pname(f.for)); break; }
    case 'inc': case 'dec': { const c = S.cart.find(x => x.uid === v); if (c) { c.qty += a === 'inc' ? 1 : -1; if (c.qty <= 0) S.cart = S.cart.filter(x => x !== c); save(); } break; }
    case 'send': { const hold = document.getElementById('hold'); send(!!(hold && hold.checked)); return; }
    case 'fire': fireHeld(); return;
    case 'req': request(v); return;
    case 'sc': S.sc = +v; save(); break;
    case 'pay': pay(v); return;
    case 'fb': S.fb = +v; save(); break;
    case 'person': UI.sheet = { kind: 'person', id: v, back: null, n: Object.assign({}, (person(v) || {}).needs) }; break;
    case 'newperson': UI.sheet = { kind: 'person', id: null, back: UI.sheet && UI.sheet.kind === 'add' ? UI.sheet : null, n: {}, name: '' }; break;
    case 'need': UI.sheet.n[v] = !UI.sheet.n[v]; break;
    case 'psave': {
      const sh = UI.sheet;
      if (sh.id) { person(sh.id).needs = sh.n; UI.sheet = null; }
      else { const nm = (sh.name || '').trim(); if (!nm) { const el = document.getElementById('pn'); el && el.focus(); return; } const id = 'p' + uid(); S.people.push({ id, name: nm.slice(0, 20), phone: false, needs: sh.n }); UI.sheet = sh.back ? Object.assign(sh.back, { f: Object.assign(sh.back.f, { for: id }) }) : null; }
      save(); break;
    }
    case 'premove': S.people = S.people.filter(p => p.id !== v); UI.sheet = null; save(); break;
    case 'more': UI.sheet = { kind: 'more' }; break;
    case 'big': S.big = v === '1'; save(); break;
    case 'guide': UI.sheet = null; UI.guide = 1; break;
    case 'gnext': if (UI.guide >= 3) { UI.guide = 0; S.guided = true; save(); } else UI.guide++; break;
    case 'gskip': UI.guide = 0; S.guided = true; save(); break;
    case 'waiter': UI.sheet = null; UI.waiter = true; break;
    case 'role': UI.role = v; UI.sheet = null; try { history.replaceState(null, '', '#' + v); } catch (e) { }
      if (v === 'waiter') S.waiterLive = true; if (v === 'counter') S.counterLive = true; save(); break;
    case 'theme': S.theme = v; save(); break;
    case 'served': { const it = findItem(v); if (it) { it.servedAt = now(); save(); toast('Marked served'); } break; }
    case 'rq': { const q = S.reqs[+v]; if (q) { if (!q.seenAt) q.seenAt = now(); else q.doneAt = now(); save(); } break; }
    case 'kstart': { goManual(); const it = findItem(v); if (it && !it.startedAt) it.startedAt = now(); save(); break; }
    case 'kready': { goManual(); const it = findItem(v); if (it) { if (!it.startedAt) it.startedAt = now(); it.readyAt = now(); } save(); toast('Ready · Ravi has been told'); break; }
    case 'cpaid': S.paidAt = now(); S.paidHow = v; save(); toast('Table 12 marked paid'); break;
    case 'waiter-x': UI.waiter = false; break;
    case 'wconfirm': { if (b.dataset.rb === '1') { const cb = document.getElementById('rb' + v); if (!cb || !cb.checked) { cb && cb.parentElement.classList.add('shake'); return; } } confirmRound(+v); return; }
    case 'reset': if (confirm(t('menu_reset') + '?')) reset(); return;
    case 'close': UI.sheet = UI.sheet && UI.sheet.back ? UI.sheet.back : null; break;
    default: return;
  }
  render();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (UI.sheet || UI.waiter)) { UI.sheet = null; UI.waiter = false; render(); } });

/* live updates: tracker, live bar, requests */
let staffSig = '';
setInterval(() => { if (UI.role !== 'guest') { render(); return; } if (!S.me) return; if (UI.tab === 'track' && !UI.sheet) render(); else renderLive(); }, 1000);
window.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; try { S = JSON.parse(e.newValue); } catch (x) { return; } if (UI.sheet && UI.role === 'guest') { renderLive(); return; } render(); });
if (UI.role === 'guest' && S.me && !S.rahulDone) setTimeout(rahulJoins, 6000);
S.rounds.forEach(r => { if (UI.role === 'guest' && !r.confirmedAt && S.autoConfirm && !S.waiterLive) setTimeout(() => { if (!S.waiterLive) confirmRound(r.n); }, 3000); });
if (UI.role === 'guest' && S.pay && !S.paidAt && !S.counterLive) setTimeout(() => { if (!S.paidAt && !S.counterLive) { S.paidAt = now(); save(); render(); } }, 2000);

if (UI.role === 'waiter' && !S.waiterLive) { S.waiterLive = true; save(); }
if (UI.role === 'counter' && !S.counterLive) { S.counterLive = true; save(); }
/* test hooks (used by the automated checks) */
window.EK = { get state() { return S; }, bill, advance(min) { S.clock.simStart += min * MIN; save(); render(); }, confirmAll() { S.rounds.forEach(r => confirmRound(r.n)); }, render };
render();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
