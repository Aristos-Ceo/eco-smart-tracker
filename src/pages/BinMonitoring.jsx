import { useState } from 'react';
import { Search, Play, RotateCcw, Cpu, Send, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, Badge, ProgressBar, EmptyState, CAT_ICON, TableWrap } from '../components/ui.jsx';
import { statusOf, round1 } from '../services/simulationService.js';
import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { fmtDateTime } from '../services/format.js';

const FILTERS = [['all', 'All'], ['normal', 'Normal'], ['approaching', 'Approaching'], ['required', 'Collection required']];

export default function BinMonitoring() {
  const { state, actions, resetAll } = useApp();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ binId: '', category: '', quantity: 1 });
  const [errors, setErrors] = useState({});

  const counts = (id) => state.events.filter((e) => e.binId === id).length;
  const bins = state.bins.filter((b) => (filter === 'all' || statusOf(b.capacity).key === filter) && `${b.id} ${b.location}`.toLowerCase().includes(q.trim().toLowerCase()));
  const selBin = state.bins.find((b) => b.id === form.binId);
  const cat = CATEGORIES[form.category];
  const qty = Number(form.quantity);
  const preview = selBin && cat && qty > 0 ? Math.min(100, round1(selBin.capacity + qty * cat.fill)) : null;

  const submit = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.binId) err.binId = 'Select a bin.';
    if (!form.category) err.category = 'Select a waste category.';
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) err.quantity = 'Enter a whole number from 1 to 50.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const r = actions.deposit(form);
    if (r.ok) setForm((f) => ({ ...f, quantity: 1 }));
  };

  const reset = () => { if (window.confirm('Reset the simulation? All bins, alerts, collections and deliveries return to the demonstration data.')) resetAll(); };

  return (
    <>
      <PageHeader title="Smart bin monitoring" subtitle="Capacity, status and disposal activity for every collection bin. Readings are simulated.">
        <button className="btn-ghost" onClick={() => actions.demoEvents()}><Play size={16} /> Generate sample events</button>
        <button className="btn-ghost" onClick={reset}><RotateCcw size={16} /> Reset simulation</button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-72">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search by bin ID or location" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bins" />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`btn btn-sm ${filter === k ? 'bg-forest text-white' : 'border border-line bg-white text-ink hover:bg-surface'}`}>{l}</button>
          ))}
        </div>
      </div>

      {bins.length === 0 ? <div className="card"><EmptyState title="No bins match" text="Try a different search or status filter." /></div> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {bins.map((b) => {
            const st = statusOf(b.capacity);
            return (
              <div key={b.id} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="h-card">{b.id}</p>
                    <p className="text-sm text-muted">{b.location}</p>
                  </div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <div className="stat mt-4">{Math.round(b.capacity)}<span className="text-lg text-muted">%</span></div>
                <div className="mt-2"><ProgressBar value={b.capacity} tone={st.tone} /></div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {b.accepts.map((k) => { const I = CAT_ICON[k]; return <span key={k} className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 text-[11px] text-muted"><I size={11} />{CATEGORIES[k].label}</span>; })}
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                  <div><dt className="text-muted">Disposal events</dt><dd className="tnum mt-0.5 text-sm font-semibold">{counts(b.id)}</dd></div>
                  <div><dt className="text-muted">Last simulated update</dt><dd className="mt-0.5 text-sm font-semibold">{fmtDateTime(b.lastUpdate)}</dd></div>
                </dl>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Simulate a waste deposit" subtitle="Acts as the sensor reading a real bin would send">
          <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="bin">Collection bin</label>
              <select id="bin" className="input" value={form.binId} onChange={(e) => setForm({ ...form, binId: e.target.value })}>
                <option value="">Select a bin</option>
                {state.bins.map((b) => <option key={b.id} value={b.id}>{b.id}, {b.location} ({Math.round(b.capacity)}%)</option>)}
              </select>
              {errors.binId && <p className="err">{errors.binId}</p>}
            </div>
            <div>
              <label className="label" htmlFor="cat">Waste category</label>
              <select id="cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="">Select a category</option>
                {CAT_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].depositLabel}</option>)}
              </select>
              {errors.category && <p className="err">{errors.category}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="qty">Quantity (items)</label>
              <div className="flex flex-wrap items-center gap-2">
                <input id="qty" type="number" min="1" max="50" className="input w-28" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                {[1, 5, 10, 20].map((n) => <button type="button" key={n} className="btn-ghost btn-sm" onClick={() => setForm({ ...form, quantity: n })}>{n}</button>)}
              </div>
              {errors.quantity && <p className="err">{errors.quantity}</p>}
            </div>
            <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted tnum">
                {preview !== null ? <>Estimated fill: {Math.round(selBin.capacity)}% to <strong className="text-ink">{preview}%</strong></> : 'Choose a bin, category and quantity to preview the new fill level.'}
              </p>
              <button type="submit" className="btn-primary"><Send size={16} /> Submit deposit</button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-2" title="How sensing works in a real deployment">
          <div className="space-y-3 text-sm text-muted">
            <p className="flex gap-2"><Cpu size={16} className="mt-0.5 shrink-0 text-leaf" /><span>An ultrasonic sensor measures the distance to the waste surface and estimates the fill level. It cannot tell what type of waste was deposited.</span></p>
            <p>In this prototype the category comes from the administrator's selection. A real bin would need labelled compartments or another identification method.</p>
            <p>ESP32 boards could later publish readings over Wi-Fi using MQTT. MQTT is not implemented here.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4" title="Disposal event log" subtitle="Most recent simulated events" pad={false}>
        {state.events.length === 0 ? <EmptyState icon={Clock} title="No events recorded" text="Submit a deposit to create the first event." /> : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Event</th><th>Time</th><th>Bin</th><th>Category</th><th>Items</th><th>Fill added</th><th>Source</th></tr></thead>
              <tbody>
                {state.events.slice(0, 10).map((e) => (
                  <tr key={e.id}>
                    <td className="font-medium">{e.id}</td><td>{fmtDateTime(e.timestamp)}</td><td>{e.binId}</td>
                    <td>{CATEGORIES[e.category]?.depositLabel}</td><td className="tnum">{e.quantity}</td><td className="tnum">+{e.fillAdded}%</td>
                    <td><Badge tone="neutral">Simulated</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>
    </>
  );
}
