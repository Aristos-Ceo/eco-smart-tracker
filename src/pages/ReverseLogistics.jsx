import { useState } from 'react';
import { Truck, PackageCheck, Boxes, Clock, ShieldAlert, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Badge, EmptyState, TableWrap, Notice, RecordBadges, DEL_TONE } from '../components/ui.jsx';
import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { recyclerAccepts } from '../services/selectors.js';
import { fmtDate, fmtDateTime, todayStr } from '../services/format.js';

const STEPS = ['Student disposal', 'Collection bin', 'Monitoring platform', 'Collection alert', 'Pickup scheduling', 'Waste collection', 'Recycler assignment', 'Transportation', 'Delivery confirmation'];
const blank = () => ({ collectionId: '', recyclerId: '', weightKg: '', weightType: 'Estimated', dispatchDate: todayStr(), reference: '', docRef: '' });
const summary = (bd) => (bd ? CAT_KEYS.filter((k) => bd[k] > 0).map((k) => `${CATEGORIES[k].label} ${bd[k]}`).join(' · ') : '-');

export default function ReverseLogistics() {
  const { state, stats, actions } = useApp();
  const [form, setForm] = useState(blank());
  const [errors, setErrors] = useState({});

  const batches = state.collections.filter((c) => c.status === 'COLLECTED' && !c.deliveryId);
  const batch = state.collections.find((c) => c.id === form.collectionId);
  const recName = (id) => state.recyclers.find((r) => r.id === id)?.name || id;
  const colOf = (id) => state.collections.find((c) => c.id === id);
  const nextRef = () => `REF-${new Date().getFullYear()}-${String(state.deliveries.length + 1).padStart(3, '0')}`;

  const pickBatch = (id) => {
    const c = colOf(id);
    setForm((f) => ({ ...f, collectionId: id, weightKg: c ? c.quantityKg : '', weightType: c?.weightType || 'Estimated', reference: f.reference || nextRef(), recyclerId: '' }));
  };

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.collectionId) err.collectionId = 'Select a collected batch.';
    if (!form.recyclerId) err.recyclerId = 'Select a recycling destination.';
    if (!(Number(form.weightKg) > 0)) err.weightKg = 'Enter a weight greater than 0.';
    if (!form.dispatchDate) err.dispatchDate = 'Choose a dispatch date.';
    if (!form.reference.trim()) err.reference = 'Enter a reference number.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const r = actions.createDelivery(form);
    if (r.ok) setForm(blank());
  };

  return (
    <>
      <PageHeader title="Reverse logistics" subtitle="Follow collected e-waste from the campus bin to an illustrative recycling destination." />

      <div className="card mb-6 p-5">
        <h2 className="h-card mb-3 text-ink">Campus reverse-logistics workflow</h2>
        <ol className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${i >= 6 ? 'border-forest bg-forest text-white' : 'border-line bg-surface text-ink'}`}><span className="tnum text-[10px] opacity-70">{i + 1}</span>{s}</span>
              {i < STEPS.length - 1 && <ArrowRight size={14} className="hidden text-muted lg:block" />}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-muted">Steps 1 to 6 happen on the bin monitoring and collection pages. Steps 7 to 9 are managed here.</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Boxes} label="Awaiting assignment" value={stats.unassigned} hint="Collected batches" tone="warn" />
        <StatCard icon={Clock} label="In progress" value={stats.pendingDeliveries} hint="Awaiting dispatch or in transit" tone="info" />
        <StatCard icon={PackageCheck} label="Delivered" value={stats.deliveredCount} hint={`${stats.perf.deliveryRate}% of deliveries`} />
        <StatCard icon={Truck} label="Delivery records" value={state.deliveries.length} hint="Sample and manual" />
      </div>

      <div className="mb-6"><Notice tone="warn" icon={ShieldAlert} title="Illustrative recycling destinations">
        The recyclers below are unverified sample records. They are not certified, and they are not partners of Anchor University. This system does not generate delivery receipts; any documentation reference is typed in by a user.
      </Notice></div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Assign a batch to a recycler" subtitle="Only collected batches that have not been assigned appear here.">
          {batches.length === 0 ? <EmptyState title="No batches awaiting assignment" text="Complete a collection on the Collection & Alerts page first." /> : (
            <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="d-batch">Collected batch</label>
                <select id="d-batch" className="input" value={form.collectionId} onChange={(e) => pickBatch(e.target.value)}>
                  <option value="">Select a batch</option>{batches.map((c) => <option key={c.id} value={c.id}>{c.id} - {c.binId} {c.location} ({c.items} items, {c.quantityKg} kg)</option>)}
                </select>{errors.collectionId && <p className="err">{errors.collectionId}</p>}
                {batch && <p className="mt-1.5 text-xs text-muted">{summary(batch.breakdown)} · collected {fmtDateTime(batch.collectedAt)} · {batch.team}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="d-rec">Recycling destination (illustrative)</label>
                <select id="d-rec" className="input" value={form.recyclerId} onChange={(e) => setForm({ ...form, recyclerId: e.target.value })} disabled={!batch}>
                  <option value="">Select a destination</option>{state.recyclers.map((r) => { const ok = !batch || recyclerAccepts(r, batch); return <option key={r.id} value={r.id} disabled={!ok}>{r.name}{ok ? '' : ' - does not accept all categories'}</option>; })}
                </select>{errors.recyclerId && <p className="err">{errors.recyclerId}</p>}
              </div>
              <div><label className="label" htmlFor="d-w">Weight (kg)</label><input id="d-w" type="number" min="0" step="0.01" className="input" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />{errors.weightKg && <p className="err">{errors.weightKg}</p>}</div>
              <div><label className="label" htmlFor="d-wt">Weight type</label><select id="d-wt" className="input" value={form.weightType} onChange={(e) => setForm({ ...form, weightType: e.target.value })}><option>Estimated</option><option>Measured</option></select></div>
              <div><label className="label" htmlFor="d-date">Dispatch date</label><input id="d-date" type="date" className="input" value={form.dispatchDate} onChange={(e) => setForm({ ...form, dispatchDate: e.target.value })} />{errors.dispatchDate && <p className="err">{errors.dispatchDate}</p>}</div>
              <div><label className="label" htmlFor="d-ref">Delivery reference</label><input id="d-ref" className="input" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />{errors.reference && <p className="err">{errors.reference}</p>}</div>
              <div className="sm:col-span-2"><label className="label" htmlFor="d-doc">Supporting documentation reference (optional)</label><input id="d-doc" className="input" placeholder="Only if a real document exists" value={form.docRef} onChange={(e) => setForm({ ...form, docRef: e.target.value })} /></div>
              <div className="flex justify-end sm:col-span-2"><button className="btn-primary" type="submit"><Truck size={16} /> Assign to recycler</button></div>
            </form>
          )}
        </Card>

        <Card className="lg:col-span-2" title="Recycling destinations" subtitle="Sample records for the prototype">
          <ul className="divide-y divide-line/70">
            {state.recyclers.map((r) => (
              <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-ink">{r.name}</p><Badge tone="warn">Unverified sample</Badge></div>
                <p className="mt-0.5 text-xs text-muted">{r.location} · accepts {r.accepts.map((k) => CATEGORIES[k].label).join(', ')}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Delivery tracking" subtitle="AWAITING DISPATCH, then IN TRANSIT, then DELIVERED" pad={false}>
        {state.deliveries.length === 0 ? <EmptyState title="No deliveries yet" text="Assign a collected batch to start tracking." /> : (
          <TableWrap><table className="tbl"><thead><tr><th>Delivery</th><th>Collection</th><th>Source bin / building</th><th>Categories</th><th>Weight</th><th>Collected</th><th>Team</th><th>Recycler (illustrative)</th><th>Dispatch</th><th>Reference</th><th>Status</th><th>Source</th><th className="text-right">Action</th></tr></thead>
            <tbody>{state.deliveries.map((d) => {
              const c = colOf(d.collectionId);
              return (
                <tr key={d.id}>
                  <td className="tnum font-semibold">{d.id}</td><td>{d.collectionId}</td><td>{d.binId} · {c?.location}</td><td><span className="block max-w-[14rem] truncate" title={summary(c?.breakdown)}>{summary(c?.breakdown)}</span></td>
                  <td>{d.weightKg} kg <span className="text-[11px] text-muted">({d.weightType})</span></td><td>{fmtDate(c?.collectedAt)}</td><td>{c?.team || '-'}</td><td>{recName(d.recyclerId)}</td><td>{fmtDate(d.dispatchDate)}</td><td>{d.reference}</td>
                  <td><Badge tone={DEL_TONE[d.status]}>{d.status}</Badge></td><td><RecordBadges rec={d} /></td>
                  <td className="text-right">{d.status === 'AWAITING DISPATCH' && <button className="btn-primary btn-sm" onClick={() => actions.advanceDelivery({ id: d.id })}>Mark dispatched</button>}
                    {d.status === 'IN TRANSIT' && <button className="btn-primary btn-sm" onClick={() => actions.advanceDelivery({ id: d.id })}>Confirm delivery</button>}
                    {d.status === 'DELIVERED' && <span className="text-xs text-muted">{fmtDate(d.deliveredAt)}</span>}</td>
                </tr>
              );
            })}</tbody></table></TableWrap>
        )}
      </Card>
    </>
  );
}
