import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { isActiveReq, needsCollection, currentFill, SOURCE_LABEL, eventCollectionStatus } from './selectors.js';

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;

export function categoryTotals(events) {
  const t = { battery: 0, charger: 0, cable: 0, other: 0 };
  events.forEach((e) => { if (e.category in t) t[e.category] += e.quantity; });
  return t;
}

export function locationTotals(state) {
  return state.bins.map((b) => ({
    id: b.id, label: b.location,
    items: state.events.filter((e) => e.binId === b.id).reduce((s, e) => s + e.quantity, 0),
  }));
}

export function monthlySeries(state, n = 6) {
  const now = new Date();
  const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}`;
  const months = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: keyOf(d), label: d.toLocaleString('en-GB', { month: 'short' }), kg: 0, items: 0 });
  }
  const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
  state.collections.filter((c) => c.status === 'COLLECTED' && c.collectedAt).forEach((c) => {
    const i = idx[keyOf(new Date(c.collectedAt))];
    if (i !== undefined) months[i].kg = round2(months[i].kg + c.quantityKg);
  });
  state.events.forEach((e) => {
    const i = idx[keyOf(new Date(e.timestamp))];
    if (i !== undefined) months[i].items += e.quantity;
  });
  return months;
}

export function computeStats(state) {
  const collected = state.collections.filter((c) => c.status === 'COLLECTED');
  const active = state.collections.filter(isActiveReq);
  const hours = collected.filter((c) => c.createdAt && c.collectedAt).map((c) => (new Date(c.collectedAt) - new Date(c.createdAt)) / 36e5);
  const delivered = state.deliveries.filter((d) => d.status === 'DELIVERED');
  const all = [...state.events, ...state.inspections, ...state.collections.filter((c) => c.status === 'COLLECTED'), ...state.deliveries];
  const weighed = state.events.filter((e) => e.weightKg != null);
  return {
    totalBins: state.bins.length,
    totalEvents: state.events.length,
    totalItems: state.events.reduce((s, e) => s + e.quantity, 0),
    recordedKg: round1(weighed.reduce((s, e) => s + e.weightKg, 0)),
    unweighedEvents: state.events.length - weighed.length,
    collectedKg: round1(collected.reduce((s, c) => s + c.quantityKg, 0)),
    needCollection: state.bins.filter(needsCollection).length,
    pending: active.length,
    scheduled: active.filter((c) => c.status === 'SCHEDULED').length,
    activeAlerts: state.alerts.filter((a) => a.status === 'Active').length,
    catTotals: categoryTotals(state.events),
    monthly: monthlySeries(state),
    completed: collected.length,
    deliveredCount: delivered.length,
    pendingDeliveries: state.deliveries.length - delivered.length,
    unassigned: collected.filter((c) => !c.deliveryId).length,
    sources: {
      simulated: all.filter((r) => r.source === 'SIMULATED_IOT').length,
      manual: all.filter((r) => r.source === 'MANUAL_OBSERVATION').length,
      verified: all.filter((r) => r.verified).length,
      total: all.length,
    },
    perf: {
      rate: state.collections.length ? Math.round((collected.length / state.collections.length) * 100) : 0,
      avgHours: hours.length ? round1(hours.reduce((a, b) => a + b, 0) / hours.length) : 0,
      deliveryRate: state.deliveries.length ? Math.round((delivered.length / state.deliveries.length) * 100) : 0,
    },
  };
}

// ---- CSV -----------------------------------------------------------------------------------
const esc = (v) => {
  let s = v == null ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`; // neutralise spreadsheet formulas
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const build = (headers, rows) => [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
const catName = (k) => CATEGORIES[k]?.depositLabel || k;
const src = (r) => SOURCE_LABEL[r.source] || r.source;
const ver = (r) => (r.verified ? 'VERIFIED RECORD' : 'Not verified');
const methodOf = (r) => (r.source === 'MANUAL_OBSERVATION' ? 'Manual Observation' : 'Simulated IoT');

export function eventsCsv(state, rows = state.events) {
  const loc = Object.fromEntries(state.bins.map((b) => [b.id, b.location]));
  return build(
    ['Event ID', 'Timestamp', 'Bin ID', 'Location', 'Waste category', 'Items', 'Weight (kg)', 'Weight type', 'Recording method', 'Fill percentage', 'Collection status', 'Source', 'Verification', 'Evidence reference', 'Notes'],
    rows.map((e) => [e.id, e.timestamp, e.binId, loc[e.binId] || '', catName(e.category), e.quantity, e.weightKg ?? '', e.weightType || 'Not recorded', methodOf(e), e.recordedFill ?? 'Not observed', eventCollectionStatus(e), src(e), ver(e), e.evidenceRef || '', e.notes || ''])
  );
}

export function inspectionsCsv(state, rows = state.inspections) {
  return build(
    ['Inspection ID', 'Timestamp', 'Bin ID', 'Location', 'Observed fill (%)', 'Condition', 'Method', 'Source', 'Verification', 'Evidence reference', 'Notes'],
    rows.map((i) => [i.id, i.timestamp, i.binId, i.location, i.observedFill ?? 'Not observed', i.condition, i.method, src(i), ver(i), i.evidenceRef || '', i.notes || ''])
  );
}

export function collectionsCsv(state, rows = state.collections) {
  return build(
    ['Collection ID', 'Bin ID', 'Location', 'Status', 'Created', 'Scheduled for', 'Team', 'Collected', 'Items', 'Weight (kg)', 'Weight type', 'Main category', 'Batteries', 'Chargers', 'Cables', 'Other accessories', 'Delivery ID', 'Source', 'Verification', 'Evidence reference', 'Notes'],
    rows.map((c) => [c.id, c.binId, c.location, c.status, c.createdAt, c.scheduledFor || '', c.team || '', c.collectedAt || '', c.items, c.quantityKg, c.weightType || '', c.primaryCategory ? CATEGORIES[c.primaryCategory].label : '', c.breakdown?.battery ?? '', c.breakdown?.charger ?? '', c.breakdown?.cable ?? '', c.breakdown?.other ?? '', c.deliveryId || '', src(c), ver(c), c.evidenceRef || '', c.notes || ''])
  );
}

export function deliveriesCsv(state, rows = state.deliveries) {
  const rn = Object.fromEntries(state.recyclers.map((r) => [r.id, r.name]));
  const col = Object.fromEntries(state.collections.map((c) => [c.id, c]));
  const cats = (d) => CAT_KEYS.filter((k) => col[d.collectionId]?.breakdown?.[k] > 0).map((k) => `${CATEGORIES[k].label}: ${col[d.collectionId].breakdown[k]}`).join('; ');
  return build(
    ['Delivery ID', 'Reference', 'Collection ID', 'Bin ID', 'Categories and quantities', 'Recycling destination (illustrative, unverified)', 'Weight (kg)', 'Weight type', 'Dispatch date', 'Delivery date', 'Status', 'Dispatched at', 'Documentation reference', 'Source', 'Verification', 'Evidence reference', 'Notes'],
    rows.map((d) => [d.id, d.reference, d.collectionId, d.binId, cats(d), rn[d.recyclerId] || d.recyclerId, d.weightKg, d.weightType || '', d.dispatchDate, d.deliveredAt || '', d.status, d.dispatchedAt || '', d.docRef || '', src(d), ver(d), d.evidenceRef || '', d.notes || ''])
  );
}

export function summaryCsv(state) {
  const s = computeStats(state);
  const rows = [
    ['Total registered collection points', s.totalBins], ['Total disposal events', s.totalEvents], ['Total items recorded', s.totalItems],
    ['Recorded weight (kg, events with a weight)', s.recordedKg], ['Estimated kg collected', s.collectedKg], ['Completed collections', s.completed],
    ['Active collection requests', s.pending], ['Pending deliveries', s.pendingDeliveries],
    ['Records: simulated IoT', s.sources.simulated], ['Records: manual observation', s.sources.manual], ['Records: verified', s.sources.verified],
    ...CAT_KEYS.map((k) => [`Items: ${CATEGORIES[k].label}`, s.catTotals[k]]),
    ...locationTotals(state).map((l) => [`Items at ${l.id} (${l.label})`, l.items]),
  ];
  return build(['Metric', 'Value'], rows);
}

export function downloadText(filename, text, type = 'text/csv;charset=utf-8;') {
  const blob = new Blob([type.startsWith('text/csv') ? '\ufeff' + text : text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
export const downloadCsv = (filename, text) => downloadText(filename, text);
export const downloadJson = (filename, obj) => downloadText(filename, JSON.stringify(obj, null, 2), 'application/json');

export const EXPORTS = {
  summary: { label: 'Summary report', file: 'ecotrack-summary.csv', fn: summaryCsv },
  events: { label: 'Disposal records', file: 'ecotrack-disposal-records.csv', fn: eventsCsv },
  inspections: { label: 'Bin inspection records', file: 'ecotrack-inspections.csv', fn: inspectionsCsv },
  collections: { label: 'Collection records', file: 'ecotrack-collections.csv', fn: collectionsCsv },
  deliveries: { label: 'Recycling & delivery records', file: 'ecotrack-deliveries.csv', fn: deliveriesCsv },
};
export { currentFill };
