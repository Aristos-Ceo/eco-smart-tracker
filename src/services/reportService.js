import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { isActiveReq } from './simulationService.js';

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
  return {
    totalBins: state.bins.length,
    totalItems: state.events.reduce((s, e) => s + e.quantity, 0),
    collectedKg: round1(collected.reduce((s, c) => s + c.quantityKg, 0)),
    needCollection: state.bins.filter((b) => b.capacity >= 90).length,
    pending: active.length,
    scheduled: active.filter((c) => c.status === 'SCHEDULED').length,
    catTotals: categoryTotals(state.events),
    monthly: monthlySeries(state),
    completed: collected.length,
    deliveredCount: delivered.length,
    pendingDeliveries: state.deliveries.length - delivered.length,
    unassigned: collected.filter((c) => !c.deliveryId).length,
    perf: {
      rate: state.collections.length ? Math.round((collected.length / state.collections.length) * 100) : 0,
      avgHours: hours.length ? round1(hours.reduce((a, b) => a + b, 0) / hours.length) : 0,
      deliveryRate: state.deliveries.length ? Math.round((delivered.length / state.deliveries.length) * 100) : 0,
    },
  };
}

// ---- CSV -----------------------------------------------------------------------------------
const esc = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const build = (headers, rows) => [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
const catName = (k) => CATEGORIES[k]?.depositLabel || k;

export function eventsCsv(state) {
  const loc = Object.fromEntries(state.bins.map((b) => [b.id, b.location]));
  return build(
    ['Event ID', 'Timestamp', 'Bin ID', 'Location', 'Waste category', 'Quantity (items)', 'Fill added (%)', 'Capacity after (%)', 'Data source'],
    state.events.map((e) => [e.id, e.timestamp, e.binId, loc[e.binId] || '', catName(e.category), e.quantity, e.fillAdded, e.capacityAfter ?? '', e.source === 'simulated' ? 'Simulated' : e.source])
  );
}

export function collectionsCsv(state) {
  return build(
    ['Request ID', 'Bin ID', 'Location', 'Status', 'Created', 'Scheduled for', 'Team', 'Collected', 'Items', 'Estimated kg', 'Main category', 'Batteries', 'Chargers', 'Cables', 'Other accessories', 'Delivery ID'],
    state.collections.map((c) => [c.id, c.binId, c.location, c.status, c.createdAt, c.scheduledFor || '', c.team || '', c.collectedAt || '', c.items, c.quantityKg, c.primaryCategory ? CATEGORIES[c.primaryCategory].label : '', c.breakdown?.battery ?? '', c.breakdown?.charger ?? '', c.breakdown?.cable ?? '', c.breakdown?.other ?? '', c.deliveryId || ''])
  );
}

export function deliveriesCsv(state) {
  const rn = Object.fromEntries(state.recyclers.map((r) => [r.id, r.name]));
  return build(
    ['Delivery ID', 'Reference', 'Collection ID', 'Bin ID', 'Recycling destination (illustrative)', 'Weight (kg)', 'Dispatch date', 'Status', 'Dispatched at', 'Delivered at'],
    state.deliveries.map((d) => [d.id, d.reference, d.collectionId, d.binId, rn[d.recyclerId] || d.recyclerId, d.weightKg, d.dispatchDate, d.status, d.dispatchedAt || '', d.deliveredAt || ''])
  );
}

export function summaryCsv(state) {
  const s = computeStats(state);
  const rows = [
    ['Total registered bins', s.totalBins], ['Total items recorded', s.totalItems], ['Estimated kg collected', s.collectedKg],
    ['Completed collections', s.completed], ['Active collection requests', s.pending], ['Pending deliveries', s.pendingDeliveries],
    ...CAT_KEYS.map((k) => [`Items: ${CATEGORIES[k].label}`, s.catTotals[k]]),
    ...locationTotals(state).map((l) => [`Items at ${l.id} (${l.label})`, l.items]),
  ];
  return build(['Metric', 'Value'], rows);
}

export function downloadCsv(filename, text) {
  const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export const EXPORTS = {
  summary: { label: 'Summary report', file: 'ecotrack-summary.csv', fn: summaryCsv },
  events: { label: 'Disposal events', file: 'ecotrack-disposal-events.csv', fn: eventsCsv },
  collections: { label: 'Collection records', file: 'ecotrack-collections.csv', fn: collectionsCsv },
  deliveries: { label: 'Recycling deliveries', file: 'ecotrack-deliveries.csv', fn: deliveriesCsv },
};
