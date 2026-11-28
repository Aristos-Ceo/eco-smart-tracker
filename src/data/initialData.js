// ECO-TRACK data model: categories, the 20 Anchor University collection points and the demonstration dataset.
// Everything generated here is SIMULATED demonstration data. It is deterministic (no Math.random).

// `fill` = % of bin capacity used per item, `kg` = estimated weight per item.
export const CATEGORIES = {
  battery: { label: 'Batteries', depositLabel: 'Batteries', fill: 1.5, kg: 0.1 },
  charger: { label: 'Chargers', depositLabel: 'Broken chargers', fill: 3, kg: 0.2 },
  cable: { label: 'Cables', depositLabel: 'USB cables', fill: 1, kg: 0.08 },
  other: { label: 'Other accessories', depositLabel: 'Earphones and small accessories', fill: 0.8, kg: 0.04 },
};
export const CAT_KEYS = Object.keys(CATEGORIES);
export const TEAMS = ['Campus Facilities Team A', 'Campus Facilities Team B', 'Sanitation and Waste Unit'];

export const SOURCE_SIM = 'SIMULATED_IOT';
export const SOURCE_MANUAL = 'MANUAL_OBSERVATION';
export const ACTIVE_STATUS = 'Active (demonstration)';
export const OP_STATUSES = [ACTIVE_STATUS, 'Under maintenance', 'Inactive'];
export const CONDITIONS = ['Good', 'Needs cleaning', 'Damaged', 'Full', 'Other'];
export const INSPECTION_METHODS = ['Manual Inspection', 'Simulated Sensor Reading'];

export const GROUPS = {
  academic: { label: 'Academic & Lecture Facilities', short: 'Academic facilities' },
  admin: { label: 'Administration', short: 'Administration' },
  hostel: { label: 'Student Accommodation', short: 'Hostels' },
  food: { label: 'Food & Refreshment Outlets', short: 'Food outlets' },
  other: { label: 'Other Campus Facilities', short: 'Other facilities' },
};
export const GROUP_KEYS = Object.keys(GROUPS);

// Regional (Lagos) fallback view for the map. This is NOT a campus coordinate.
export const DEFAULT_MAP_VIEW = { lat: 6.5244, lng: 3.3792, zoom: 10 };

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
export const pad = (n, w = 4) => String(n).padStart(w, '0');
export const emptyContents = () => ({ battery: 0, charger: 0, cable: 0, other: 0 });
export const calcFill = (c) => round1(CAT_KEYS.reduce((s, k) => s + (c[k] || 0) * CATEGORIES[k].fill, 0));
export const calcKg = (c) => round2(CAT_KEYS.reduce((s, k) => s + (c[k] || 0) * CATEGORIES[k].kg, 0));
export const countItems = (c) => CAT_KEYS.reduce((s, k) => s + (c[k] || 0), 0);

// The 20 proposed collection points. Names are kept exactly as supplied. IDs are permanent.
export const CAMPUS_LOCATIONS = [
  ['A Block', 'academic'], ['B Block', 'academic'], ['C Block', 'academic'], ['D Block', 'academic'], ['E Block', 'academic'],
  ['Admin Block', 'admin'],
  ['Purity Hostel — Female', 'hostel'], ['Patience Hostel — Female', 'hostel'], ['Guest House — Executive', 'hostel'],
  ['Progress Hostel — Male', 'hostel'], ['Peculiar Hostel — Female', 'hostel'], ['Peace Hostel — Male', 'hostel'],
  ['Cafeteria A', 'food'], ['Cafeteria B', 'food'], ['Clevey', 'food'], ['Annex Cafe', 'food'],
  ['Annex Auditorium', 'other'], ['Back of Faculty', 'other'], ['Campus Supermarket', 'other'], ['Sports Centre', 'other'],
].map(([name, group], i) => ({ id: `LOC-${pad(i + 1, 3)}`, binId: `AUB-${pad(i + 1, 3)}`, name, group }));

export const makeBin = (loc, contents = emptyContents(), extra = {}) => ({
  id: loc.binId, locationId: loc.id, location: loc.name, group: loc.group, operationalStatus: ACTIVE_STATUS,
  contents, capacity: 0, capacityAt: null, observedFill: null, observedAt: null, lastUpdate: null,
  accepts: CAT_KEYS.slice(), ...extra,
});

