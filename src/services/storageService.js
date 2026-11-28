import { emptyContents } from '../data/initialData.js';

const KEY = 'ecotrack.state.v1';
const LISTS = ['bins', 'events', 'alerts', 'collections', 'recyclers', 'deliveries'];

// Returns the saved state, or null when nothing valid is stored (corrupt JSON, missing lists...).
export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return null;
    for (const k of LISTS) if (!Array.isArray(p[k])) return null;
    if (p.bins.length === 0) return null;
    p.bins = p.bins.map((b) => ({
      ...b,
      capacity: Math.min(100, Math.max(0, Number(b.capacity) || 0)),
      contents: { ...emptyContents(), ...(b.contents || {}) },
      accepts: Array.isArray(b.accepts) ? b.accepts : ['battery', 'charger', 'cable', 'other'],
    }));
    return p;
  } catch {
    return null;
  }
}

export function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
}

export function clearState() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
