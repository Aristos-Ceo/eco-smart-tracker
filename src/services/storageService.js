import { buildInitialData, makeBin, CAMPUS_LOCATIONS, emptyContents, ACTIVE_STATUS, CAT_KEYS, SOURCE_SIM } from '../data/initialData.js';

export const KEY = 'ecotrack.state.v2';
export const KEY_V1 = 'ecotrack.state.v1';
export const BACKUP_V1 = 'ecotrack.backup.v1';
const LISTS = ['bins', 'events', 'inspections', 'alerts', 'collections', 'recyclers', 'deliveries'];
const PREFIXES = { EVT: 'events', INS: 'inspections', ALT: 'alerts', COL: 'collections', DEL: 'deliveries' };

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

const srcOf = (s) => (s === 'MANUAL_OBSERVATION' ? s : SOURCE_SIM);
const idNum = (id) => { const n = parseInt(String(id).split('-').pop(), 10); return Number.isFinite(n) ? n : 0; };

// Fill in fields added by newer versions so old or partial records never crash the UI.
export function normaliseState(p, seed = buildInitialData()) {
  const s = { ...p, schemaVersion: 2 };
  LISTS.forEach((k) => { if (!Array.isArray(s[k])) s[k] = k === 'recyclers' ? seed.recyclers : []; });
  if (s.bins.length === 0) s.bins = seed.bins;
  const locById = Object.fromEntries(CAMPUS_LOCATIONS.map((l) => [l.binId, l]));
  s.bins = s.bins.map((b) => {
    const loc = locById[b.id];
    return {
      ...makeBin(loc || { id: b.locationId || 'LOC-X', binId: b.id, name: b.location, group: b.group || 'other' }),
      ...b,
      capacity: Math.min(100, Math.max(0, Number(b.capacity) || 0)),
      capacityAt: b.capacityAt !== undefined ? b.capacityAt : (b.lastUpdate || null),
      observedFill: b.observedFill ?? null, observedAt: b.observedAt ?? null,
      operationalStatus: b.operationalStatus || ACTIVE_STATUS,
      contents: { ...emptyContents(), ...(b.contents || {}) },
      accepts: Array.isArray(b.accepts) ? b.accepts : CAT_KEYS.slice(),
    };
  });
  const dflt = (r) => ({ source: srcOf(r.source === 'simulated' ? SOURCE_SIM : r.source), verified: !!r.verified && r.source === 'MANUAL_OBSERVATION', evidenceRef: r.evidenceRef || '', notes: r.notes || '' });
  s.events = s.events.map((e) => ({ weightKg: null, weightType: null, recordedFill: e.capacityAfter ?? null, collectionId: null, ...e, ...dflt(e) }));
  s.inspections = s.inspections.map((i) => ({ ...i, ...dflt(i) }));
  s.collections = s.collections.map((c) => ({ weightType: 'Estimated', ...c, ...dflt(c) }));
  s.deliveries = s.deliveries.map((d) => ({ weightType: 'Estimated', docRef: '', ...d, ...dflt(d) }));
  s.locationCoords = s.locationCoords && typeof s.locationCoords === 'object' ? s.locationCoords : {};
  s.campusCentre = s.campusCentre || null;
  // Counters never go backwards, so deleted IDs are not reused.
  const counters = { ...(s.counters || {}) };
  Object.entries(PREFIXES).forEach(([pre, list]) => { counters[pre] = Math.max(counters[pre] || 0, ...s[list].map((r) => idNum(r.id)), 0); });
  counters.BIN = Math.max(counters.BIN || 0, s.bins.length);
  s.counters = counters;
  return s;
}

// Returns { state, notice } where notice is null | 'migrated' | 'corrupt'.
export function loadState() {
  const raw = get(KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') return { state: normaliseState(p), notice: null };
    } catch { /* fall through */ }
    set(`ecotrack.corrupt.${Date.now()}`, raw); // keep the unreadable copy, never silently discard it
    return { state: buildInitialData(), notice: 'corrupt' };
  }
  const v1 = get(KEY_V1);
  if (v1) {
    if (!get(BACKUP_V1)) set(BACKUP_V1, v1); // the old data is archived, never deleted
    return { state: buildInitialData(), notice: 'migrated' };
  }
  return { state: buildInitialData(), notice: null };
}

export function saveState(state) { return set(KEY, JSON.stringify(state)); }
export const hasBackup = () => !!get(BACKUP_V1);
export const readBackup = () => get(BACKUP_V1);
export function clearState() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
