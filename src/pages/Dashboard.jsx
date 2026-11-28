import { Building2, Boxes, Scale, AlertTriangle, ClipboardList, Database } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Badge, EmptyState, SourceBadge, Notice, REQ_TONE } from '../components/ui.jsx';
import { CategoryDoughnut, LocationBar } from '../components/Charts.jsx';
import { CATEGORIES } from '../data/initialData.js';
import { locationTotals } from '../services/reportService.js';
import { alertCollectionStatus } from '../services/selectors.js';
import { fmtDateTime } from '../services/format.js';

export default function Dashboard() {
  const { state, stats } = useApp();
  const top = locationTotals(state).sort((a, b) => b.items - a.items).slice(0, 10);
  const locName = (id) => state.bins.find((b) => b.id === id)?.location || id;
  const s = stats.sources;

  return (
    <>
      <PageHeader title="Anchor University e-waste overview" subtitle="Intelligent Campus E-Waste Collection, Monitoring and Reverse Logistics. All figures come from the application records.">
        <a className="btn-primary" href="#/bins">Record a disposal</a>
      </PageHeader>

      <div className="mb-6"><Notice tone="warn" title="Academic simulation mode">
        Most figures are <b>simulated demonstration data</b>, not real Anchor University operations. Manually observed records you add are counted separately below. No physical sensors are connected.
      </Notice></div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard icon={Building2} label="Registered collection points" value={stats.totalBins} hint="Proposed locations, one bin each" />
        <StatCard icon={Boxes} label="Disposal events" value={stats.totalEvents} hint={`${stats.totalItems} items in total`} tone="info" />
        <StatCard icon={Scale} label="Recorded e-waste" value={`${stats.recordedKg} kg`} hint={stats.unweighedEvents ? `${stats.unweighedEvents} event(s) without a weight` : 'All events have a weight'} />
        <StatCard icon={AlertTriangle} label="Bins requiring collection" value={stats.needCollection} hint="At 90% or more" tone="danger" />
        <StatCard icon={ClipboardList} label="Pending collection requests" value={stats.pending} hint={`${stats.scheduled} scheduled`} tone="warn" />
        <StatCard icon={Database} label="Data sources" value={`${s.manual}`} hint={`manual · ${s.simulated} simulated · ${s.verified} verified`} tone="info" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Waste by category" subtitle="Items recorded across all disposal records"><CategoryDoughnut totals={stats.catTotals} /></Card>
        <Card title="Waste by campus location" subtitle="Top 10 of 20 collection points (items)"><LocationBar rows={top} height="h-80" /></Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Recent disposal activities" subtitle="Latest records, labelled by source" pad={false} action={<a className="btn-ghost btn-sm" href="#/records">All records</a>}>
          {state.events.length === 0 ? <EmptyState title="No disposal records" text="Record a simulated deposit or a manual observation." /> : (
            <ul className="divide-y divide-line/70 px-5 pb-2">{state.events.slice(0, 6).map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><p className="truncate font-medium text-ink">{e.quantity} x {CATEGORIES[e.category]?.label} <span className="text-muted">· {locName(e.binId)}</span></p><p className="mt-0.5 text-xs text-muted">{e.id} · {fmtDateTime(e.timestamp)}</p></div>
                <SourceBadge source={e.source} />
              </li>))}</ul>
          )}
        </Card>
        <Card title="Latest collection alerts" subtitle="Created automatically at 90% capacity" pad={false} action={<a className="btn-ghost btn-sm" href="#/collection">Manage</a>}>
          {state.alerts.length === 0 ? <EmptyState title="No alerts" text="Alerts appear when a bin reaches 90%." /> : (
            <ul className="divide-y divide-line/70 px-5 pb-2">{state.alerts.slice(0, 5).map((a) => { const cs = alertCollectionStatus(state, a); return (
              <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><p className="truncate font-medium text-ink">{a.location} <span className="tnum text-muted">· {a.capacity}%</span></p><p className="mt-0.5 text-xs text-muted">{a.id} · {a.binId} · {fmtDateTime(a.createdAt)}</p></div>
                <div className="flex shrink-0 flex-col items-end gap-1"><Badge tone={a.priority === 'Critical' ? 'danger' : 'warn'}>{a.priority}</Badge><Badge tone={REQ_TONE[cs] || 'neutral'}>{cs}</Badge></div>
              </li>); })}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
