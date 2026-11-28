import { useState } from 'react';
import { BellRing, CalendarClock, CheckCircle2, PackageCheck, Plus, Check, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Badge, EmptyState, TableWrap, Modal, ConfirmModal, RecordBadges, SourceBadge, REQ_TONE } from '../components/ui.jsx';
import { CATEGORIES, CAT_KEYS, TEAMS, calcKg, countItems } from '../data/initialData.js';
import { alertCollectionStatus, activeRequestFor, currentFill, SOURCE_LABEL } from '../services/selectors.js';
import { fmtDateTime, fmtDate, todayStr } from '../services/format.js';

export default function CollectionAlerts() {
  const { state, stats, actions } = useApp();
  const [newBin, setNewBin] = useState('');
  const [sched, setSched] = useState(null);
  const [done, setDone] = useState(null);
  const [cancel, setCancel] = useState(null);

  const alerts = state.alerts;
  const active = state.collections.filter((c) => c.status !== 'COLLECTED');
  const history = state.collections.filter((c) => c.status === 'COLLECTED');
  const alertsNeedingRequest = alerts.filter((a) => a.status === 'Active' && !activeRequestFor(state, a.binId));

  return (
    <>
      <PageHeader title="Collection & alerts" subtitle="Alerts are created automatically when a bin reaches 90%. Requests follow PENDING, SCHEDULED, then COLLECTED." />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={BellRing} label="Active alerts" value={stats.activeAlerts} hint="Bins at 90% or more" tone="danger" />
        <StatCard icon={CalendarClock} label="Pending requests" value={stats.pending - stats.scheduled} hint="Waiting to be scheduled" tone="warn" />
        <StatCard icon={PackageCheck} label="Scheduled pickups" value={stats.scheduled} hint="Team assigned" tone="info" />
        <StatCard icon={CheckCircle2} label="Completed collections" value={stats.completed} hint={`${stats.collectedKg} kg recorded`} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Collection alerts" subtitle="One active alert per bin. Alerts resolve when the bin is collected." pad={false}>
          {alerts.length === 0 ? <EmptyState title="No alerts yet" text="An alert appears when a bin reaches 90% capacity." /> : (
            <TableWrap><table className="tbl"><thead><tr><th>Alert</th><th>Bin</th><th>Building</th><th>Capacity</th><th>Date & time</th><th>Priority</th><th>Trigger</th><th>Collection status</th><th /></tr></thead>
              <tbody>{alerts.slice(0, 12).map((a) => {
                const cs = alertCollectionStatus(state, a);
                return (
                  <tr key={a.id}>
                    <td className="tnum font-semibold">{a.id}</td><td>{a.binId}</td><td>{a.location}</td><td className="tnum">{a.capacity}%</td><td>{fmtDateTime(a.createdAt)}</td>
                    <td><Badge tone={a.priority === 'Critical' ? 'danger' : 'warn'}>{a.priority}</Badge></td>
                    <td><SourceBadge source={a.triggerSource || 'SIMULATED_IOT'} /></td>
                    <td><Badge tone={REQ_TONE[cs] || 'neutral'}>{cs}</Badge></td>
                    <td>{a.status === 'Active' && !activeRequestFor(state, a.binId) && <button className="btn-primary btn-sm" onClick={() => actions.createRequest({ binId: a.binId })}>Create request</button>}</td>
                  </tr>
                );
              })}</tbody></table></TableWrap>
          )}
        </Card>

        <Card title="New collection request" subtitle="Duplicate active requests for the same bin are blocked.">
          <label className="label" htmlFor="nr-bin">Collection bin</label>
          <select id="nr-bin" className="input" value={newBin} onChange={(e) => setNewBin(e.target.value)}>
            <option value="">Select a bin</option>
            {state.bins.map((b) => { const cf = currentFill(b); return <option key={b.id} value={b.id}>{b.id} - {b.location} ({cf ? `${cf.value}%` : 'no data'})</option>; })}
          </select>
          <button className="btn-primary mt-3 w-full" onClick={() => { if (!newBin) return actions.createRequest({}); const r = actions.createRequest({ binId: newBin }); if (r.ok) setNewBin(''); }}><Plus size={16} /> Create request</button>
          {alertsNeedingRequest.length > 0 && <p className="mt-3 text-xs text-danger">{alertsNeedingRequest.length} active alert(s) have no collection request yet.</p>}
        </Card>
      </div>

      <Card className="mb-6" title="Active collection requests" subtitle="Schedule a pickup, then record the collection." pad={false}>
        {active.length === 0 ? <EmptyState title="No active requests" text="Create a request from an alert or choose a bin above." /> : (
          <TableWrap><table className="tbl"><thead><tr><th>Request</th><th>Bin</th><th>Building</th><th>Requested</th><th>Pickup date</th><th>Team</th><th>Status</th><th className="text-right">Action</th></tr></thead>
            <tbody>{active.map((c) => (
              <tr key={c.id}>
                <td className="tnum font-semibold">{c.id}</td><td>{c.binId}</td><td>{c.location}</td><td>{fmtDateTime(c.createdAt)}</td><td>{c.scheduledFor ? fmtDate(c.scheduledFor) : '-'}</td><td>{c.team || '-'}</td>
                <td><Badge tone={REQ_TONE[c.status]}>{c.status}</Badge></td>
                <td><div className="flex justify-end gap-2">
                  {c.status === 'PENDING' && <button className="btn-primary btn-sm" onClick={() => setSched(c)}>Schedule</button>}
                  {c.status === 'SCHEDULED' && <button className="btn-primary btn-sm" onClick={() => setDone(c)}><Check size={14} /> Mark collected</button>}
                  <button className="btn-ghost btn-sm" onClick={() => setCancel(c)} aria-label={`Cancel ${c.id}`}><X size={14} /></button>
                </div></td>
              </tr>
            ))}</tbody></table></TableWrap>
        )}
      </Card>

      <Card title="Completed collections" subtitle="Full history is preserved. Resetting a bin never deletes earlier records." pad={false}>
        {history.length === 0 ? <EmptyState title="No completed collections" text="Completed pickups appear here." /> : (
          <TableWrap><table className="tbl"><thead><tr><th>Collection</th><th>Bin</th><th>Building</th><th>Collected</th><th>Team</th><th>Items</th><th>Weight</th><th>Source</th><th>Delivery</th></tr></thead>
            <tbody>{history.map((c) => (
              <tr key={c.id}>
                <td className="tnum font-semibold">{c.id}</td><td>{c.binId}</td><td>{c.location}</td><td>{fmtDateTime(c.collectedAt)}</td><td>{c.team}</td><td className="tnum">{c.items}</td>
                <td>{c.quantityKg} kg <span className="text-[11px] text-muted">({c.weightType})</span></td><td><RecordBadges rec={c} /></td>
                <td>{c.deliveryId ? <Badge tone="ok">{c.deliveryId}</Badge> : <a className="text-[13px] font-semibold text-leaf hover:underline" href="#/logistics">Assign recycler</a>}</td>
              </tr>
            ))}</tbody></table></TableWrap>
        )}
      </Card>

      {sched && <ScheduleModal req={sched} onClose={() => setSched(null)} />}
      {done && <CompleteModal req={done} onClose={() => setDone(null)} />}
      {cancel && <ConfirmModal title={`Cancel ${cancel.id}?`} danger confirmLabel="Cancel request" onClose={() => setCancel(null)} onConfirm={() => actions.cancelRequest({ id: cancel.id })}>
        <p>The request for <b>{cancel.binId}</b> will be removed. If the bin is still at 90% or more, its alert stays active and a new request can be created.</p></ConfirmModal>}
    </>
  );
}

