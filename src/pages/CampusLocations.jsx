import { useState } from 'react';
import { Search, MapPin, Radio, SearchX } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Badge, ProgressBar, EmptyState, Chip, CAT_ICON, REQ_TONE } from '../components/ui.jsx';
import { GROUPS, GROUP_KEYS, CATEGORIES } from '../data/initialData.js';
import { binStatus, currentFill, eventCount, lastActivity, binCollectionStatus, needsCollection, SOURCE_LABEL } from '../services/selectors.js';
import { fmtDateTime } from '../services/format.js';

export default function CampusLocations() {
  const { state } = useApp();
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const shown = state.bins.filter((b) => (group === 'all' || b.group === group) && `${b.location} ${b.id}`.toLowerCase().includes(needle));
  const requiring = state.bins.filter(needsCollection).length;

  return (
    <>
      <PageHeader title="Campus locations" subtitle="The 20 proposed e-waste collection points at Anchor University. These are proposed demonstration bins, not installed hardware.">
        <div className="flex items-center gap-4 rounded-xl border border-line bg-white px-4 py-2.5 text-sm">
          <span><b className="tnum text-ink">{state.bins.length}</b> <span className="text-muted">collection points</span></span>
          <span className="h-4 w-px bg-line" />
          <span><b className="tnum text-danger">{requiring}</b> <span className="text-muted">requiring collection</span></span>
        </div>
      </PageHeader>

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-72">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search building name or bin ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search locations" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={group === 'all'} onClick={() => setGroup('all')}>All locations</Chip>
          {GROUP_KEYS.map((g) => <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{GROUPS[g].short}</Chip>)}
        </div>
      </div>

      {shown.length === 0 ? <div className="card"><EmptyState icon={SearchX} title="No locations match" text="Try a different search or category filter." /></div> : (
        GROUP_KEYS.filter((g) => shown.some((b) => b.group === g)).map((g) => (
          <section key={g} className="mb-8">
            <h2 className="h-section mb-1 text-ink">{GROUPS[g].label}</h2>
            <p className="mb-3 text-xs text-muted">{shown.filter((b) => b.group === g).length} proposed collection point(s){g === 'hostel' ? ' (placed in shared, accessible areas, not inside rooms)' : ''}</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.filter((b) => b.group === g).map((b) => {
                const st = binStatus(b); const cf = currentFill(b); const cs = binCollectionStatus(state, b.id); const hasCoords = !!state.locationCoords[b.id];
                return (
                  <article key={b.id} className="card flex min-w-0 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="h-card truncate text-base text-ink">{b.location}</h3><p className="tnum mt-0.5 text-xs font-semibold text-leaf">{b.id}</p></div>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                    <div className="mt-4">
                      <div className="mb-1.5 flex items-baseline justify-between text-xs"><span className="text-muted">Current capacity</span><span className="tnum font-semibold text-ink">{cf ? `${cf.value}%` : 'No data'}</span></div>
                      <ProgressBar value={cf ? cf.value : 0} tone={st.tone === 'neutral' ? 'ok' : st.tone} />
                      {cf && <p className="mt-1 text-[11px] text-muted">{SOURCE_LABEL[cf.source]}</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {b.accepts.map((k) => { const I = CAT_ICON[k]; return <span key={k} title={CATEGORIES[k].label} className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 text-[11px] text-muted"><I size={12} />{CATEGORIES[k].label}</span>; })}
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                      <div><dt className="text-muted">Operational status</dt><dd className="font-medium text-ink">{b.operationalStatus}</dd></div>
                      <div><dt className="text-muted">Disposal events</dt><dd className="tnum font-medium text-ink">{eventCount(state, b.id)}</dd></div>
                      <div><dt className="text-muted">Last activity</dt><dd className="font-medium text-ink">{fmtDateTime(lastActivity(state, b.id))}</dd></div>
                      <div><dt className="text-muted">Collection</dt><dd><Badge tone={REQ_TONE[cs] || 'neutral'}>{cs}</Badge></dd></div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                      <a className="btn-ghost btn-sm" href={`#/bins?bin=${b.id}`}><Radio size={14} /> Monitor</a>
                      <a className="btn-ghost btn-sm" href={`#/map?bin=${b.id}`}><MapPin size={14} /> {hasCoords ? 'View on map' : 'Set map position'}</a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}
      <p className="text-xs text-muted">All figures are simulated demonstration data unless a record is labelled as a manual observation.</p>
    </>
  );
}
