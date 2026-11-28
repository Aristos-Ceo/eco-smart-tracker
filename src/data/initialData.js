// Category model: `fill` = % of bin capacity used per item, `kg` = estimated weight per item.
export const CATEGORIES = {
  battery: { label: 'Batteries', depositLabel: 'Batteries', fill: 1.5, kg: 0.1 },
  charger: { label: 'Chargers', depositLabel: 'Broken chargers', fill: 3, kg: 0.2 },
  cable: { label: 'Cables', depositLabel: 'USB cables', fill: 1, kg: 0.08 },
  other: { label: 'Other accessories', depositLabel: 'Earphones and small accessories', fill: 0.8, kg: 0.04 },
};
export const CAT_KEYS = Object.keys(CATEGORIES);
export const TEAMS = ['Campus Facilities Team A', 'Campus Facilities Team B', 'Sanitation and Waste Unit'];

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;
export const emptyContents = () => ({ battery: 0, charger: 0, cable: 0, other: 0 });
export const calcFill = (c) => round1(CAT_KEYS.reduce((s, k) => s + (c[k] || 0) * CATEGORIES[k].fill, 0));
export const calcKg = (c) => round2(CAT_KEYS.reduce((s, k) => s + (c[k] || 0) * CATEGORIES[k].kg, 0));
export const countItems = (c) => CAT_KEYS.reduce((s, k) => s + (c[k] || 0), 0);

const pad = (n, w = 4) => String(n).padStart(w, '0');

