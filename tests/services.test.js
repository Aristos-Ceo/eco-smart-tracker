import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInitialData, CAMPUS_LOCATIONS } from '../src/data/initialData.js';
import * as sim from '../src/services/simulationService.js';
import { currentFill, binStatus, statusOf } from '../src/services/selectors.js';
import { normaliseState } from '../src/services/storageService.js';
import { computeStats, eventsCsv } from '../src/services/reportService.js';

const fresh = () => buildInitialData();
const must = (r) => { assert.equal(r.ok, true, r.message); return r.state; };

test('20 permanent bins AUB-001..020', () => {
  const a = fresh(); const b = fresh();
  assert.equal(a.bins.length, 20);
  assert.deepEqual(a.bins.map((x) => x.id), b.bins.map((x) => x.id));
  assert.equal(a.bins[0].id, 'AUB-001'); assert.equal(a.bins[19].id, 'AUB-020');
  assert.equal(CAMPUS_LOCATIONS[6].name, 'Purity Hostel — Female');
});

test('capacity bands', () => {
  assert.equal(statusOf(69).key, 'normal'); assert.equal(statusOf(70).key, 'approaching');
  assert.equal(statusOf(89).key, 'approaching'); assert.equal(statusOf(90).key, 'required');
});

test('simulated deposit raises one alert at 90% and no duplicates', () => {
  let s = fresh();
  assert.equal(s.alerts.filter((a) => a.status === 'Active').length, 1); // AUB-013 only
  s = must(sim.deposit(s, { binId: 'AUB-007', category: 'charger', quantity: 4 }));
  assert.equal(s.alerts.filter((a) => a.binId === 'AUB-007' && a.status === 'Active').length, 0); // 88%
  const r = sim.deposit(s, { binId: 'AUB-007', category: 'battery', quantity: 2 });
  assert.equal(r.alertCreated, true);
  s = sim.deposit(r.state, { binId: 'AUB-007', category: 'cable', quantity: 1 }).state;
  assert.equal(s.alerts.filter((a) => a.binId === 'AUB-007' && a.status === 'Active').length, 1);
  assert.equal(s.events[0].source, 'SIMULATED_IOT');
  assert.equal(sim.createRequest(sim.createRequest(s, { binId: 'AUB-007' }).state, { binId: 'AUB-007' }).ok, false);
});

test('manual observation: no invented fill or weight', () => {
  let s = must(sim.manualObservation(fresh(), { binId: 'AUB-005', category: 'cable', quantity: 3, weightKg: '', observedFill: '', notes: 'x' }));
  const e = s.events[0];
  assert.equal(e.source, 'MANUAL_OBSERVATION'); assert.equal(e.recordedFill, null); assert.equal(e.weightKg, null); assert.equal(e.weightType, null);
  assert.equal(s.bins.find((b) => b.id === 'AUB-005').observedFill, null);
  s = must(sim.manualObservation(s, { binId: 'AUB-005', category: 'cable', quantity: 1, weightKg: 0.2, weightType: 'Measured', observedFill: 93 }));
  assert.equal(currentFill(s.bins.find((b) => b.id === 'AUB-005')).source, 'MANUAL_OBSERVATION');
  assert.equal(s.alerts.some((a) => a.binId === 'AUB-005' && a.status === 'Active' && a.triggerSource === 'MANUAL_OBSERVATION'), true);
  assert.equal(sim.manualObservation(s, { binId: 'AUB-005', category: 'cable', quantity: 1, observedFill: 120 }).ok, false);
});

