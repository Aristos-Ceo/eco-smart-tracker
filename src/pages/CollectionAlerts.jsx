import { useState } from 'react';
import { BellRing, CalendarClock, CheckCircle2, Plus, History } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, Badge, EmptyState, Modal, TableWrap, REQ_TONE } from '../components/ui.jsx';
import { alertCollectionStatus, activeRequestFor, isActiveReq } from '../services/simulationService.js';
import { CATEGORIES, CAT_KEYS, TEAMS } from '../data/initialData.js';
import { fmtDate, fmtDateTime, todayStr } from '../services/format.js';

const PRIORITY_TONE = { Critical: 'danger', High: 'warn', Medium: 'info' };

export default function CollectionAlerts() {
  const { state, actions } = useApp();
  const [alertFilter, setAlertFilter] = useState('Active');
  const [newBin, setNewBin] = useState('');
  const [newErr, setNewErr] = useState('');
  const [sched, setSched] = useState(null); // request being scheduled
  const [date, setDate] = useState(todayStr());
  const [team, setTeam] = useState('');

  const alerts = state.alerts.filter((a) => alertFilter === 'All' || a.status === alertFilter);
  const active = state.collections.filter(isActiveReq);
  const history = state.collections.filter((c) => c.status === 'COLLECTED');

  const create = (binId) => { actions.createRequest({ binId }); };
  const submitNew = (e) => {
    e.preventDefault();
    if (!newBin) { setNewErr('Select a bin.'); return; }
    setNewErr('');
    const r = actions.createRequest({ binId: newBin });
    if (r.ok) setNewBin('');
  };
  const openSchedule = (req) => { setSched(req); setDate(todayStr()); setTeam(''); };
  const confirmSchedule = (e) => {
    e.preventDefault();
    const r = actions.scheduleRequest({ id: sched.id, date, team });
    if (r.ok) setSched(null);
  };
  const breakdownText = (c) => CAT_KEYS.filter((k) => c.breakdown?.[k]).map((k) => `${c.breakdown[k]} ${CATEGORIES[k].label.toLowerCase()}`).join(', ') || '-';

  return (
    <>
      <PageHeader title="Collection and alerts" subtitle="Automatic capacity alerts and the collection workflow: pending, scheduled, collected." />

      <Card title="Collection alerts" subtitle="Generated automatically when a bin reaches 90% capacity" pad={false}
        action={
          <div className="flex gap-1.5">
            {['Active', 'Resolved', 'All'].map((f) => (
              <button key={f} onClick={() => setAlertFilter(f)} className={`btn btn-sm ${alertFilter === f ? 'bg-forest text-white' : 'border border-line bg-white hover:bg-surface'}`}>{f}</button>
            ))}
          </div>
        }>
        {alerts.length === 0 ? <EmptyState icon={BellRing} title="No alerts in this view" text="Alerts appear when a bin reaches 90% capacity. Simulate deposits on the monitoring page to trigger one." /> : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Bin</th><th>Location</th><th>Capacity</th><th>Alert date</th><th>Priority</th><th>Collection status</th><th></th></tr></thead>
              <tbody>
                {alerts.map((a) => {
                  const cs = alertCollectionStatus(state, a);
                  return (
                    <tr key={a.id}>
                      <td className="font-medium">{a.binId}</td><td>{a.location}</td><td className="tnum">{Math.round(a.capacity)}%</td>
                      <td>{fmtDateTime(a.createdAt)}</td>
                      <td><Badge tone={PRIORITY_TONE[a.priority] || 'info'}>{a.priority}</Badge></td>
                      <td><Badge tone={REQ_TONE[cs]}>{cs}</Badge></td>
                      <td className="text-right">{a.status === 'Active' && cs === 'No request' && <button className="btn-primary btn-sm" onClick={() => create(a.binId)}>Create request</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      <Card className="mt-4" title="Collection requests" subtitle="Workflow: PENDING, then SCHEDULED, then COLLECTED" pad={false}
        action={
          <form onSubmit={submitNew} className="flex w-full flex-col gap-1 sm:w-auto sm:items-end">
            <div className="flex gap-2">
              <select className="input min-w-0 flex-1 sm:w-44 sm:flex-none" value={newBin} onChange={(e) => setNewBin(e.target.value)} aria-label="Bin for new request">
                <option value="">Select a bin</option>
                {state.bins.map((b) => <option key={b.id} value={b.id}>{b.id} ({Math.round(b.capacity)}%){activeRequestFor(state, b.id) ? ' - active' : ''}</option>)}
              </select>
              <button className="btn-primary shrink-0" type="submit"><Plus size={16} /> New request</button>
            </div>
            {newErr && <p className="err">{newErr}</p>}
          </form>
        }>
        {active.length === 0 ? <EmptyState icon={CalendarClock} title="No active requests" text="Create a request from an alert or choose a bin above." /> : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Request</th><th>Bin</th><th>Created</th><th>Status</th><th>Pickup</th><th>Team</th><th></th></tr></thead>
              <tbody>
                {active.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.id}</td><td>{c.binId}<span className="block text-xs text-muted">{c.location}</span></td>
                    <td>{fmtDateTime(c.createdAt)}</td><td><Badge tone={REQ_TONE[c.status]}>{c.status}</Badge></td>
                    <td>{c.scheduledFor ? fmtDate(c.scheduledFor) : '-'}</td><td>{c.team || '-'}</td>
                    <td className="text-right">
                      {c.status === 'PENDING' && <button className="btn-primary btn-sm" onClick={() => openSchedule(c)}><CalendarClock size={14} /> Schedule pickup</button>}
                      {c.status === 'SCHEDULED' && <button className="btn-primary btn-sm" onClick={() => actions.completeCollection({ id: c.id })}><CheckCircle2 size={14} /> Mark collected</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      <Card className="mt-4" title="Collection history" subtitle="Completed collections are kept permanently" pad={false}>
        {history.length === 0 ? <EmptyState icon={History} title="No completed collections" text="Collected batches will be listed here." /> : (
          <TableWrap>
            <table className="tbl">
              <thead><tr><th>Request</th><th>Bin</th><th>Collected</th><th>Waste recorded</th><th>Items</th><th>Est. weight</th><th>Team</th></tr></thead>
              <tbody>
                {history.slice().sort((a, b) => new Date(b.collectedAt) - new Date(a.collectedAt)).map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.id}</td><td>{c.binId}<span className="block text-xs text-muted">{c.location}</span></td>
                    <td>{fmtDate(c.collectedAt)}</td><td className="min-w-[200px] max-w-[260px] whitespace-normal text-xs text-muted">{breakdownText(c)}</td>
                    <td className="tnum">{c.items}</td><td className="tnum">{c.quantityKg} kg</td><td>{c.team}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
      </Card>

      {sched && (
        <Modal title={`Schedule ${sched.id} (${sched.binId})`} onClose={() => setSched(null)}>
          <form onSubmit={confirmSchedule} className="space-y-4">
            <div>
              <label className="label" htmlFor="pd">Pickup date</label>
              <input id="pd" type="date" min={todayStr()} className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="tm">Collection team</label>
              <select id="tm" className="input" value={team} onChange={(e) => setTeam(e.target.value)}>
                <option value="">Select a team</option>
                {TEAMS.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setSched(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Confirm schedule</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
