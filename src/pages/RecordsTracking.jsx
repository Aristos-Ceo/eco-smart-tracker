import { useState } from 'react';
import { Search, Download, Eye, Pencil, Trash2, Plus, FilterX, ShieldCheck, FolderOpen } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, Badge, EmptyState, TableWrap, Tabs, Modal, ConfirmModal, Notice, RecordBadges, DEL_TONE, REQ_TONE } from '../components/ui.jsx';
import { CATEGORIES, CAT_KEYS, CONDITIONS, INSPECTION_METHODS } from '../data/initialData.js';
import { eventCollectionStatus } from '../services/selectors.js';
import { EXPORTS, downloadCsv } from '../services/reportService.js';
import { fmtDateTime, fmtDate, nowLocalInput, isoToLocalInput } from '../services/format.js';

const TAB_LIST = [['events', 'Disposal records'], ['inspections', 'Bin inspections'], ['collections', 'Collection records'], ['deliveries', 'Recycling & delivery']];
const blank = { q: '', from: '', to: '', loc: '', cat: '', method: '', status: '' };
const catSummary = (bd) => (bd ? CAT_KEYS.filter((k) => bd[k] > 0).map((k) => `${CATEGORIES[k].label} ${bd[k]}`).join(' · ') || 'None' : '-');
const wt = (kg, type) => (kg == null ? <span className="text-muted">Not recorded</span> : <>{kg} kg <span className="text-[11px] text-muted">({type || 'Estimated'})</span></>);
const tone = (m, k) => m[k] || 'neutral';