export const RECYCLERS = [
  { id: 'REC-01', name: 'Illustrative Facility A (battery recovery)', location: 'Sample location, Lagos', accepts: ['battery'], contact: 'Not verified', verified: false },
  { id: 'REC-02', name: 'Illustrative Facility B (general e-waste)', location: 'Sample location, Lagos', accepts: ['battery', 'charger', 'cable', 'other'], contact: 'Not verified', verified: false },
  { id: 'REC-03', name: 'Illustrative Facility C (cables and chargers)', location: 'Sample location, Ibadan', accepts: ['charger', 'cable', 'other'], contact: 'Not verified', verified: false },
];

// Current item counts per bin [batteries, chargers, cables, other] - controls the demo story.
const SEED = {
  'AUB-001': [4, 2, 4, 2], 'AUB-002': [8, 5, 8, 4], 'AUB-003': [10, 6, 10, 5], 'AUB-004': [18, 9, 12, 7], 'AUB-005': [6, 3, 6, 3],
  'AUB-006': [5, 3, 5, 2], 'AUB-007': [20, 10, 12, 5], 'AUB-008': [12, 7, 10, 6], 'AUB-009': [2, 1, 3, 1], 'AUB-010': [14, 8, 12, 6],
  'AUB-011': [16, 9, 12, 8], 'AUB-012': [18, 10, 13, 7], 'AUB-013': [22, 11, 18, 9], 'AUB-014': [9, 5, 8, 4], 'AUB-015': [7, 4, 6, 3],
  'AUB-016': [3, 2, 3, 1], 'AUB-017': [6, 3, 5, 3], 'AUB-018': [3, 1, 3, 2], 'AUB-019': [16, 10, 14, 8], 'AUB-020': [2, 1, 2, 1],
};
const toC = (a) => ({ battery: a[0], charger: a[1], cable: a[2], other: a[3] });

