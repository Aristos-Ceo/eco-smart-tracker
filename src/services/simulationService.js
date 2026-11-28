import { CATEGORIES, CAT_KEYS, calcKg, countItems, emptyContents } from '../data/initialData.js';

// ---- helpers -------------------------------------------------------------
export const round1 = (n) => Math.round(n * 10) / 10;
const nowIso = () => new Date().toISOString();
const ok = (state, message, extra = {}) => ({ ok: true, state, message, ...extra });
const fail = (message) => ({ ok: false, message });
const nextId = (list, prefix) => {
  const max = list.reduce((m, x) => {
    const n = parseInt(String(x.id).split('-').pop(), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
};

export function statusOf(capacity) {
  if (capacity >= 90) return { key: 'required', label: 'Collection required', tone: 'danger' };
  if (capacity >= 70) return { key: 'approaching', label: 'Approaching capacity', tone: 'warn' };
  return { key: 'normal', label: 'Normal', tone: 'ok' };
}

export const isActiveReq = (r) => r.status !== 'COLLECTED';
export const activeRequestFor = (state, binId) => state.collections.find((c) => c.binId === binId && isActiveReq(c));
export const activeAlertFor = (state, binId) => state.alerts.find((a) => a.binId === binId && a.status === 'Active');
export function alertCollectionStatus(state, alert) {
  if (alert.status === 'Resolved') return 'COLLECTED';
  return activeRequestFor(state, alert.binId)?.status || 'No request';
}
export function recyclerAccepts(recycler, collection) {
  const cats = Object.keys(collection.breakdown || {}).filter((k) => collection.breakdown[k] > 0);
  return cats.every((k) => recycler.accepts.includes(k));
}

// ---- 1. simulated disposal event (what an ultrasonic/IR sensor reading would trigger) -------
export function deposit(state, { binId, category, quantity }) {
  const bin = state.bins.find((b) => b.id === binId);
  const cat = CATEGORIES[category];
  const qty = Number(quantity);
  if (!bin) return fail('Select a collection bin.');
  if (!cat) return fail('Select a waste category.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) return fail('Quantity must be a whole number between 1 and 50.');
  if (bin.capacity >= 100) return fail(`${bin.id} is full. Complete a collection before depositing more waste.`);

  const ts = nowIso();
  const newCap = Math.min(100, round1(bin.capacity + qty * cat.fill));
  const event = {
    id: nextId(state.events, 'EVT'), binId, category, quantity: qty,
    fillAdded: round1(newCap - bin.capacity), capacityAfter: newCap, timestamp: ts, source: 'simulated',
  };
  const contents = { ...emptyContents(), ...bin.contents, [category]: (bin.contents?.[category] || 0) + qty };
  const bins = state.bins.map((b) => (b.id === binId ? { ...b, capacity: newCap, contents, lastUpdate: ts } : b));

  // Automatic threshold monitoring
  let alerts = state.alerts;
  let alertCreated = false;
  if (newCap >= 90) {
    const existing = activeAlertFor(state, binId);
    const priority = newCap >= 100 ? 'Critical' : 'High';
    if (existing) {
      alerts = alerts.map((a) => (a.id === existing.id ? { ...a, capacity: newCap, priority } : a));
    } else {
      alerts = [{ id: nextId(alerts, 'ALT'), binId, location: bin.location, capacity: newCap, priority, createdAt: ts, status: 'Active' }, ...alerts];
      alertCreated = true;
    }
  }
  const message = alertCreated
    ? `${bin.id} reached ${newCap}%. Collection alert generated.`
    : `Deposit recorded: ${qty} x ${cat.depositLabel} in ${bin.id} (now ${newCap}%).`;
  return ok({ ...state, bins, events: [event, ...state.events], alerts }, message, { alertCreated });
}

// ---- 2. a few sample events for demonstrations -------------------------------------------
export function demoEvents(state) {
  let s = state;
  let done = 0;
  let alerts = 0;
  for (let i = 0; i < 5; i++) {
    const open = s.bins.filter((b) => b.capacity < 100);
    if (!open.length) break;
    const bin = open[Math.floor(Math.random() * open.length)];
    const category = CAT_KEYS[Math.floor(Math.random() * CAT_KEYS.length)];
    const r = deposit(s, { binId: bin.id, category, quantity: 1 + Math.floor(Math.random() * 5) });
    if (r.ok) { s = r.state; done++; if (r.alertCreated) alerts++; }
  }
  if (!done) return fail('All bins are full. Complete a collection first.');
  return ok(s, `Generated ${done} sample disposal events${alerts ? ` and ${alerts} new alert(s)` : ''}.`, { alertCreated: alerts > 0 });
}

// ---- 3. collection workflow: PENDING -> SCHEDULED -> COLLECTED ---------------------------
export function createRequest(state, { binId }) {
  const bin = state.bins.find((b) => b.id === binId);
  if (!bin) return fail('Select a bin for the collection request.');
  const existing = activeRequestFor(state, binId);
  if (existing) return fail(`${binId} already has an active request (${existing.id}, ${existing.status}).`);
  const alert = activeAlertFor(state, binId);
  const req = {
    id: nextId(state.collections, 'COL'), binId, location: bin.location, alertId: alert?.id || null, status: 'PENDING',
    createdAt: nowIso(), scheduledFor: null, team: null, collectedAt: null, items: 0, breakdown: null, quantityKg: 0,
    primaryCategory: null, capacityAtCollection: null, deliveryId: null,
  };
  return ok({ ...state, collections: [req, ...state.collections] }, `Collection request ${req.id} created for ${binId}.`);
}

export function scheduleRequest(state, { id, date, team }) {
  const req = state.collections.find((c) => c.id === id);
  if (!req || req.status !== 'PENDING') return fail('Only pending requests can be scheduled.');
  if (!date) return fail('Choose a pickup date.');
  if (date < new Date().toLocaleDateString('en-CA')) return fail('Pickup date cannot be in the past.');
  if (!team) return fail('Assign a collection team.');
  const collections = state.collections.map((c) => (c.id === id ? { ...c, status: 'SCHEDULED', scheduledFor: date, team } : c));
  return ok({ ...state, collections }, `${id} scheduled for ${date} (${team}).`);
}

export function completeCollection(state, { id }) {
  const req = state.collections.find((c) => c.id === id);
  if (!req || req.status !== 'SCHEDULED') return fail('Only scheduled requests can be marked as collected.');
  const bin = state.bins.find((b) => b.id === req.binId);
  if (!bin) return fail('Bin record not found.');
  const breakdown = { ...emptyContents(), ...bin.contents };
  const primary = CAT_KEYS.slice().sort((a, b) => breakdown[b] - breakdown[a])[0];
  const ts = nowIso();
  const done = {
    ...req, status: 'COLLECTED', collectedAt: ts, breakdown, items: countItems(breakdown), quantityKg: calcKg(breakdown),
    primaryCategory: countItems(breakdown) ? primary : null, capacityAtCollection: bin.capacity,
  };
  return ok({
    ...state,
    collections: state.collections.map((c) => (c.id === id ? done : c)), // history is never deleted
    bins: state.bins.map((b) => (b.id === bin.id ? { ...b, capacity: 0, contents: emptyContents(), lastUpdate: ts } : b)),
    alerts: state.alerts.map((a) => (a.binId === bin.id && a.status === 'Active' ? { ...a, status: 'Resolved', resolvedAt: ts } : a)),
  }, `${bin.id} collected: ${done.items} items, about ${done.quantityKg} kg. Bin reset to 0%.`);
}

// ---- 4. reverse logistics: AWAITING DISPATCH -> IN TRANSIT -> DELIVERED -------------------
export function createDelivery(state, { collectionId, recyclerId, weightKg, dispatchDate, reference }) {
  const col = state.collections.find((c) => c.id === collectionId);
  const rec = state.recyclers.find((r) => r.id === recyclerId);
  const w = Number(weightKg);
  const ref = String(reference || '').trim();
  if (!col || col.status !== 'COLLECTED' || col.deliveryId) return fail('Select a collected batch that has not been assigned yet.');
  if (!rec) return fail('Select a recycling destination.');
  if (!recyclerAccepts(rec, col)) return fail(`${rec.name} does not accept every category in this batch.`);
  if (!(w > 0)) return fail('Enter an estimated weight greater than 0 kg.');
  if (!dispatchDate) return fail('Choose a dispatch date.');
  if (!ref) return fail('Enter a delivery reference number.');
  if (state.deliveries.some((d) => d.reference.toLowerCase() === ref.toLowerCase())) return fail(`Reference ${ref} is already in use.`);
  const d = {
    id: nextId(state.deliveries, 'DEL'), collectionId, binId: col.binId, recyclerId, weightKg: w, dispatchDate,
    reference: ref, status: 'AWAITING DISPATCH', createdAt: nowIso(), dispatchedAt: null, deliveredAt: null,
  };
  return ok({
    ...state,
    deliveries: [d, ...state.deliveries],
    collections: state.collections.map((c) => (c.id === collectionId ? { ...c, deliveryId: d.id } : c)),
  }, `Batch ${collectionId} assigned to ${rec.name}.`);
}

export function advanceDelivery(state, { id }) {
  const d = state.deliveries.find((x) => x.id === id);
  if (!d || d.status === 'DELIVERED') return fail('This delivery is already complete.');
  const ts = nowIso();
  const next = d.status === 'AWAITING DISPATCH'
    ? { ...d, status: 'IN TRANSIT', dispatchedAt: ts }
    : { ...d, status: 'DELIVERED', deliveredAt: ts };
  return ok({ ...state, deliveries: state.deliveries.map((x) => (x.id === id ? next : x)) },
    next.status === 'IN TRANSIT' ? `${id} dispatched.` : `${id} delivered. Collection record completed.`);
}