export default function RecordsTracking() {
  const { state, actions } = useApp();
  const [tab, setTab] = useState('events');
  const [f, setF] = useState(blank);
  const [limit, setLimit] = useState(40);
  const [view, setView] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [inspOpen, setInspOpen] = useState(false);

  const locOf = (binId) => state.bins.find((b) => b.id === binId)?.location || '';
  const recName = (id) => state.recyclers.find((r) => r.id === id)?.name || id;
  const colOf = (id) => state.collections.find((c) => c.id === id);

  // Per-category configuration. All four views read the same shared state arrays.
  const CFG = {
    events: {
      dateField: 'timestamp', statuses: ['In bin', 'Collected'], cats: (r) => [r.category],
      status: (r) => (r.collectionId ? 'Collected' : 'In bin'),
      hay: (r) => `${r.id} ${r.binId} ${locOf(r.binId)} ${CATEGORIES[r.category]?.label} ${r.notes} ${r.collectionId || ''}`,
      cols: [
        ['Event ID', (r) => <span className="tnum font-semibold">{r.id}</span>], ['Date & time', (r) => fmtDateTime(r.timestamp)], ['Bin', (r) => r.binId], ['Location', (r) => locOf(r.binId)],
        ['Category', (r) => CATEGORIES[r.category]?.label], ['Items', (r) => <span className="tnum">{r.quantity}</span>], ['Weight', (r) => wt(r.weightKg, r.weightType)],
        ['Fill %', (r) => (r.recordedFill != null ? `${r.recordedFill}%` : <span className="text-muted">Not observed</span>)],
        ['Collection', (r) => <Badge tone={r.collectionId ? 'ok' : 'neutral'}>{eventCollectionStatus(r)}</Badge>], ['Source', (r) => <RecordBadges rec={r} />],
      ],
      details: (r) => [['Event ID', r.id], ['Bin ID', r.binId], ['Location', locOf(r.binId)], ['Waste category', CATEGORIES[r.category]?.label], ['Items', r.quantity], ['Weight', r.weightKg == null ? 'Not recorded' : `${r.weightKg} kg (${r.weightType})`], ['Recording method', r.source === 'MANUAL_OBSERVATION' ? 'Manual Observation' : 'Simulated IoT'], ['Date & time', fmtDateTime(r.timestamp)], ['Fill percentage', r.recordedFill != null ? `${r.recordedFill}%` : 'Not observed'], ['Collection status', eventCollectionStatus(r)], ['Evidence reference', r.evidenceRef || '-'], ['Notes', r.notes || '-']],
      note: 'Editing or deleting a disposal record changes history and statistics only. The bin\'s current contents and past collections are not recalculated.',
    },
    inspections: {
      dateField: 'timestamp', statuses: CONDITIONS, cats: () => [], status: (r) => r.condition,
      hay: (r) => `${r.id} ${r.binId} ${r.location} ${r.condition} ${r.method} ${r.notes}`,
      cols: [
        ['Inspection ID', (r) => <span className="tnum font-semibold">{r.id}</span>], ['Date & time', (r) => fmtDateTime(r.timestamp)], ['Bin', (r) => r.binId], ['Location', (r) => r.location],
        ['Observed fill', (r) => (r.observedFill != null ? `${r.observedFill}%` : <span className="text-muted">Not observed</span>)], ['Condition', (r) => <Badge tone={r.condition === 'Good' ? 'ok' : 'warn'}>{r.condition}</Badge>],
        ['Method', (r) => r.method], ['Source', (r) => <RecordBadges rec={r} />], ['Notes', (r) => <span className="block max-w-[14rem] truncate text-muted" title={r.notes}>{r.notes || '-'}</span>],
      ],
      details: (r) => [['Inspection ID', r.id], ['Bin ID', r.binId], ['Location', r.location], ['Observed fill', r.observedFill != null ? `${r.observedFill}%` : 'Not observed'], ['Bin condition', r.condition], ['Date & time', fmtDateTime(r.timestamp)], ['Inspection method', r.method], ['Evidence reference', r.evidenceRef || '-'], ['Notes', r.notes || '-']],
      note: 'A Simulated Sensor Reading is demonstration data from the software prototype. It is not a physical inspection.',
    },
    collections: {
      dateField: 'createdAt', statuses: ['PENDING', 'SCHEDULED', 'COLLECTED'], status: (r) => r.status,
      cats: (r) => (r.breakdown ? CAT_KEYS.filter((k) => r.breakdown[k] > 0) : []),
      hay: (r) => `${r.id} ${r.binId} ${r.location} ${r.team || ''} ${r.notes} ${r.deliveryId || ''}`,
      cols: [
        ['Collection ID', (r) => <span className="tnum font-semibold">{r.id}</span>], ['Bin', (r) => r.binId], ['Location', (r) => r.location], ['Categories collected', (r) => <span className="block max-w-[16rem] truncate" title={catSummary(r.breakdown)}>{catSummary(r.breakdown)}</span>],
        ['Items', (r) => <span className="tnum">{r.status === 'COLLECTED' ? r.items : '-'}</span>], ['Weight', (r) => (r.status === 'COLLECTED' ? wt(r.quantityKg, r.weightType) : '-')], ['Collected', (r) => fmtDateTime(r.collectedAt)],
        ['Team', (r) => r.team || '-'], ['Status', (r) => <Badge tone={tone(REQ_TONE, r.status)}>{r.status}</Badge>], ['Source', (r) => <RecordBadges rec={r} />],
      ],
      details: (r) => [['Collection ID', r.id], ['Bin ID', r.binId], ['Location', r.location], ['Categories collected', catSummary(r.breakdown)], ['Total items', r.status === 'COLLECTED' ? r.items : '-'], ['Total weight', r.status === 'COLLECTED' ? `${r.quantityKg} kg (${r.weightType})` : '-'], ['Requested', fmtDateTime(r.createdAt)], ['Scheduled for', r.scheduledFor ? fmtDate(r.scheduledFor) : '-'], ['Collected', fmtDateTime(r.collectedAt)], ['Team', r.team || '-'], ['Status', r.status], ['Delivery record', r.deliveryId || '-'], ['Evidence reference', r.evidenceRef || '-'], ['Notes', r.notes || '-']],
      note: 'Collection requests and completed collections are the same records used on Collection & Alerts. Pending or scheduled requests are managed there.',
    },
    deliveries: {
      dateField: 'createdAt', statuses: ['AWAITING DISPATCH', 'IN TRANSIT', 'DELIVERED'], status: (r) => r.status,
      cats: (r) => { const c = colOf(r.collectionId); return c?.breakdown ? CAT_KEYS.filter((k) => c.breakdown[k] > 0) : []; },
      hay: (r) => `${r.id} ${r.collectionId} ${r.binId} ${r.reference} ${r.docRef || ''} ${recName(r.recyclerId)} ${r.notes}`,
      cols: [
        ['Delivery ID', (r) => <span className="tnum font-semibold">{r.id}</span>], ['Collection', (r) => r.collectionId], ['Categories & quantity', (r) => <span className="block max-w-[16rem] truncate">{catSummary(colOf(r.collectionId)?.breakdown)}</span>],
        ['Weight', (r) => wt(r.weightKg, r.weightType)], ['Recycler', (r) => <span>{recName(r.recyclerId)}<br /><span className="text-[11px] text-warn">Illustrative, unverified</span></span>],
        ['Dispatch', (r) => fmtDate(r.dispatchDate)], ['Delivered', (r) => (r.deliveredAt ? fmtDate(r.deliveredAt) : '-')], ['Reference', (r) => r.reference], ['Documentation', (r) => r.docRef || '-'],
        ['Status', (r) => <Badge tone={tone(DEL_TONE, r.status)}>{r.status}</Badge>], ['Source', (r) => <RecordBadges rec={r} />],
      ],
      details: (r) => [['Delivery ID', r.id], ['Related collection', r.collectionId], ['Source bin', r.binId], ['Categories & quantity', catSummary(colOf(r.collectionId)?.breakdown)], ['Weight', `${r.weightKg} kg (${r.weightType})`], ['Recycler destination', `${recName(r.recyclerId)} (illustrative, unverified)`], ['Dispatch date', fmtDate(r.dispatchDate)], ['Delivery date', r.deliveredAt ? fmtDate(r.deliveredAt) : 'Not yet delivered'], ['Delivery reference', r.reference], ['Supporting documentation', r.docRef || 'None recorded'], ['Status', r.status], ['Evidence reference', r.evidenceRef || '-'], ['Notes', r.notes || '-']],
      note: 'Recycler destinations are illustrative sample records. They are not certified or partnered with Anchor University, and no delivery receipts are generated by this system.',
    },
  };
  const cfg = CFG[tab];
  const rows = state[tab];
  const active = JSON.stringify(f) !== JSON.stringify(blank);

  const filtered = rows.filter((r) => {
    if (f.q && !cfg.hay(r).toLowerCase().includes(f.q.trim().toLowerCase())) return false;
    const day = new Date(r[cfg.dateField] || 0).toLocaleDateString('en-CA');
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    if (f.loc && locOf(r.binId) !== f.loc) return false;
    if (f.cat && !cfg.cats(r).includes(f.cat)) return false;
    if (f.method === 'sim' && r.source !== 'SIMULATED_IOT') return false;
    if (f.method === 'manual' && r.source !== 'MANUAL_OBSERVATION') return false;
    if (f.method === 'verified' && !r.verified) return false;
    if (f.status && cfg.status(r) !== f.status) return false;
    return true;
  });
  const shown = filtered.slice(0, limit);
  const switchTab = (t) => { setTab(t); setF(blank); setLimit(40); };
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setLimit(40); };

  return (
    <>
      <PageHeader title="Records & tracking" subtitle="The central record-keeping system. Every record from the monitoring, collection and logistics pages appears here, with its data source clearly labelled.">
        <button className="btn-ghost" onClick={() => downloadCsv(EXPORTS[tab].file, EXPORTS[tab].fn(state, filtered))} disabled={!filtered.length}><Download size={16} /> Export CSV{active ? ' (filtered)' : ''}</button>
      </PageHeader>

      <div className="mb-4"><Notice icon={ShieldCheck} title="How records are labelled">
        <b>SIMULATED IOT</b> is demonstration data from the software prototype. <b>MANUAL OBSERVATION</b> was entered after a real campus observation. <b>VERIFIED RECORD</b> appears only when a user adds an evidence reference. Source and verification are separate, so a manual observation is not automatically verified and a simulated record can never be verified.
      </Notice></div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onChange={switchTab} tabs={TAB_LIST.map(([k, l]) => [k, l, state[k].length])} />
        <div className="flex gap-2">
          {tab === 'events' && <a className="btn-primary" href="#/bins"><Plus size={16} /> Add observation</a>}
          {tab === 'inspections' && <button className="btn-primary" onClick={() => setInspOpen(true)}><Plus size={16} /> Record inspection</button>}
          {tab === 'collections' && <a className="btn-primary" href="#/collection"><Plus size={16} /> Manage collections</a>}
          {tab === 'deliveries' && <a className="btn-primary" href="#/logistics"><Plus size={16} /> Manage deliveries</a>}
        </div>
      </div>

      <div className="card mb-4 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Search ID, bin, location, reference or notes" value={f.q} onChange={set('q')} aria-label="Search records" /></div>
        <div className="flex gap-2"><input type="date" className="input" value={f.from} onChange={set('from')} aria-label="From date" /><input type="date" className="input" value={f.to} onChange={set('to')} aria-label="To date" /></div>
        <select className="input" value={f.loc} onChange={set('loc')} aria-label="Campus location"><option value="">All campus locations</option>{[...new Set(state.bins.map((b) => b.location))].map((l) => <option key={l}>{l}</option>)}</select>
        <select className="input" value={f.cat} onChange={set('cat')} disabled={tab === 'inspections'} aria-label="Waste category"><option value="">All waste categories</option>{CAT_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}</select>
        <select className="input" value={f.method} onChange={set('method')} aria-label="Recording method"><option value="">All recording methods</option><option value="sim">Simulated IoT</option><option value="manual">Manual observation</option><option value="verified">Verified records only</option></select>
        <select className="input" value={f.status} onChange={set('status')} aria-label="Status"><option value="">All statuses</option>{cfg.statuses.map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn-ghost" onClick={() => { setF(blank); setLimit(40); }} disabled={!active}><FilterX size={16} /> Clear filters</button>
      </div>

      <Card pad={false} title={`${TAB_LIST.find((t) => t[0] === tab)[1]}`} subtitle={`${filtered.length} of ${rows.length} record(s)`}>
        {rows.length === 0 ? <EmptyState icon={FolderOpen} title="No records yet" text="Records appear here automatically as you use the other pages." />
          : filtered.length === 0 ? <EmptyState icon={FilterX} title="No records match" text="Try clearing some filters." /> : (
            <TableWrap>
              <table className="tbl">
                <thead><tr>{cfg.cols.map(([h]) => <th key={h}>{h}</th>)}<th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      {cfg.cols.map(([h, fn]) => <td key={h}>{fn(r)}</td>)}
                      <td><div className="flex justify-end gap-1">
                        <button className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-ink" title="Details" aria-label={`Details ${r.id}`} onClick={() => setView(r)}><Eye size={16} /></button>
                        <button className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-ink" title="Edit" aria-label={`Edit ${r.id}`} onClick={() => setEdit(r)}><Pencil size={16} /></button>
                        <button className="rounded-md p-1.5 text-muted hover:bg-danger/10 hover:text-danger" title="Delete" aria-label={`Delete ${r.id}`} onClick={() => setDel(r)}><Trash2 size={16} /></button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        {filtered.length > limit && <div className="border-t border-line p-3 text-center"><button className="btn-ghost btn-sm" onClick={() => setLimit(limit + 40)}>Show more ({filtered.length - limit} remaining)</button></div>}
      </Card>

      {view && (
        <Modal title={`Record ${view.id}`} wide onClose={() => setView(null)}>
          <div className="mb-3"><RecordBadges rec={view} /></div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">{cfg.details(view).map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[11px] font-semibold text-muted">{k}</dt><dd className="break-words text-sm text-ink">{v}</dd></div>)}</dl>
          <p className="mt-4 rounded-lg bg-surface p-3 text-xs text-muted">{cfg.note}</p>
        </Modal>
      )}
      {edit && <EditModal kind={tab} rec={state[tab].find((r) => r.id === edit.id) || edit} note={cfg.note} onClose={() => setEdit(null)} onSave={(changes) => actions.updateRecord({ kind: tab, id: edit.id, changes })} />}
      {del && (
        <ConfirmModal title={`Delete ${del.id}?`} danger confirmLabel="Delete record" onClose={() => setDel(null)} onConfirm={() => actions.deleteRecord({ kind: tab, id: del.id })}>
          <p>This permanently removes <b>{del.id}</b> from the records. {cfg.note}</p>
          <p className="mt-2 text-muted">The ID will not be reused. Use Reset simulation to restore the demonstration dataset.</p>
        </ConfirmModal>
      )}
      {inspOpen && <InspectionModal onClose={() => setInspOpen(false)} />}
    </>
  );
}

