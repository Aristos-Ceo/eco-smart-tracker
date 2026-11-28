import { useState } from 'react';
import { Search, Play, Cpu, ClipboardPen, Clock, Eye } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, Badge, ProgressBar, EmptyState, CAT_ICON, TableWrap, Tabs, Chip, Notice, BatteryNotice, SourceBadge, REQ_TONE } from '../components/ui.jsx';
import ResetButton from '../components/ResetModal.jsx';
import { CATEGORIES, CAT_KEYS, GROUPS, GROUP_KEYS, OP_STATUSES } from '../data/initialData.js';
import { binStatus, currentFill, eventCount, binCollectionStatus, binKg, SOURCE_LABEL } from '../services/selectors.js';
import { round1 } from '../services/simulationService.js';
import { fmtDateTime, nowLocalInput, hashParam } from '../services/format.js';

const FILTERS = [['all', 'All'], ['normal', 'Normal'], ['approaching', 'Approaching'], ['required', 'Collection required'], ['nodata', 'No data / inactive']];

export default function BinMonitoring() {
  const { state, actions } = useApp();
  const preset = hashParam('bin');
  const [mode, setMode] = useState('sim');
  const [filter, setFilter] = useState('all');
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ binId: preset || '', category: '', quantity: 1 });
  const [man, setMan] = useState({ location: preset ? state.bins.find((b) => b.id === preset)?.location || '' : '', binId: preset || '', category: '', quantity: 1, weightKg: '', weightType: 'Estimated', timestamp: nowLocalInput(), observedFill: '', notes: '' });
  const [errors, setErrors] = useState({});

  const locations = [...new Set(state.bins.map((b) => b.location))];
  const binsAt = (loc) => state.bins.filter((b) => b.location === loc);
  const bins = state.bins.filter((b) => {
    const k = binStatus(b).key;
    const okFilter = filter === 'all' || k === filter || (filter === 'nodata' && (k === 'inactive' || k === 'nodata'));
    return okFilter && (group === 'all' || b.group === group) && `${b.id} ${b.location}`.toLowerCase().includes(q.trim().toLowerCase());
  });
  const selBin = state.bins.find((b) => b.id === form.binId);
  const cat = CATEGORIES[form.category];
  const qty = Number(form.quantity);
  const preview = selBin && cat && qty > 0 ? Math.min(100, round1(selBin.capacity + qty * cat.fill)) : null;

  const submitSim = (e) => {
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

  const submitManual = (e) => {
    e.preventDefault();
    const err = {};
    const n = Number(man.quantity);
    if (!man.binId) err.binId = 'Select a location and bin.';
    if (!man.category) err.category = 'Select a waste category.';
    if (!Number.isInteger(n) || n < 1) err.quantity = 'Enter a whole number of items (1 or more).';
    if (man.weightKg !== '' && !(Number(man.weightKg) > 0)) err.weightKg = 'Enter a weight above 0, or leave blank.';
    if (man.observedFill !== '' && !(Number(man.observedFill) >= 0 && Number(man.observedFill) <= 100)) err.observedFill = 'Enter 0 to 100, or leave blank.';
    if (!man.timestamp) err.timestamp = 'Enter the observation date and time.';
    setErrors(err);
    if (Object.keys(err).length) return;
    const r = actions.manualObservation({ ...man, timestamp: man.timestamp });
    if (r.ok) setMan((m) => ({ ...m, quantity: 1, weightKg: '', observedFill: '', notes: '', timestamp: nowLocalInput() }));
  };

  const recent = state.events.slice(0, 8);
  const locName = (id) => state.bins.find((b) => b.id === id)?.location || '';

  return (
    <>
      <PageHeader title="Smart bin monitoring" subtitle="Capacity, status and disposal activity for the 20 proposed collection points. Simulated readings and manual observations are recorded separately.">
        <button className="btn-ghost" onClick={() => actions.demoSequence()}><Play size={16} /> Run demo sequence</button>
        <ResetButton />
      </PageHeader>

      <div className="mb-5"><BatteryNotice /></div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3" title="Record waste disposal" subtitle="Both modes create a disposal record and update the bin. The data source label is kept on every record.">
          <Tabs value={mode} onChange={(m) => { setMode(m); setErrors({}); }} tabs={[['sim', 'Mode A: Simulated IoT'], ['manual', 'Mode B: Manual observation']]} />
          {mode === 'sim' ? (
            <form onSubmit={submitSim} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
              <div className="sm:col-span-3"><Notice icon={Cpu}>Simulates what a future ESP32 smart bin would report. Every event is marked <b>SIMULATED IOT READING</b>.</Notice></div>
              <div>
                <label className="label" htmlFor="s-bin">Collection bin</label>
                <select id="s-bin" className="input" value={form.binId} onChange={(e) => setForm({ ...form, binId: e.target.value })}>
                  <option value="">Select a bin</option>{state.bins.map((b) => <option key={b.id} value={b.id}>{b.id} - {b.location}</option>)}
                </select>{errors.binId && <p className="err">{errors.binId}</p>}
              </div>
              <div>
                <label className="label" htmlFor="s-cat">Waste category</label>
                <select id="s-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="">Select a category</option>{CAT_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].depositLabel}</option>)}
                </select>{errors.category && <p className="err">{errors.category}</p>}
              </div>
              <div>
                <label className="label" htmlFor="s-qty">Quantity (items)</label>
                <input id="s-qty" type="number" min="1" max="50" className="input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                {errors.quantity && <p className="err">{errors.quantity}</p>}
              </div>
              <div className="flex flex-col justify-between gap-3 sm:col-span-3 sm:flex-row sm:items-center">
                <p className="text-xs text-muted">{preview !== null ? <>Simulated capacity of {selBin.id}: {selBin.capacity}% to <b className="text-ink">{preview}%</b> (about {round1(qty * cat.kg)} kg)</> : 'Choose a bin, category and quantity to preview the new capacity.'}</p>
                <button className="btn-primary" type="submit"><Cpu size={16} /> Submit simulated deposit</button>
              </div>
            </form>
          ) : (
            <form onSubmit={submitManual} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
              <div className="sm:col-span-2"><Notice tone="warn" icon={ClipboardPen}>For real observations made on campus. Recorded as <b>MANUALLY RECORDED OBSERVATION</b>; nothing here claims a sensor measured it. Do not enter personal information.</Notice></div>
              <div>
                <label className="label" htmlFor="m-loc">Campus location</label>
                <select id="m-loc" className="input" value={man.location} onChange={(e) => { const l = e.target.value; const b = binsAt(l); setMan({ ...man, location: l, binId: b.length === 1 ? b[0].id : '' }); }}>
                  <option value="">Select a location</option>{locations.map((l) => <option key={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="m-bin">Bin ID</label>
                <select id="m-bin" className="input" value={man.binId} onChange={(e) => setMan({ ...man, binId: e.target.value })} disabled={!man.location}>
                  <option value="">Select a bin</option>{binsAt(man.location).map((b) => <option key={b.id} value={b.id}>{b.id}</option>)}
                </select>{errors.binId && <p className="err">{errors.binId}</p>}
              </div>
              <div>
                <label className="label" htmlFor="m-cat">Waste category</label>
                <select id="m-cat" className="input" value={man.category} onChange={(e) => setMan({ ...man, category: e.target.value })}>
                  <option value="">Select a category</option>{CAT_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].depositLabel}</option>)}
                </select>{errors.category && <p className="err">{errors.category}</p>}
              </div>
              <div>
                <label className="label" htmlFor="m-qty">Number of items</label>
                <input id="m-qty" type="number" min="1" className="input" value={man.quantity} onChange={(e) => setMan({ ...man, quantity: e.target.value })} />{errors.quantity && <p className="err">{errors.quantity}</p>}
              </div>
              <div>
                <label className="label" htmlFor="m-w">Weight in kg (optional)</label>
                <input id="m-w" type="number" min="0" step="0.01" className="input" placeholder="Leave blank if not weighed" value={man.weightKg} onChange={(e) => setMan({ ...man, weightKg: e.target.value })} />{errors.weightKg && <p className="err">{errors.weightKg}</p>}
              </div>
              <div>
                <label className="label" htmlFor="m-wt">Weight type</label>
                <select id="m-wt" className="input" value={man.weightType} onChange={(e) => setMan({ ...man, weightType: e.target.value })} disabled={man.weightKg === ''}>
                  <option>Estimated</option><option>Measured</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="m-ts">Observation date and time</label>
                <input id="m-ts" type="datetime-local" className="input" max={nowLocalInput()} value={man.timestamp} onChange={(e) => setMan({ ...man, timestamp: e.target.value })} />{errors.timestamp && <p className="err">{errors.timestamp}</p>}
              </div>
              <div>
                <label className="label" htmlFor="m-fill">Observed fill % (if known)</label>
                <input id="m-fill" type="number" min="0" max="100" className="input" placeholder="Leave blank if not observed" value={man.observedFill} onChange={(e) => setMan({ ...man, observedFill: e.target.value })} />{errors.observedFill && <p className="err">{errors.observedFill}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="m-notes">Notes (optional)</label>
                <textarea id="m-notes" rows={2} maxLength={500} className="input" value={man.notes} onChange={(e) => setMan({ ...man, notes: e.target.value })} />
              </div>
              <div className="flex justify-end sm:col-span-2"><button className="btn-primary" type="submit"><ClipboardPen size={16} /> Record manual observation</button></div>
            </form>
          )}
        </Card>

        <Card className="lg:col-span-2" title="Latest disposal activity" subtitle="Newest records from both modes" pad={false}
          action={<a className="btn-ghost btn-sm" href="#/records">All records</a>}>
          {recent.length === 0 ? <EmptyState title="No disposal records yet" text="Submit a simulated deposit or a manual observation." /> : (
            <ul className="divide-y divide-line/70 px-5 pb-2">
              {recent.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium text-ink">{e.quantity} x {CATEGORIES[e.category]?.label} <span className="text-muted">at {locName(e.binId)}</span></p><p className="mt-0.5 text-xs text-muted">{e.id} · {fmtDateTime(e.timestamp)}</p></div>
                  <SourceBadge source={e.source} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-72">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search by bin ID or location" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bins" />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([k, l]) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{l}</Chip>)}
          <select className="input !w-auto" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Filter by group">
            <option value="all">All groups</option>{GROUP_KEYS.map((g) => <option key={g} value={g}>{GROUPS[g].short}</option>)}
          </select>
        </div>
      </div>

      {bins.length === 0 ? <div className="card"><EmptyState title="No bins match" text="Try a different search or filter." /></div> : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {bins.map((b) => {
            const st = binStatus(b); const cf = currentFill(b); const cs = binCollectionStatus(state, b.id);
            return (
              <article key={b.id} className={`card flex min-w-0 flex-col p-5 ${preset === b.id ? 'ring-2 ring-leaf' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><h3 className="h-card truncate text-base text-ink">{b.location}</h3><p className="tnum text-xs font-semibold text-leaf">{b.id}</p></div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-baseline justify-between"><span className="stat !text-2xl text-ink">{cf ? `${cf.value}%` : '-'}</span><span className="text-[11px] text-muted">{cf ? SOURCE_LABEL[cf.source] : 'No data'}</span></div>
                  <ProgressBar value={cf ? cf.value : 0} tone={st.tone === 'neutral' ? 'ok' : st.tone} />
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-muted">
                    <span>Simulated fill: <b className="tnum text-ink">{b.capacityAt ? `${b.capacity}%` : '-'}</b></span>
                    <span>Last observed: <b className="tnum text-ink">{b.observedFill != null ? `${b.observedFill}%` : 'none'}</b>{b.observedAt ? ` (${fmtDateTime(b.observedAt)})` : ''}</span>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {CAT_KEYS.map((k) => { const I = CAT_ICON[k]; return <div key={k} className="rounded-lg bg-surface px-2 py-1.5 text-center" title={CATEGORIES[k].label}><I size={13} className="mx-auto text-leaf" /><p className="tnum mt-0.5 text-sm font-semibold text-ink">{b.contents[k]}</p></div>; })}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                  <div><dt className="text-muted">Est. weight</dt><dd className="tnum font-medium text-ink">{binKg(b)} kg</dd></div>
                  <div><dt className="text-muted">Disposal events</dt><dd className="tnum font-medium text-ink">{eventCount(state, b.id)}</dd></div>
                  <div><dt className="text-muted">Last update</dt><dd className="flex items-center gap-1 font-medium text-ink"><Clock size={11} />{fmtDateTime(b.lastUpdate)}</dd></div>
                  <div><dt className="text-muted">Collection</dt><dd><Badge tone={REQ_TONE[cs] || 'neutral'}>{cs}</Badge></dd></div>
                </dl>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 mt-4">
                  <select className="input !w-auto !py-1.5 text-xs" value={b.operationalStatus} onChange={(e) => actions.setOperationalStatus({ binId: b.id, status: e.target.value })} aria-label={`Operational status of ${b.id}`}>
                    {OP_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button className="btn-ghost btn-sm" onClick={() => { setForm((f) => ({ ...f, binId: b.id })); setMan((m) => ({ ...m, location: b.location, binId: b.id })); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Eye size={14} /> Select</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-xs text-muted">Simulated readings are demonstration data. Capacity bands: 0 to 69% normal, 70 to 89% approaching capacity, 90 to 100% collection required.</p>
    </>
  );
}