test('collection completion keeps history, resets bin, records team', () => {
  let s = fresh();
  const evBefore = s.events.length;
  const pending = s.collections.find((c) => c.status === 'PENDING');
  s = must(sim.scheduleRequest(s, { id: pending.id, date: new Date().toLocaleDateString('en-CA'), team: 'Campus Facilities Team A' }));
  s = must(sim.completeCollection(s, { id: pending.id }));
  const bin = s.bins.find((b) => b.id === 'AUB-013');
  assert.equal(bin.capacity, 0); assert.equal(binStatus(bin).key, 'normal');
  assert.equal(s.events.length, evBefore);
  const col = s.collections.find((c) => c.id === pending.id);
  assert.equal(col.status, 'COLLECTED'); assert.equal(col.team, 'Campus Facilities Team A'); assert.ok(col.items > 0);
  assert.equal(s.alerts.some((a) => a.binId === 'AUB-013' && a.status === 'Active'), false);
});

test('reverse logistics workflow', () => {
  let s = fresh();
  const batch = s.collections.find((c) => c.status === 'COLLECTED' && !c.deliveryId);
  s = must(sim.createDelivery(s, { collectionId: batch.id, recyclerId: 'REC-02', weightKg: batch.quantityKg, dispatchDate: '2030-01-01', reference: 'REF-T-1' }));
  const d = s.deliveries[0];
  s = must(sim.advanceDelivery(s, { id: d.id }));
  s = must(sim.advanceDelivery(s, { id: d.id }));
  assert.equal(s.deliveries[0].status, 'DELIVERED'); assert.ok(s.deliveries[0].deliveredAt);
  assert.equal(sim.createDelivery(s, { collectionId: batch.id, recyclerId: 'REC-02', weightKg: 1, dispatchDate: '2030-01-01', reference: 'X' }).ok, false);
});

test('IDs are never reused after deletion', () => {
  let s = must(sim.deposit(fresh(), { binId: 'AUB-001', category: 'cable', quantity: 1 }));
  const id = s.events[0].id;
  s = must(sim.deleteRecord(s, { kind: 'events', id }));
  s = must(sim.deposit(s, { binId: 'AUB-001', category: 'cable', quantity: 1 }));
  assert.notEqual(s.events[0].id, id);
  // counters survive normalisation even if a counter is missing
  const n = normaliseState({ ...s, counters: {} });
  assert.ok(n.counters.EVT >= 172);
});

test('verification rules and delete integrity', () => {
  let s = must(sim.manualObservation(fresh(), { binId: 'AUB-002', category: 'battery', quantity: 2 }));
  const id = s.events[0].id;
  assert.equal(sim.updateRecord(s, { kind: 'events', id, changes: { verified: true } }).ok, false); // needs evidence
  s = must(sim.updateRecord(s, { kind: 'events', id, changes: { verified: true, evidenceRef: 'Sheet 4' } }));
  assert.equal(s.events[0].verified, true);
  const simId = s.events.find((e) => e.source === 'SIMULATED_IOT').id;
  assert.equal(sim.updateRecord(s, { kind: 'events', id: simId, changes: { verified: true, evidenceRef: 'x' } }).ok, false);
  const col = s.collections.find((c) => c.deliveryId);
  assert.equal(sim.deleteRecord(s, { kind: 'collections', id: col.id }).ok, false);
  s = must(sim.deleteRecord(s, { kind: 'deliveries', id: col.deliveryId }));
  assert.equal(s.collections.find((c) => c.id === col.id).deliveryId, null);
  assert.equal(sim.deleteRecord(s, { kind: 'collections', id: s.collections.find((c) => c.status === 'PENDING').id }).ok, false);
});

test('coordinates are never invented and csv neutralises formulas', () => {
  let s = fresh();
  assert.deepEqual(s.locationCoords, {});
  assert.equal(sim.setCoords(s, { binId: 'AUB-001', lat: 200, lng: 3 }).ok, false);
  s = must(sim.setCoords(s, { binId: 'AUB-001', lat: 6.6, lng: 3.3 }));
  assert.equal(s.locationCoords['AUB-001'].illustrative, false);
  s = must(sim.manualObservation(s, { binId: 'AUB-001', category: 'cable', quantity: 1, notes: '=HYPERLINK("x")' }));
  assert.ok(eventsCsv(s).includes("'=HYPERLINK"));
  assert.equal(computeStats(s).totalBins, 20);
});