function EditModal({ kind, rec, note, onClose, onSave }) {
  const manual = rec.source === 'MANUAL_OBSERVATION';
  const [v, setV] = useState({
    notes: rec.notes || '', weightKg: (kind === 'collections' ? rec.quantityKg : rec.weightKg) ?? '', weightType: rec.weightType || 'Estimated', timestamp: rec.timestamp ? isoToLocalInput(rec.timestamp) : '',
    recordedFill: rec.recordedFill ?? '', observedFill: rec.observedFill ?? '', condition: rec.condition || 'Good', docRef: rec.docRef || '', reference: rec.reference || '', evidenceRef: rec.evidenceRef || '', verified: !!rec.verified,
  });
  const [err, setErr] = useState('');
  const hasWeight = kind === 'events' || kind === 'deliveries' || (kind === 'collections' && rec.status === 'COLLECTED');
  const submit = (e) => {
    e.preventDefault();
    const c = { notes: v.notes, evidenceRef: v.evidenceRef, verified: v.verified };
    if (hasWeight) { c.weightKg = v.weightKg; c.weightType = v.weightType; }
    if (kind === 'events' && manual) { c.timestamp = v.timestamp; c.recordedFill = v.recordedFill; }
    if (kind === 'inspections') { c.condition = v.condition; if (manual) { c.observedFill = v.observedFill; c.timestamp = v.timestamp; } }
    if (kind === 'deliveries') { c.docRef = v.docRef; c.reference = v.reference; }
    const r = onSave(c);
    if (r.ok) onClose(); else setErr(r.message);
  };
  const up = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  return (
    <Modal title={`Edit ${rec.id}`} wide onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <p className="rounded-lg bg-surface p-3 text-xs text-muted sm:col-span-2">IDs, linked records and the data source cannot be edited. {note}</p>
        {hasWeight && <><div><label className="label" htmlFor="e-w">Weight (kg){kind === 'events' && manual ? ' (blank = not recorded)' : ''}</label><input id="e-w" type="number" step="0.01" min="0" className="input" value={v.weightKg} onChange={up('weightKg')} /></div>
          <div><label className="label" htmlFor="e-wt">Weight type</label><select id="e-wt" className="input" value={v.weightType} onChange={up('weightType')}><option>Estimated</option><option>Measured</option></select></div></>}
        {kind === 'events' && manual && <><div><label className="label" htmlFor="e-ts">Observation time</label><input id="e-ts" type="datetime-local" className="input" max={nowLocalInput()} value={v.timestamp} onChange={up('timestamp')} /></div>
          <div><label className="label" htmlFor="e-f">Observed fill % (blank = not observed)</label><input id="e-f" type="number" min="0" max="100" className="input" value={v.recordedFill} onChange={up('recordedFill')} /></div></>}
        {kind === 'inspections' && <><div><label className="label" htmlFor="e-c">Bin condition</label><select id="e-c" className="input" value={v.condition} onChange={up('condition')}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></div>
          {manual && <><div><label className="label" htmlFor="e-of">Observed fill %</label><input id="e-of" type="number" min="0" max="100" className="input" value={v.observedFill} onChange={up('observedFill')} /></div>
            <div><label className="label" htmlFor="e-its">Inspection time</label><input id="e-its" type="datetime-local" className="input" max={nowLocalInput()} value={v.timestamp} onChange={up('timestamp')} /></div></>}</>}
        {kind === 'deliveries' && <><div><label className="label" htmlFor="e-ref">Delivery reference</label><input id="e-ref" className="input" value={v.reference} onChange={up('reference')} /></div>
          <div><label className="label" htmlFor="e-doc">Supporting documentation reference</label><input id="e-doc" className="input" placeholder="Optional" value={v.docRef} onChange={up('docRef')} /></div></>}
        <div className="sm:col-span-2"><label className="label" htmlFor="e-n">Notes</label><textarea id="e-n" rows={2} maxLength={500} className="input" value={v.notes} onChange={up('notes')} /></div>
        <div className="sm:col-span-2 rounded-lg border border-line p-3">
          <p className="mb-2 text-[13px] font-semibold text-ink">Verification</p>
          {rec.source === 'SIMULATED_IOT' ? <p className="text-xs text-muted">Simulated records cannot be marked as verified.</p> : (
            <><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.verified} onChange={up('verified')} /> Mark as VERIFIED RECORD (supported by measurement or documented evidence)</label>
              <input className="input mt-2" placeholder="Evidence reference (required to verify), e.g. weighing sheet 12" value={v.evidenceRef} onChange={up('evidenceRef')} aria-label="Evidence reference" /></>
          )}
        </div>
        {err && <p className="err sm:col-span-2">{err}</p>}
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button type="submit" className="btn-primary">Save changes</button></div>
      </form>
    </Modal>
  );
}