export function buildInitialData() {
  const now = Date.now();
  const DAY = 864e5;
  const ago = (d) => new Date(now - d * DAY).toISOString();

  const defs = [
    { id: 'BIN-001', location: 'Lecture Hall A', contents: { battery: 8, charger: 4, cable: 8, other: 4 } },
    { id: 'BIN-002', location: 'Lecture Hall B', contents: { battery: 14, charger: 8, cable: 12, other: 6 } },
    { id: 'BIN-003', location: 'Lecture Hall C', contents: { battery: 18, charger: 10, cable: 14, other: 8 } },
    { id: 'BIN-004', location: 'Science Laboratory', contents: { battery: 20, charger: 12, cable: 18, other: 9 } },
    { id: 'BIN-005', location: 'ICT Building', contents: { battery: 4, charger: 2, cable: 4, other: 2 } },
  ];
  const locOf = Object.fromEntries(defs.map((d) => [d.id, d.location]));

  // Spread a contents object over a few simulated disposal events in a date window.
  let jit = 0;
  const eventsFrom = (binId, contents, fromDay, toDay) => {
    const out = [];
    CAT_KEYS.forEach((k, ki) => {
      let left = contents[k];
      for (let p = 0; p < 3 && left > 0; p++) {
        const q = p === 2 ? left : Math.min(left, Math.max(1, Math.round(contents[k] / 3)));
        left -= q;
        const d = toDay + ((fromDay - toDay) * ((ki * 3 + p) % 7)) / 7 + ((jit++ * 37) % 100) * 0.004;
        out.push({ binId, category: k, quantity: q, fillAdded: round1(q * CATEGORIES[k].fill), timestamp: ago(d), source: 'simulated' });
      }
    });
    return out;
  };

  let events = [];
  defs.forEach((d) => { events = events.concat(eventsFrom(d.id, d.contents, 14, 0.2)); });

  // Historical collections (already collected).
  const history = [
    { bin: 'BIN-001', d: 150, c: { battery: 20, charger: 12, cable: 22, other: 10 }, rec: 'REC-02' },
    { bin: 'BIN-002', d: 120, c: { battery: 20, charger: 10, cable: 22, other: 12 }, rec: 'REC-02' },
    { bin: 'BIN-004', d: 95, c: { battery: 24, charger: 12, cable: 16, other: 9 }, rec: 'REC-02' },
    { bin: 'BIN-005', d: 60, c: { battery: 20, charger: 12, cable: 20, other: 10 }, rec: 'REC-02' },
    { bin: 'BIN-003', d: 35, c: { battery: 22, charger: 11, cable: 18, other: 10 }, rec: 'REC-02' },
    { bin: 'BIN-001', d: 20, c: { battery: 22, charger: 11, cable: 18, other: 10 }, rec: 'REC-02' },
    { bin: 'BIN-002', d: 3, c: { battery: 22, charger: 11, cable: 18, other: 10 }, rec: null },
  ];
  const collections = [];
  const deliveries = [];
  const pastAlerts = [];
  history.forEach((h, i) => {
    events = events.concat(eventsFrom(h.bin, h.c, h.d + 14, h.d + 0.5));
    const id = `COL-${pad(i + 1)}`;
    const alertId = `ALT-${pad(i + 1)}`;
    pastAlerts.push({ id: alertId, binId: h.bin, location: locOf[h.bin], capacity: Math.min(100, calcFill(h.c)), priority: 'High', createdAt: ago(h.d + 1.2), status: 'Resolved', resolvedAt: ago(h.d) });
    const primary = CAT_KEYS.slice().sort((a, b) => h.c[b] - h.c[a])[0];
    const col = {
      id, binId: h.bin, location: locOf[h.bin], alertId, status: 'COLLECTED',
      createdAt: ago(h.d + 1), scheduledFor: ago(h.d + 0.5).slice(0, 10), team: TEAMS[i % TEAMS.length],
      collectedAt: ago(h.d), items: countItems(h.c), breakdown: { ...h.c }, quantityKg: calcKg(h.c),
      primaryCategory: primary, capacityAtCollection: Math.min(100, calcFill(h.c)), deliveryId: null,
    };
    if (h.rec) {
      const did = `DEL-${pad(deliveries.length + 1)}`;
      col.deliveryId = did;
      deliveries.push({
        id: did, collectionId: id, binId: h.bin, recyclerId: h.rec, weightKg: col.quantityKg,
        dispatchDate: ago(h.d - 0.5).slice(0, 10), reference: `REF-SAMPLE-${pad(deliveries.length + 1, 3)}`,
        status: 'DELIVERED', createdAt: ago(h.d - 0.3), dispatchedAt: ago(h.d - 0.5), deliveredAt: ago(h.d - 1),
      });
    }
    collections.push(col);
  });

  // One open request for the nearly-full lab bin.
  const bin4 = defs.find((d) => d.id === 'BIN-004');
  const cap4 = Math.min(100, calcFill(bin4.contents));
  const activeAlertId = `ALT-${pad(history.length + 1)}`;
  const alerts = [{ id: activeAlertId, binId: 'BIN-004', location: bin4.location, capacity: cap4, priority: 'High', createdAt: ago(1), status: 'Active' }, ...pastAlerts.reverse()];
  collections.push({
    id: `COL-${pad(collections.length + 1)}`, binId: 'BIN-004', location: bin4.location, alertId: activeAlertId, status: 'PENDING',
    createdAt: ago(0.5), scheduledFor: null, team: null, collectedAt: null, items: 0, breakdown: null, quantityKg: 0,
    primaryCategory: null, capacityAtCollection: null, deliveryId: null,
  });

  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const total = events.length;
  events = events.map((e, i) => ({ id: `EVT-${pad(total - i)}`, ...e }));

  const bins = defs.map((d) => ({
    id: d.id, location: d.location, contents: { ...d.contents }, capacity: Math.min(100, calcFill(d.contents)),
    accepts: CAT_KEYS.slice(), lastUpdate: (events.find((e) => e.binId === d.id) || { timestamp: ago(0.1) }).timestamp,
  }));

  const recyclers = [
    { id: 'REC-01', name: 'Illustrative Facility A (battery recovery)', location: 'Sample location, Lagos', accepts: ['battery'], contact: 'Not verified', verified: false },
    { id: 'REC-02', name: 'Illustrative Facility B (general e-waste)', location: 'Sample location, Lagos', accepts: ['battery', 'charger', 'cable', 'other'], contact: 'Not verified', verified: false },
    { id: 'REC-03', name: 'Illustrative Facility C (cables and chargers)', location: 'Sample location, Ibadan', accepts: ['charger', 'cable', 'other'], contact: 'Not verified', verified: false },
  ];

  return { bins, events, alerts, collections, recyclers, deliveries };
}