export function buildInitialData() {
  const now = Date.now();
  const DAY = 864e5;
  const ago = (d) => new Date(now - d * DAY).toISOString();
  const defs = CAMPUS_LOCATIONS.map((l) => ({ loc: l, contents: toC(SEED[l.binId]) }));
  const nameOf = Object.fromEntries(CAMPUS_LOCATIONS.map((l) => [l.binId, l.name]));

  // Completed collections (oldest first). st = state of the linked delivery record.
  const history = [
    { bin: 'AUB-004', d: 60, c: [23, 11, 17, 10], rec: 'REC-02', st: 'DELIVERED' },
    { bin: 'AUB-013', d: 45, c: [22, 12, 18, 9], rec: 'REC-02', st: 'DELIVERED' },
    { bin: 'AUB-010', d: 25, c: [24, 12, 16, 9], rec: 'REC-02', st: 'DELIVERED' },
    { bin: 'AUB-016', d: 6, c: [22, 11, 18, 10], rec: 'REC-02', st: 'AWAITING DISPATCH' },
    { bin: 'AUB-001', d: 3, c: [21, 12, 18, 10], rec: 'REC-02', st: 'IN TRANSIT' },
    { bin: 'AUB-002', d: 1.5, c: [23, 12, 18, 8], rec: null, st: null },
  ];

  let jit = 0;
  const mk = (binId, contents, fromDay, toDay, collectionId) => {
    const out = [];
    CAT_KEYS.forEach((k, ki) => {
      const n = contents[k];
      if (!n) return;
      const parts = n >= 6 ? 2 : 1;
      let left = n;
      for (let p = 0; p < parts; p++) {
        const q = p === parts - 1 ? left : Math.ceil(n / parts);
        left -= q;
        const day = toDay + ((fromDay - toDay) * ((((ki * 2 + p) * 3 + jit++) % 8) + 0.5)) / 8.5;
        out.push({
          binId, category: k, quantity: q, weightKg: round2(q * CATEGORIES[k].kg), weightType: 'Estimated',
          fillAdded: round1(q * CATEGORIES[k].fill), timestamp: ago(day), source: SOURCE_SIM, verified: false,
          evidenceRef: '', notes: '', collectionId,
        });
      }
    });
    out.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    let cum = 0;
    out.forEach((e) => { cum += e.fillAdded; e.recordedFill = round1(Math.min(100, cum)); e.capacityAfter = e.recordedFill; });
    return out;
  };

  let events = [];
  const collections = [];
  const deliveries = [];
  const pastAlerts = [];
  history.forEach((h, i) => {
    const c = toC(h.c);
    const id = `COL-${pad(i + 1)}`;
    const fill = Math.min(100, calcFill(c));
    events = events.concat(mk(h.bin, c, h.d + 14, h.d + 0.5, id));
    pastAlerts.push({ id: `ALT-${pad(i + 1)}`, binId: h.bin, location: nameOf[h.bin], capacity: fill, priority: 'High', createdAt: ago(h.d + 1.2), status: 'Resolved', resolvedAt: ago(h.d), triggerSource: SOURCE_SIM });
    const primary = CAT_KEYS.slice().sort((a, b) => c[b] - c[a])[0];
    const col = {
      id, binId: h.bin, location: nameOf[h.bin], alertId: `ALT-${pad(i + 1)}`, status: 'COLLECTED',
      createdAt: ago(h.d + 1), scheduledFor: ago(h.d + 0.5).slice(0, 10), team: TEAMS[i % TEAMS.length],
      collectedAt: ago(h.d), items: countItems(c), breakdown: { ...c }, quantityKg: calcKg(c), weightType: 'Estimated',
      primaryCategory: primary, capacityAtCollection: fill, deliveryId: null,
      source: SOURCE_SIM, verified: false, evidenceRef: '', notes: '',
    };
    if (h.st) {
      const n = deliveries.length + 1;
      const did = `DEL-${pad(n)}`;
      col.deliveryId = did;
      deliveries.push({
        id: did, collectionId: id, binId: h.bin, recyclerId: h.rec, weightKg: col.quantityKg, weightType: 'Estimated',
        dispatchDate: h.st === 'AWAITING DISPATCH' ? new Date(now + DAY).toISOString().slice(0, 10) : ago(h.d - 0.5).slice(0, 10),
        reference: `REF-SAMPLE-${pad(n, 3)}`, docRef: '', notes: '', status: h.st, createdAt: ago(h.d - 0.3),
        dispatchedAt: h.st === 'AWAITING DISPATCH' ? null : ago(h.d - 0.5), deliveredAt: h.st === 'DELIVERED' ? ago(h.d - 1) : null,
        source: SOURCE_SIM, verified: false, evidenceRef: '',
      });
    }
    collections.push(col);
  });

  // Current fill cycle of every bin (since its last collection).
  defs.forEach(({ loc, contents }) => {
    const last = history.filter((h) => h.bin === loc.binId).map((h) => h.d).sort((a, b) => a - b)[0];
    events = events.concat(mk(loc.binId, contents, last ? Math.min(14, last - 0.3) : 14, 0.2, null));
  });

  // One open request for the nearly-full Cafeteria A bin.
  const b13 = defs.find((d) => d.loc.binId === 'AUB-013');
  const cap13 = Math.min(100, calcFill(b13.contents));
  const activeAlertId = `ALT-${pad(history.length + 1)}`;
  const alerts = [{ id: activeAlertId, binId: 'AUB-013', location: b13.loc.name, capacity: cap13, priority: 'High', createdAt: ago(1), status: 'Active', triggerSource: SOURCE_SIM }, ...pastAlerts.reverse()];
  collections.push({
    id: `COL-${pad(collections.length + 1)}`, binId: 'AUB-013', location: b13.loc.name, alertId: activeAlertId, status: 'PENDING',
    createdAt: ago(0.5), scheduledFor: null, team: null, collectedAt: null, items: 0, breakdown: null, quantityKg: 0, weightType: 'Estimated',
    primaryCategory: null, capacityAtCollection: null, deliveryId: null, source: SOURCE_SIM, verified: false, evidenceRef: '', notes: '',
  });

  events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  events = events.map((e, i) => ({ id: `EVT-${pad(i + 1)}`, ...e })).reverse();

  const bins = defs.map(({ loc, contents }) => {
    const latest = events.find((e) => e.binId === loc.binId && !e.collectionId) || events.find((e) => e.binId === loc.binId);
    return makeBin(loc, { ...contents }, { capacity: Math.min(100, calcFill(contents)), capacityAt: latest.timestamp, lastUpdate: latest.timestamp });
  });

  const fillOf = (id) => bins.find((b) => b.id === id).capacity;
  const inspections = [
    ['AUB-013', 0.3, 'Full'], ['AUB-007', 0.8, 'Good'], ['AUB-004', 1.2, 'Good'], ['AUB-012', 2, 'Good'],
  ].map(([binId, d, condition], i) => ({
    id: `INS-${pad(i + 1)}`, binId, location: nameOf[binId], observedFill: fillOf(binId), condition, timestamp: ago(d),
    method: 'Simulated Sensor Reading', notes: 'Sample reading generated by the simulation.', source: SOURCE_SIM, verified: false, evidenceRef: '',
  }));

  return {
    schemaVersion: 2, bins, events, inspections, alerts, collections, recyclers: RECYCLERS.map((r) => ({ ...r })), deliveries,
    locationCoords: {}, campusCentre: null,
    counters: { EVT: events.length, INS: inspections.length, ALT: alerts.length, COL: collections.length, DEL: deliveries.length, BIN: bins.length },
  };
}