function InspectionModal({ onClose }) {
  const { state, actions } = useApp();
  const [v, setV] = useState({ binId: '', method: 'Manual Inspection', condition: 'Good', observedFill: '', timestamp: nowLocalInput(), notes: '' });
  const bin = state.bins.find((b) => b.id === v.binId);
  const sim = v.method === 'Simulated Sensor Reading';
  const up = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const submit = (e) => { e.preventDefault(); const r = actions.recordInspection(v); if (r.ok) onClose(); };
  return (
    <Modal title="Record bin inspection" wide onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <div><label className="label" htmlFor="i-bin">Collection bin</label><select id="i-bin" className="input" value={v.binId} onChange={up('binId')}><option value="">Select a bin</option>{state.bins.map((b) => <option key={b.id} value={b.id}>{b.id} - {b.location}</option>)}</select></div>
        <div><label className="label" htmlFor="i-m">Inspection method</label><select id="i-m" className="input" value={v.method} onChange={up('method')}>{INSPECTION_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
        <div><label className="label" htmlFor="i-c">Bin condition</label><select id="i-c" className="input" value={v.condition} onChange={up('condition')}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label className="label" htmlFor="i-f">Observed fill %</label>
          {sim ? <input id="i-f" className="input" disabled value={bin && bin.capacityAt ? `${bin.capacity}% (taken from the simulation)` : 'Select a bin'} readOnly />
            : <input id="i-f" type="number" min="0" max="100" className="input" placeholder="Leave blank if not observed" value={v.observedFill} onChange={up('observedFill')} />}</div>
        <div><label className="label" htmlFor="i-t">Date and time</label><input id="i-t" type="datetime-local" className="input" max={nowLocalInput()} value={v.timestamp} onChange={up('timestamp')} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="i-n">Notes or maintenance observations</label><textarea id="i-n" rows={2} maxLength={500} className="input" value={v.notes} onChange={up('notes')} /></div>
        <p className="rounded-lg bg-surface p-3 text-xs text-muted sm:col-span-2">{sim ? 'A Simulated Sensor Reading is labelled SIMULATED IOT and is not recorded as a physical inspection.' : 'A manual inspection is labelled MANUAL OBSERVATION. If you enter a fill %, it is saved as the bin\'s last observed fill.'}</p>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button type="submit" className="btn-primary">Save inspection</button></div>
      </form>
    </Modal>
  );
}
