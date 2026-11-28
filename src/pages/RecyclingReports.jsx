import { useState } from 'react';
import { Download, Truck, PackageCheck, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Badge, EmptyState, TableWrap, DEL_TONE } from '../components/ui.jsx';
import { CategoryDoughnut, LocationBar, MonthlyChart } from '../components/Charts.jsx';
import { recyclerAccepts } from '../services/simulationService.js';
import { locationTotals, downloadCsv, EXPORTS } from '../services/reportService.js';
import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { fmtDate, fmtDateTime, todayStr, plural } from '../services/format.js';
import { Boxes, Recycle, Clock } from 'lucide-react';

export default function RecyclingReports() {
  const { state, stats, actions } = useApp();
  const [form, setForm] = useState({ collectionId: '', recyclerId: '', weightKg: '', dispatchDate: todayStr(), reference: '' });
  const [errors, setErrors] = useState({});
  const [exp, setExp] = useState('summary');

  const batches = state.collections.filter((c) => c.status === 'COLLECTED' && !c.deliveryId);
  const batch = state.collections.find((c) => c.id === form.collectionId);
  const recName = (id) => state.recyclers.find((r) => r.id === id)?.name || id;
  const nextRef = () => `REF-${new Date().getFullYear()}-${String(state.deliveries.length + 1).padStart(3, '0')}`;

  const pickBatch = (id) => {
    const c = state.collections.find((x) => x.id === id);
    setForm((f) => ({ ...f, collectionId: id, weightKg: c ? c.quantityKg : '', reference: f.reference || nextRef(), recyclerId: '' }));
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
    if (r.ok) setForm({ collectionId: '', recyclerId: '', weightKg: '', dispatchDate: todayStr(), reference: '' });
  };

  const steps = [
    ['Waste deposited by students', plural(stats.totalItems, 'item')],
    ['Recorded by the bin', plural(state.events.length, 'event')],
    ['Collection alert generated', plural(state.alerts.length, 'alert')],
    ['Collection scheduled', plural(state.collections.filter((c) => c.status !== 'PENDING').length, 'request')],
    ['Waste collected', plural(stats.completed, 'batch', 'batches')],
    ['Assigned to a recycler', plural(state.deliveries.length, 'delivery', 'deliveries')],
    ['Delivery confirmed', `${stats.deliveredCount} delivered`],
    ['Collection record completed', plural(stats.deliveredCount, 'record')],
  ];

  const activity = [
    ...state.events.map((e) => ({ t: e.timestamp, type: 'Disposal', tone: 'neutral', text: `${e.quantity} x ${CATEGORIES[e.category]?.depositLabel} in ${e.binId}` })),
    ...state.collections.map((c) => ({ t: c.createdAt, type: 'Request', tone: 'warn', text: `${c.id} created for ${c.binId}` })),
    ...state.collections.filter((c) => c.collectedAt).map((c) => ({ t: c.collectedAt, type: 'Collected', tone: 'ok', text: `${c.binId} collected (${c.quantityKg} kg)` })),
    ...state.deliveries.map((d) => ({ t: d.deliveredAt || d.dispatchedAt || d.createdAt, type: d.status === 'DELIVERED' ? 'Delivered' : 'Delivery', tone: 'info', text: `${d.reference}: ${d.status.toLowerCase()}` })),
  ].sort((a, b) => new Date(b.t) - new Date(a.t)).slice(0, 12);

  const doExport = () => { const x = EXPORTS[exp]; downloadCsv(x.file, x.fn(state)); };

  return (
    <>
      <PageHeader title="Recycling and reports" subtitle="Reverse logistics from campus bin to recycling destination, with reports you can export.">
        <select className="input w-48" value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Report to export">
          {Object.entries(EXPORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button className="btn-primary" onClick={doExport}><Download size={16} /> Export CSV</button>
      </PageHeader>

      <Card title="Reverse-logistics workflow" subtitle="Live counts from your records">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map(([l, v], i) => (
            <li key={l} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">{i + 1}</span>
              <div><p className="text-[13px] font-medium leading-tight">{l}</p><p className="tnum mt-0.5 text-xs text-muted">{v}</p></div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2" title="Recycling destinations" subtitle="Illustrative sample facilities">
          <div className="mb-3 flex gap-2 rounded-lg bg-warn/10 p-3 text-xs text-[#98650f]">
            <ShieldAlert size={15} className="mt-0.5 shrink-0" />
            <span>These facilities are placeholders for the prototype. They are not verified, certified or partnered with the university.</span>
          </div>
          <ul className="space-y-3">
            {state.recyclers.map((r) => (
              <li key={r.id} className="rounded-lg border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <Badge tone="neutral">Unverified</Badge>
                </div>
                <p className="mt-1 text-xs text-muted">{r.location}. Contact: {r.contact}</p>
                <p className="mt-1.5 text-xs text-muted">Accepts: {r.accepts.map((k) => CATEGORIES[k].label).join(', ')}</p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-3" title="Assign a collected batch" subtitle="Creates a delivery with status AWAITING DISPATCH">
          {batches.length === 0 && <p className="mb-3 rounded-lg bg-surface p-3 text-xs text-muted">No unassigned batches. Mark a collection as collected first.</p>}
          <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="batch">Collected batch</label>
              <select id="batch" className="input" value={form.collectionId} onChange={(e) => pickBatch(e.target.value)}>
                <option value="">Select a batch</option>
                {batches.map((c) => <option key={c.id} value={c.id}>{c.id}, {c.binId} ({c.quantityKg} kg)</option>)}
              </select>
              {errors.collectionId && <p className="err">{errors.collectionId}</p>}
            </div>
            <div>
              <label className="label" htmlFor="rec">Recycling destination</label>
              <select id="rec" className="input" value={form.recyclerId} onChange={(e) => setForm({ ...form, recyclerId: e.target.value })}>
                <option value="">Select a destination</option>
                {state.recyclers.map((r) => {
                  const okc = !batch || recyclerAccepts(r, batch);
                  return <option key={r.id} value={r.id} disabled={!okc}>{r.name}{okc ? '' : ' (does not accept this batch)'}</option>;
                })}
              </select>
              {errors.recyclerId && <p className="err">{errors.recyclerId}</p>}
            </div>
            <div>
              <label className="label" htmlFor="wt">Estimated weight (kg)</label>
              <input id="wt" type="number" step="0.01" min="0" className="input" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
              {errors.weightKg && <p className="err">{errors.weightKg}</p>}
            </div>
            <div>
              <label className="label" htmlFor="dd">Dispatch date</label>
              <input id="dd" type="date" className="input" value={form.dispatchDate} onChange={(e) => setForm({ ...form, dispatchDate: e.target.value })} />
              {errors.dispatchDate && <p className="err">{errors.dispatchDate}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="ref">Delivery reference number</label>
              <input id="ref" className="input" placeholder="e.g. REF-2026-001" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              {errors.reference && <p className="err">{errors.reference}</p>}
            </div>
            <div className="sm:col-span-2 flex justify-end"><button className="btn-primary" type="submit"><Truck size={16} /> Assign for delivery</button></div>
          </form>
        </Card>
      </div>

      <Card className="mt-4" title="Deliveries" subtitle="AWAITING DISPATCH, then IN TRANSIT, then DELIVERED" pad={false}>
        {state.deliveries.length === 0 ? <EmptyState icon={Truck} title="No deliveries yet" text="Assign a collected batch to a destination to start tracking." /> : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Delivery</th><th>Reference</th><th>Batch</th><th>Destination</th><th>Weight</th><th>Dispatch</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {state.deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium">{d.id}</td><td>{d.reference}</td><td>{d.collectionId}<span className="block text-xs text-muted">{d.binId}</span></td>
                    <td className="min-w-[200px] max-w-[220px] whitespace-normal text-xs">{recName(d.recyclerId)}</td><td className="tnum">{d.weightKg} kg</td><td>{fmtDate(d.dispatchDate)}</td>
                    <td><Badge tone={DEL_TONE[d.status]}>{d.status}</Badge></td>
                    <td className="text-right">
                      {d.status === 'AWAITING DISPATCH' && <button className="btn-primary btn-sm" onClick={() => actions.advanceDelivery({ id: d.id })}><Truck size={14} /> Mark dispatched</button>}
                      {d.status === 'IN TRANSIT' && <button className="btn-primary btn-sm" onClick={() => actions.advanceDelivery({ id: d.id })}><PackageCheck size={14} /> Confirm delivery</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      <h2 className="h-section mb-4 mt-8">Reports and analytics</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Boxes} label="Total e-waste recorded" value={stats.totalItems} hint="Items deposited (simulated)" />
        <StatCard icon={Recycle} label="Completed collections" value={stats.completed} hint={`${stats.collectedKg} kg collected`} />
        <StatCard icon={Clock} label="Pending deliveries" value={stats.pendingDeliveries} hint={`${plural(stats.unassigned, 'batch', 'batches')} not yet assigned`} tone={stats.pendingDeliveries ? 'warn' : 'ok'} />
        <StatCard icon={PackageCheck} label="Delivered" value={stats.deliveredCount} hint={`${stats.perf.deliveryRate}% of deliveries`} />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Waste by category"><CategoryDoughnut totals={stats.catTotals} /></Card>
        <Card title="Waste by location" subtitle="Items deposited"><LocationBar rows={locationTotals(state)} /></Card>
        <Card title="Historical activity"><MonthlyChart series={stats.monthly} /></Card>
      </div>
      <Card className="mt-4" title="Activity log" subtitle="Latest records across disposal, collection and delivery" pad={false}>
        <TableWrap>
          <table className="tbl">
            <thead><tr><th>Time</th><th>Type</th><th>Details</th></tr></thead>
            <tbody>{activity.map((a, i) => <tr key={i}><td className="whitespace-nowrap">{fmtDateTime(a.t)}</td><td><Badge tone={a.tone}>{a.type}</Badge></td><td>{a.text}</td></tr>)}</tbody>
          </table>
        </TableWrap>
      </Card>
    </>
  );
}
