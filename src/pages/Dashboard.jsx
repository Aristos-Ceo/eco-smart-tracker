import { Boxes, Scale, AlertTriangle, ClipboardList, Radio, Truck, FileBarChart2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Badge, ProgressBar, EmptyState, CAT_ICON, REQ_TONE } from '../components/ui.jsx';
import { CategoryDoughnut, MonthlyChart } from '../components/Charts.jsx';
import { statusOf, alertCollectionStatus } from '../services/simulationService.js';
import { CATEGORIES } from '../data/initialData.js';
import { fmtDateTime, plural } from '../services/format.js';

export default function Dashboard() {
  const { state, stats } = useApp();
  const events = state.events.slice(0, 6);
  const alerts = state.alerts.slice(0, 4);
  const binName = (id) => state.bins.find((b) => b.id === id)?.location || '';

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live overview of smart e-waste bins, collection activity and recycling progress across campus." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Boxes} label="Registered bins" value={stats.totalBins} hint="Lecture halls, laboratory and ICT building" />
        <StatCard icon={Scale} label="E-waste collected" value={`${stats.collectedKg} kg`} hint={`${plural(stats.totalItems, 'item')} recorded by bins (estimated weight)`} />
        <StatCard icon={AlertTriangle} label="Bins requiring collection" value={stats.needCollection} hint="At or above 90% capacity" tone={stats.needCollection ? 'danger' : 'ok'} />
        <StatCard icon={ClipboardList} label="Pending collection requests" value={stats.pending} hint={`${stats.scheduled} scheduled, ${stats.pending - stats.scheduled} awaiting scheduling`} tone={stats.pending ? 'warn' : 'ok'} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2" title="E-waste by category" subtitle="Items recorded across all bins"><CategoryDoughnut totals={stats.catTotals} /></Card>
        <Card className="lg:col-span-3" title="Collection activity" subtitle="Last six months: kilograms collected and items deposited"><MonthlyChart series={stats.monthly} /></Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Bin capacity overview" subtitle="Simulated sensor readings">
          <ul className="space-y-4">
            {state.bins.map((b) => {
              const st = statusOf(b.capacity);
              return (
                <li key={b.id}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium">{b.id} <span className="font-normal text-muted">{b.location}</span></span>
                    <span className="tnum font-semibold">{Math.round(b.capacity)}%</span>
                  </div>
                  <ProgressBar value={b.capacity} tone={st.tone} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title="Recent disposal activity" subtitle="Latest simulated deposits" pad={false}>
          {events.length === 0 ? <EmptyState title="No activity yet" text="Deposits appear here as soon as you simulate them." /> : (
            <ul className="divide-y divide-line px-5">
              {events.map((e) => {
                const Icon = CAT_ICON[e.category];
                return (
                  <li key={e.id} className="flex items-center gap-3 py-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mint/50 text-forest"><Icon size={15} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{e.quantity} x {CATEGORIES[e.category]?.depositLabel}</p>
                      <p className="truncate text-xs text-muted">{e.binId}, {binName(e.binId)}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{fmtDateTime(e.timestamp)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Latest collection alerts" subtitle="Raised automatically at 90% capacity" pad={false}>
          {alerts.length === 0 ? <EmptyState title="No alerts" text="All bins are below the collection threshold." /> : (
            <ul className="divide-y divide-line px-5">
              {alerts.map((a) => {
                const cs = alertCollectionStatus(state, a);
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{a.binId} at {Math.round(a.capacity)}%</p>
                      <p className="truncate text-xs text-muted">{a.location}, {fmtDateTime(a.createdAt)}</p>
                    </div>
                    <Badge tone={REQ_TONE[cs]}>{cs}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Collection performance" subtitle="Based on all collection and delivery records">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ['Completion rate', `${stats.perf.rate}%`],
              ['Avg. time to collect', `${stats.perf.avgHours} h`],
              ['Collections done', stats.completed],
              ['Delivered to recyclers', `${stats.perf.deliveryRate}%`],
            ].map(([l, v]) => (
              <div key={l}>
                <p className="stat text-[1.75rem]">{v}</p>
                <p className="mt-1 text-xs text-muted">{l}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Quick actions">
          <div className="flex flex-col gap-2">
            <a href="#/bins" className="btn-ghost"><Radio size={16} /> Simulate a deposit</a>
            <a href="#/collection" className="btn-ghost"><ClipboardList size={16} /> Manage collections</a>
            <a href="#/recycling" className="btn-ghost"><Truck size={16} /> Track deliveries</a>
            <a href="#/recycling" className="btn-ghost"><FileBarChart2 size={16} /> Export reports</a>
          </div>
        </Card>
      </div>
    </>
  );
}