function ScheduleModal({ req, onClose }) {
  const { actions } = useApp();
  const [v, setV] = useState({ date: todayStr(), team: TEAMS[0] });
  return (
    <Modal title={`Schedule ${req.id}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">{req.location} ({req.binId})</p>
      <label className="label" htmlFor="sc-d">Pickup date</label><input id="sc-d" type="date" min={todayStr()} className="input" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />
      <label className="label mt-3" htmlFor="sc-t">Collection team</label><select id="sc-t" className="input" value={v.team} onChange={(e) => setV({ ...v, team: e.target.value })}>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select>
      <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={() => { const r = actions.scheduleRequest({ id: req.id, ...v }); if (r.ok) onClose(); }}>Schedule pickup</button></div>
    </Modal>
  );
}

function CompleteModal({ req, onClose }) {
  const { state, actions } = useApp();
  const bin = state.bins.find((b) => b.id === req.binId);
  const pre = Object.fromEntries(CAT_KEYS.map((k) => [k, bin?.contents?.[k] || 0]));
  const [bd, setBd] = useState(pre);
  const [w, setW] = useState('');
  const [wt, setWt] = useState('Estimated');
  const [notes, setNotes] = useState('');
  const est = calcKg(Object.fromEntries(CAT_KEYS.map((k) => [k, Number(bd[k]) || 0])));
  const edited = CAT_KEYS.some((k) => Number(bd[k]) !== pre[k]) || w !== '';
  const cf = bin && currentFill(bin);
  return (
    <Modal title={`Record collection ${req.id}`} wide onClose={onClose}>
      <p className="mb-1 text-sm text-ink">{req.location} ({req.binId}) · {req.team} · {fmtDate(req.scheduledFor)}</p>
      <p className="mb-4 text-xs text-muted">Quantities are pre-filled from the bin record. Change them if you counted the actual items. Current fill {cf ? `${cf.value}% (${SOURCE_LABEL[cf.source]})` : 'unknown'}.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CAT_KEYS.map((k) => <div key={k}><label className="label" htmlFor={`cc-${k}`}>{CATEGORIES[k].label}</label><input id={`cc-${k}`} type="number" min="0" className="input" value={bd[k]} onChange={(e) => setBd({ ...bd, [k]: e.target.value })} /></div>)}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="cc-w">Total weight in kg (blank = use estimate of {est} kg)</label><input id="cc-w" type="number" min="0" step="0.01" className="input" value={w} onChange={(e) => setW(e.target.value)} /></div>
        <div><label className="label" htmlFor="cc-wt">Weight type</label><select id="cc-wt" className="input" value={wt} onChange={(e) => setWt(e.target.value)} disabled={w === ''}><option>Estimated</option><option>Measured</option></select></div>
      </div>
      <label className="label mt-4" htmlFor="cc-n">Notes (optional)</label><textarea id="cc-n" rows={2} maxLength={500} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <p className="mt-3 rounded-lg bg-surface p-3 text-xs text-muted">{countItems(Object.fromEntries(CAT_KEYS.map((k) => [k, Number(bd[k]) || 0])))} items. Completing the collection records the date and team, saves these quantities, resets the bin to 0% and keeps all earlier disposal and collection records. The record is labelled {edited || wt === 'Measured' ? 'MANUAL OBSERVATION' : 'SIMULATED IOT'}.</p>
      <div className="mt-5 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={() => { const r = actions.completeCollection({ id: req.id, breakdown: Object.fromEntries(CAT_KEYS.map((k) => [k, Number(bd[k])])), weightKg: w, weightType: wt, notes, edited }); if (r.ok) onClose(); }}>Confirm collection</button></div>
    </Modal>
  );
}
