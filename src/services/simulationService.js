// Pure workflow functions: (state, args) -> { ok, state, message, alertCreated? }.
import { CATEGORIES, CAT_KEYS, CONDITIONS, INSPECTION_METHODS, ACTIVE_STATUS, OP_STATUSES, CAMPUS_LOCATIONS, DEFAULT_MAP_VIEW, SOURCE_SIM, SOURCE_MANUAL, TEAMS, calcKg, countItems, emptyContents, makeBin } from '../data/initialData.js';
import { currentFill, activeRequestFor, activeAlertFor, recyclerAccepts } from './selectors.js';

export { statusOf, isActiveReq, activeRequestFor, activeAlertFor, alertCollectionStatus, recyclerAccepts } from './selectors.js';

export const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
const nowIso = () => new Date().toISOString();
const ok = (state, message, extra = {}) => ({ ok: true, state, message, ...extra });
const fail = (message) => ({ ok: false, message });

// Monotonic IDs: a number is never reused, even after a record is deleted.
function take(counters, prefix) {
  counters[prefix] = (counters[prefix] || 0) + 1;
  return `${prefix}-${String(counters[prefix]).padStart(4, '0')}`;
}
const toIso = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const optNum = (v) => (v === '' || v == null ? null : Number(v));
const text = (v, max = 500) => String(v || '').trim().slice(0, max);

// Create or refresh the single active alert for a bin when its current fill is 90% or more.
function checkAlert(bins, alerts, counters, binId, ts) {
  const bin = bins.find((b) => b.id === binId);
  const cf = bin && currentFill(bin);
  if (!cf || cf.value < 90) return { alerts, created: false };
  const priority = cf.value >= 100 ? 'Critical' : 'High';
  const existing = alerts.find((a) => a.binId === binId && a.status === 'Active');
  if (existing) return { alerts: alerts.map((a) => (a.id === existing.id ? { ...a, capacity: cf.value, priority, triggerSource: cf.source } : a)), created: false };
  const id = take(counters, 'ALT');
  return { alerts: [{ id, binId, location: bin.location, capacity: cf.value, priority, createdAt: ts, status: 'Active', triggerSource: cf.source }, ...alerts], created: true };
}

