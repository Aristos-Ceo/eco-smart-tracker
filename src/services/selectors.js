// Derived values. These are always computed from the records, never stored twice.
import { ACTIVE_STATUS, calcKg } from '../data/initialData.js';

export const MARKER_COLORS = { ok: '#249B68', warn: '#E6A23C', danger: '#D9534F', neutral: '#8A958F' };

export function statusOf(capacity) {
  if (capacity >= 90) return { key: 'required', label: 'Collection required', tone: 'danger' };
  if (capacity >= 70) return { key: 'approaching', label: 'Approaching capacity', tone: 'warn' };
  return { key: 'normal', label: 'Normal', tone: 'ok' };
}

// The current fill is the most recent of the simulated reading and the manually observed reading.
export function currentFill(bin) {
  const sim = bin.capacityAt != null ? { value: bin.capacity, source: 'SIMULATED_IOT', at: bin.capacityAt } : null;
  const obs = bin.observedFill != null ? { value: bin.observedFill, source: 'MANUAL_OBSERVATION', at: bin.observedAt } : null;
  if (sim && obs) return new Date(obs.at) >= new Date(sim.at) ? obs : sim;
  return obs || sim || null;
}

export function binStatus(bin) {
  let s;
  if (bin.operationalStatus !== ACTIVE_STATUS) s = { key: 'inactive', label: bin.operationalStatus, tone: 'neutral' };
  else {
    const cf = currentFill(bin);
    s = cf ? statusOf(cf.value) : { key: 'nodata', label: 'No data', tone: 'neutral' };
  }
  return { ...s, color: MARKER_COLORS[s.tone] };
}

export const needsCollection = (bin) => bin.operationalStatus === ACTIVE_STATUS && (currentFill(bin)?.value ?? 0) >= 90;
export const binKg = (bin) => calcKg(bin.contents || {});
export const isActiveReq = (r) => r.status !== 'COLLECTED';
export const activeRequestFor = (state, binId) => state.collections.find((c) => c.binId === binId && isActiveReq(c));
export const activeAlertFor = (state, binId) => state.alerts.find((a) => a.binId === binId && a.status === 'Active');
export const binCollectionStatus = (state, binId) => activeRequestFor(state, binId)?.status || 'No request';
export const eventCount = (state, binId) => state.events.filter((e) => e.binId === binId).length;

export function lastActivity(state, binId) {
  const times = [
    ...state.events.filter((e) => e.binId === binId).map((e) => e.timestamp),
    ...state.inspections.filter((i) => i.binId === binId).map((i) => i.timestamp),
    ...state.collections.filter((c) => c.binId === binId && c.collectedAt).map((c) => c.collectedAt),
  ];
  return times.length ? times.reduce((a, b) => (new Date(a) > new Date(b) ? a : b)) : null;
}

export function alertCollectionStatus(state, alert) {
  if (alert.status === 'Resolved') return 'COLLECTED';
  return activeRequestFor(state, alert.binId)?.status || 'No request';
}

export function eventCollectionStatus(e) {
  if (e.collectionId === 'removed') return 'Collected (record removed)';
  return e.collectionId ? `Collected (${e.collectionId})` : 'In bin';
}

export function recyclerAccepts(recycler, collection) {
  const cats = Object.keys(collection.breakdown || {}).filter((k) => collection.breakdown[k] > 0);
  return cats.every((k) => recycler.accepts.includes(k));
}

export const SOURCE_LABEL = { SIMULATED_IOT: 'SIMULATED IOT', MANUAL_OBSERVATION: 'MANUAL OBSERVATION' };
export const sourceMethod = (s) => (s === 'MANUAL_OBSERVATION' ? 'Manual Observation' : 'Simulated IoT');