// ---- Mode A: simulated IoT deposit ---------------------------------------------------------
export function deposit(state, { binId, category, quantity }) {
  const bin = state.bins.find((b) => b.id === binId);
  const cat = CATEGORIES[category];
  const qty = Number(quantity);
  if (!bin) return fail('Select a collection bin.');
  if (!cat) return fail('Select a waste category.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) return fail('Quantity must be a whole number between 1 and 50.');
  if (bin.operationalStatus !== ACTIVE_STATUS) return fail(`${bin.id} is ${bin.operationalStatus.toLowerCase()}. Set it to active to simulate deposits.`);
  if (bin.capacity >= 100) return fail(`${bin.id} is full. Complete a collection before depositing more waste.`);

  const ts = nowIso();
  const counters = { ...state.counters };
  const newCap = Math.min(100, round1(bin.capacity + qty * cat.fill));
  const event = {
    id: take(counters, 'EVT'), binId, category, quantity: qty, weightKg: round2(qty * cat.kg), weightType: 'Estimated',
    fillAdded: round1(newCap - bin.capacity), recordedFill: newCap, capacityAfter: newCap, timestamp: ts,
    source: SOURCE_SIM, verified: false, evidenceRef: '', notes: '', collectionId: null,
  };
  const contents = { ...emptyContents(), ...bin.contents, [category]: (bin.contents?.[category] || 0) + qty };
  const bins = state.bins.map((b) => (b.id === binId ? { ...b, capacity: newCap, capacityAt: ts, contents, lastUpdate: ts } : b));
  const { alerts, created } = checkAlert(bins, state.alerts, counters, binId, ts);
  const message = created ? `${bin.id} reached ${newCap}%. Collection alert generated.` : `Simulated deposit recorded: ${qty} x ${cat.depositLabel} in ${bin.id} (now ${newCap}%).`;
  return ok({ ...state, bins, events: [event, ...state.events], alerts, counters }, message, { alertCreated: created });
}

// Fixed, repeatable sequence for demonstrations (replaces random sample events).
export const DEMO_SEQUENCE = [
  { binId: 'AUB-007', category: 'charger', quantity: 4 }, { binId: 'AUB-007', category: 'battery', quantity: 2 },
  { binId: 'AUB-004', category: 'cable', quantity: 5 }, { binId: 'AUB-012', category: 'other', quantity: 6 },
  { binId: 'AUB-019', category: 'battery', quantity: 3 },
];
export function demoSequence(state) {
  let s = state; let done = 0; let alerts = 0;
  DEMO_SEQUENCE.forEach((step) => {
    const r = deposit(s, step);
    if (r.ok) { s = r.state; done++; if (r.alertCreated) alerts++; }
  });
  if (!done) return fail('The demo sequence could not run (the bins involved are full or inactive). Complete a collection or reset first.');
  return ok(s, `Demo sequence applied: ${done} simulated deposits${alerts ? ` and ${alerts} new alert(s)` : ''}.`, { alertCreated: alerts > 0 });
}

// ---- Mode B: manual observation ------------------------------------------------------------
export function manualObservation(state, { binId, category, quantity, weightKg, weightType, timestamp, observedFill, notes }) {
  const bin = state.bins.find((b) => b.id === binId);
  const qty = Number(quantity);
  const w = optNum(weightKg);
  const fill = optNum(observedFill);
  const iso = timestamp ? toIso(timestamp) : nowIso();
  if (!bin) return fail('Select a campus location and bin.');
  if (!CATEGORIES[category]) return fail('Select a waste category.');
  if (!Number.isInteger(qty) || qty < 1 || qty > 500) return fail('Number of items must be a whole number between 1 and 500.');
  if (w !== null && !(w > 0 && w <= 10000)) return fail('Weight must be greater than 0 kg, or left blank if not weighed.');
  if (w !== null && !['Measured', 'Estimated'].includes(weightType)) return fail('Mark the weight as Measured or Estimated.');
  if (fill !== null && !(fill >= 0 && fill <= 100)) return fail('Observed fill must be between 0 and 100%, or left blank.');
  if (!iso) return fail('Enter a valid observation date and time.');
  if (new Date(iso).getTime() > Date.now() + 60000) return fail('Observation time cannot be in the future.');

  const counters = { ...state.counters };
  const event = {
    id: take(counters, 'EVT'), binId, category, quantity: qty, weightKg: w, weightType: w === null ? null : weightType,
    fillAdded: null, recordedFill: fill, capacityAfter: fill, timestamp: iso, source: SOURCE_MANUAL, verified: false,
    evidenceRef: '', notes: text(notes), collectionId: null,
  };
  const contents = { ...emptyContents(), ...bin.contents, [category]: (bin.contents?.[category] || 0) + qty };
  const newer = fill !== null && (!bin.observedAt || new Date(iso) >= new Date(bin.observedAt));
  const bins = state.bins.map((b) => (b.id === binId ? { ...b, contents, lastUpdate: nowIso(), ...(newer ? { observedFill: fill, observedAt: iso } : {}) } : b));
  const { alerts, created } = checkAlert(bins, state.alerts, counters, binId, nowIso());
  const message = created ? `${bin.id}: observed fill ${fill}%. Collection alert generated.` : `Manual observation recorded for ${bin.id}.`;
  return ok({ ...state, bins, events: [event, ...state.events], alerts, counters }, message, { alertCreated: created });
}

// ---- Bin inspections -----------------------------------------------------------------------
export function recordInspection(state, { binId, method, condition, observedFill, timestamp, notes }) {
  const bin = state.bins.find((b) => b.id === binId);
  if (!bin) return fail('Select a bin to inspect.');
  if (!INSPECTION_METHODS.includes(method)) return fail('Choose an inspection method.');
  if (!CONDITIONS.includes(condition)) return fail('Choose the bin condition.');
  const iso = timestamp ? toIso(timestamp) : nowIso();
  if (!iso) return fail('Enter a valid inspection date and time.');
  if (new Date(iso).getTime() > Date.now() + 60000) return fail('Inspection time cannot be in the future.');
  const manual = method === 'Manual Inspection';
  let fill = null;
  if (manual) {
    fill = optNum(observedFill);
    if (fill !== null && !(fill >= 0 && fill <= 100)) return fail('Observed fill must be between 0 and 100%, or left blank.');
  } else fill = bin.capacityAt != null ? bin.capacity : null; // simulated reading: taken from the simulation, not typed in
  const counters = { ...state.counters };
  const rec = {
    id: take(counters, 'INS'), binId, location: bin.location, observedFill: fill, condition, timestamp: iso, method,
    notes: text(notes), source: manual ? SOURCE_MANUAL : SOURCE_SIM, verified: false, evidenceRef: '',
  };
  let bins = state.bins; let alerts = state.alerts; let created = false;
  if (manual && fill !== null && (!bin.observedAt || new Date(iso) >= new Date(bin.observedAt))) {
    bins = bins.map((b) => (b.id === binId ? { ...b, observedFill: fill, observedAt: iso } : b));
    ({ alerts, created } = checkAlert(bins, alerts, counters, binId, nowIso()));
  }
  return ok({ ...state, bins, alerts, inspections: [rec, ...state.inspections], counters }, created ? `${rec.id} recorded. ${bin.id} is at ${fill}%: collection alert generated.` : `Inspection ${rec.id} recorded for ${bin.id}.`, { alertCreated: created });
}

export function setOperationalStatus(state, { binId, status }) {
  if (!OP_STATUSES.includes(status)) return fail('Unknown status.');
  return ok({ ...state, bins: state.bins.map((b) => (b.id === binId ? { ...b, operationalStatus: status } : b)) }, `${binId} set to ${status}.`);
}

// Scalable structure: more bins can be added later (data layer; UI optional).
export function addBin(state, { name, group }) {
  const nm = text(name, 80);
  if (!nm) return fail('Enter a location name.');
  const counters = { ...state.counters };
  counters.BIN = (counters.BIN || state.bins.length) + 1;
  const n = String(counters.BIN).padStart(3, '0');
  const loc = { id: `LOC-${n}`, binId: `AUB-${n}`, name: nm, group: group || 'other' };
  return ok({ ...state, bins: [...state.bins, makeBin(loc)], counters }, `${loc.binId} added for ${nm}.`);
}

// ---- Collection workflow: PENDING -> SCHEDULED -> COLLECTED ----------------------------------
export function createRequest(state, { binId }) {
  const bin = state.bins.find((b) => b.id === binId);
  if (!bin) return fail('Select a bin for the collection request.');
  const existing = activeRequestFor(state, binId);
  if (existing) return fail(`${binId} already has an active request (${existing.id}, ${existing.status}).`);
  const counters = { ...state.counters };
  const alert = activeAlertFor(state, binId);
  const req = {
    id: take(counters, 'COL'), binId, location: bin.location, alertId: alert?.id || null, status: 'PENDING', createdAt: nowIso(),
    scheduledFor: null, team: null, collectedAt: null, items: 0, breakdown: null, quantityKg: 0, weightType: 'Estimated',
    primaryCategory: null, capacityAtCollection: null, deliveryId: null, source: SOURCE_SIM, verified: false, evidenceRef: '', notes: '',
  };
  return ok({ ...state, collections: [req, ...state.collections], counters }, `Collection request ${req.id} created for ${binId}.`);
}

export function scheduleRequest(state, { id, date, team }) {
  const req = state.collections.find((c) => c.id === id);
  if (!req || req.status !== 'PENDING') return fail('Only pending requests can be scheduled.');
  if (!date) return fail('Choose a pickup date.');
  if (date < new Date().toLocaleDateString('en-CA')) return fail('Pickup date cannot be in the past.');
  if (!team) return fail('Assign a collection team.');
  return ok({ ...state, collections: state.collections.map((c) => (c.id === id ? { ...c, status: 'SCHEDULED', scheduledFor: date, team } : c)) }, `${id} scheduled for ${date} (${team}).`);
}

export function cancelRequest(state, { id }) {
  const req = state.collections.find((c) => c.id === id);
  if (!req || req.status === 'COLLECTED') return fail('Only pending or scheduled requests can be cancelled.');
  return ok({ ...state, collections: state.collections.filter((c) => c.id !== id) }, `Request ${id} cancelled. The bin alert stays active until the bin is collected.`);
}

// breakdown/weightKg/weightType are optional: the form pre-fills them from the bin and the user may edit them.
export function completeCollection(state, { id, breakdown, weightKg, weightType, notes, edited }) {
  const req = state.collections.find((c) => c.id === id);
  if (!req || req.status !== 'SCHEDULED') return fail('Only scheduled requests can be marked as collected.');
  const bin = state.bins.find((b) => b.id === req.binId);
  if (!bin) return fail('Bin record not found.');
  const bd = { ...emptyContents() };
  CAT_KEYS.forEach((k) => {
    const v = breakdown ? Number(breakdown[k] ?? 0) : bin.contents?.[k] || 0;
    bd[k] = v;
  });
  if (CAT_KEYS.some((k) => !Number.isInteger(bd[k]) || bd[k] < 0)) return fail('Collected quantities must be whole numbers of 0 or more.');
  const w = optNum(weightKg);
  if (w !== null && !(w > 0)) return fail('Weight must be greater than 0 kg, or left blank to use the estimate.');
  const wt = w === null ? 'Estimated' : (['Measured', 'Estimated'].includes(weightType) ? weightType : 'Estimated');
  const items = countItems(bd);
  const ts = nowIso();
  const cf = currentFill(bin);
  const primary = CAT_KEYS.slice().sort((a, b) => bd[b] - bd[a])[0];
  const done = {
    ...req, status: 'COLLECTED', collectedAt: ts, breakdown: bd, items, quantityKg: w === null ? calcKg(bd) : round2(w), weightType: wt,
    primaryCategory: items ? primary : null, capacityAtCollection: cf ? cf.value : bin.capacity, notes: text(notes),
    source: edited || wt === 'Measured' ? SOURCE_MANUAL : SOURCE_SIM,
  };
  return ok({
    ...state,
    collections: state.collections.map((c) => (c.id === id ? done : c)), // history is never deleted
    bins: state.bins.map((b) => (b.id === bin.id ? { ...b, capacity: 0, capacityAt: ts, contents: emptyContents(), observedFill: null, observedAt: null, lastUpdate: ts } : b)),
    events: state.events.map((e) => (e.binId === bin.id && !e.collectionId ? { ...e, collectionId: id } : e)),
    alerts: state.alerts.map((a) => (a.binId === bin.id && a.status === 'Active' ? { ...a, status: 'Resolved', resolvedAt: ts } : a)),
  }, `${bin.id} collected: ${items} items, about ${done.quantityKg} kg. Bin reset to 0%.`);
}

// ---- Reverse logistics: AWAITING DISPATCH -> IN TRANSIT -> DELIVERED -------------------------
export function createDelivery(state, { collectionId, recyclerId, weightKg, weightType, dispatchDate, reference, docRef, notes }) {
  const col = state.collections.find((c) => c.id === collectionId);
  const rec = state.recyclers.find((r) => r.id === recyclerId);
  const w = Number(weightKg);
  const ref = String(reference || '').trim();
  if (!col || col.status !== 'COLLECTED' || col.deliveryId) return fail('Select a collected batch that has not been assigned yet.');
  if (!rec) return fail('Select a recycling destination.');
  if (!recyclerAccepts(rec, col)) return fail(`${rec.name} does not accept every category in this batch.`);
  if (!(w > 0)) return fail('Enter a weight greater than 0 kg.');
  if (!dispatchDate) return fail('Choose a dispatch date.');
  if (!ref) return fail('Enter a delivery reference number.');
  if (state.deliveries.some((d) => String(d.reference).toLowerCase() === ref.toLowerCase())) return fail(`Reference ${ref} is already in use.`);
  const counters = { ...state.counters };
  const d = {
    id: take(counters, 'DEL'), collectionId, binId: col.binId, recyclerId, weightKg: w,
    weightType: ['Measured', 'Estimated'].includes(weightType) ? weightType : col.weightType || 'Estimated', dispatchDate, reference: ref,
    docRef: text(docRef, 120), notes: text(notes), status: 'AWAITING DISPATCH', createdAt: nowIso(), dispatchedAt: null, deliveredAt: null,
    source: col.source || SOURCE_SIM, verified: false, evidenceRef: '',
  };
  return ok({
    ...state, deliveries: [d, ...state.deliveries], counters,
    collections: state.collections.map((c) => (c.id === collectionId ? { ...c, deliveryId: d.id } : c)),
  }, `Batch ${collectionId} assigned to ${rec.name}.`);
}

export function advanceDelivery(state, { id }) {
  const d = state.deliveries.find((x) => x.id === id);
  if (!d || d.status === 'DELIVERED') return fail('This delivery is already complete.');
  const ts = nowIso();
  const next = d.status === 'AWAITING DISPATCH' ? { ...d, status: 'IN TRANSIT', dispatchedAt: ts } : { ...d, status: 'DELIVERED', deliveredAt: ts };
  return ok({ ...state, deliveries: state.deliveries.map((x) => (x.id === id ? next : x)) },
    next.status === 'IN TRANSIT' ? `${id} dispatched.` : `${id} delivered. Collection record completed.`);
}

// ---- Record management (Records & Tracking) --------------------------------------------------
export const KINDS = { events: 'EVT', inspections: 'INS', collections: 'COL', deliveries: 'DEL' };

function verifyRules(rec, changes) {
  const verified = changes.verified ?? rec.verified;
  const evidence = changes.evidenceRef !== undefined ? text(changes.evidenceRef, 200) : rec.evidenceRef;
  if (verified && rec.source === SOURCE_SIM) return { error: 'Simulated records cannot be marked as verified.' };
  if (verified && !evidence) return { error: 'A verified record needs an evidence reference (for example a weighing sheet or pickup note).' };
  return { verified: !!verified, evidenceRef: evidence };
}

export function updateRecord(state, { kind, id, changes }) {
  if (!KINDS[kind]) return fail('Unknown record type.');
  const rec = state[kind].find((r) => r.id === id);
  if (!rec) return fail('Record not found.');
  const manual = rec.source === SOURCE_MANUAL;
  const v = verifyRules(rec, changes);
  if (v.error) return fail(v.error);
  const next = { ...rec, verified: v.verified, evidenceRef: v.evidenceRef };
  if (changes.notes !== undefined) next.notes = text(changes.notes);

  const weight = (field, allowNull) => {
    if (changes.weightKg === undefined) return null;
    const w = optNum(changes.weightKg);
    if (w === null && allowNull) { next[field] = null; next.weightType = null; return null; }
    if (!(w > 0 && w <= 10000)) return 'Weight must be greater than 0 kg.';
    next[field] = w;
    if (changes.weightType !== undefined) {
      if (!['Measured', 'Estimated'].includes(changes.weightType)) return 'Weight type must be Measured or Estimated.';
      next.weightType = changes.weightType;
    } else if (!next.weightType) next.weightType = 'Estimated';
    return null;
  };

  let err = null;
  if (kind === 'events') {
    err = weight('weightKg', manual);
    if (!err && manual && changes.timestamp) {
      const iso = toIso(changes.timestamp);
      if (!iso || new Date(iso) > new Date(Date.now() + 60000)) err = 'Enter a valid observation time that is not in the future.';
      else next.timestamp = iso;
    }
    if (!err && manual && changes.recordedFill !== undefined) {
      const f = optNum(changes.recordedFill);
      if (f !== null && !(f >= 0 && f <= 100)) err = 'Fill must be between 0 and 100%.';
      else { next.recordedFill = f; next.capacityAfter = f; }
    }
  } else if (kind === 'inspections') {
    if (changes.condition !== undefined) { if (!CONDITIONS.includes(changes.condition)) err = 'Choose a valid condition.'; else next.condition = changes.condition; }
    if (!err && manual && changes.observedFill !== undefined) {
      const f = optNum(changes.observedFill);
      if (f !== null && !(f >= 0 && f <= 100)) err = 'Fill must be between 0 and 100%.'; else next.observedFill = f;
    }
    if (!err && manual && changes.timestamp) {
      const iso = toIso(changes.timestamp);
      if (!iso || new Date(iso) > new Date(Date.now() + 60000)) err = 'Enter a valid time that is not in the future.'; else next.timestamp = iso;
    }
  } else if (kind === 'collections') {
    if (rec.status === 'COLLECTED') err = weight('quantityKg', false);
  } else if (kind === 'deliveries') {
    err = weight('weightKg', false);
    if (!err && changes.docRef !== undefined) next.docRef = text(changes.docRef, 120);
    if (!err && changes.reference !== undefined) {
      const ref = text(changes.reference, 60);
      if (!ref) err = 'The delivery reference cannot be empty.';
      else if (state.deliveries.some((d) => d.id !== id && String(d.reference).toLowerCase() === ref.toLowerCase())) err = `Reference ${ref} is already in use.`;
      else next.reference = ref;
    }
  }
  if (err) return fail(err);
  return ok({ ...state, [kind]: state[kind].map((r) => (r.id === id ? next : r)) }, `${id} updated.`);
}

export function deleteRecord(state, { kind, id }) {
  if (!KINDS[kind]) return fail('Unknown record type.');
  const rec = state[kind].find((r) => r.id === id);
  if (!rec) return fail('Record not found.');
  if (kind === 'collections') {
    if (rec.status !== 'COLLECTED') return fail('Pending or scheduled requests are cancelled from Collection & Alerts, not deleted here.');
    if (rec.deliveryId) return fail(`${id} has a delivery record (${rec.deliveryId}). Delete the delivery record first.`);
    return ok({
      ...state, collections: state.collections.filter((c) => c.id !== id),
      events: state.events.map((e) => (e.collectionId === id ? { ...e, collectionId: 'removed' } : e)),
    }, `${id} deleted. Earlier disposal records are kept.`);
  }
  if (kind === 'deliveries') {
    return ok({
      ...state, deliveries: state.deliveries.filter((d) => d.id !== id),
      collections: state.collections.map((c) => (c.deliveryId === id ? { ...c, deliveryId: null } : c)),
    }, `${id} deleted. Its collection batch can be assigned again.`);
  }
  return ok({ ...state, [kind]: state[kind].filter((r) => r.id !== id) }, `${id} deleted.`);
}

// ---- Map coordinates (user-entered only; never invented) ---------------------------------------
export function setCoords(state, { binId, lat, lng, note }) {
  const la = Number(lat); const lo = Number(lng);
  if (!state.bins.some((b) => b.id === binId)) return fail('Select a collection point.');
  if (lat === '' || lng === '' || !Number.isFinite(la) || !Number.isFinite(lo)) return fail('Enter numeric latitude and longitude.');
  if (la < -90 || la > 90 || lo < -180 || lo > 180) return fail('Latitude must be -90 to 90 and longitude -180 to 180.');
  return ok({ ...state, locationCoords: { ...state.locationCoords, [binId]: { lat: la, lng: lo, note: text(note, 200), illustrative: false, updatedAt: nowIso() } } }, `Coordinates saved for ${binId} (user-entered, not surveyed).`);
}
export function clearCoords(state, { binId }) {
  const c = { ...state.locationCoords }; delete c[binId];
  return ok({ ...state, locationCoords: c }, `Coordinates cleared for ${binId}.`);
}
export function setCentre(state, { lat, lng }) {
  if (lat === null && lng === null) return ok({ ...state, campusCentre: null }, 'Campus centre cleared.');
  const la = Number(lat); const lo = Number(lng);
  if (lat === '' || lng === '' || !Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return fail('Enter a valid latitude and longitude.');
  return ok({ ...state, campusCentre: { lat: la, lng: lo } }, 'Campus centre saved.');
}
// Demonstration only: a fictional grid so the marker demo can run. Clearly labelled illustrative everywhere.
export function loadIllustrativeLayout(state) {
  const c = state.campusCentre || DEFAULT_MAP_VIEW;
  const coords = { ...state.locationCoords };
  state.bins.forEach((b, i) => {
    if (coords[b.id] && !coords[b.id].illustrative) return;
    coords[b.id] = { lat: round6(c.lat + (Math.floor(i / 5) - 1.5) * 0.0006), lng: round6(c.lng + ((i % 5) - 2) * 0.0006), note: 'ILLUSTRATIVE grid position, not a real location', illustrative: true, updatedAt: nowIso() };
  });
  return ok({ ...state, locationCoords: coords }, 'Illustrative demo layout loaded. These are NOT real positions.');
}
const round6 = (n) => Math.round(n * 1e6) / 1e6;
export function clearIllustrative(state) {
  const coords = Object.fromEntries(Object.entries(state.locationCoords).filter(([, v]) => !v.illustrative));
  return ok({ ...state, locationCoords: coords }, 'Illustrative markers removed.');
}

export { TEAMS, CAMPUS_LOCATIONS };
