import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, MapPin, Crosshair, LocateFixed, Layers, WifiOff, Radio, Cpu, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, Badge, Chip, Notice, ProgressBar, REQ_TONE, EmptyState } from '../components/ui.jsx';
import { CATEGORIES, CAT_KEYS, GROUPS, GROUP_KEYS, DEFAULT_MAP_VIEW, TEAMS } from '../data/initialData.js';
import { binStatus, currentFill, eventCount, lastActivity, binCollectionStatus, activeRequestFor, MARKER_COLORS, SOURCE_LABEL } from '../services/selectors.js';
import { fmtDateTime, todayStr, hashParam } from '../services/format.js';

// Leaflet is loaded from a free CDN at runtime (no npm dependency, no API key). If every source fails,
// the page falls back to the directory view and the rest of ECO-TRACK keeps working.
const SOURCES = ['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4', 'https://unpkg.com/leaflet@1.9.4/dist'];
let leafletPromise;
function loadScript(base) {
  return new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css')) {
      const l = document.createElement('link'); l.id = 'leaflet-css'; l.rel = 'stylesheet'; l.href = `${base}/leaflet.css`; document.head.appendChild(l);
    }
    const s = document.createElement('script'); s.src = `${base}/leaflet.js`; s.async = true;
    const timer = setTimeout(() => { s.remove(); reject(new Error('timeout')); }, 10000);
    s.onload = () => { clearTimeout(timer); window.L ? resolve(window.L) : reject(new Error('no L')); };
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('load failed')); };
    document.head.appendChild(s);
  });
}
function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = SOURCES.reduce((p, base) => p.catch(() => loadScript(base)), Promise.reject(new Error('start')));
    leafletPromise.catch(() => { leafletPromise = null; });
  }
  return leafletPromise;
}

const LEGEND = [['Normal (0 to 69%)', MARKER_COLORS.ok], ['Approaching capacity (70 to 89%)', MARKER_COLORS.warn], ['Collection required (90%+)', MARKER_COLORS.danger], ['No recorded data or inactive', MARKER_COLORS.neutral]];

export default function CampusMap() {
  const { state, actions } = useApp();
  const preset = hashParam('bin');
  const [lib, setLib] = useState('loading'); // loading | ready | failed
  const [tilesFailed, setTilesFailed] = useState(false);
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(preset || '');
  const [placing, setPlacing] = useState('');
  const divRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const placingRef = useRef('');
  const fitted = useRef(false);
  placingRef.current = placing;

  const needle = q.trim().toLowerCase();
  const visible = state.bins.filter((b) => (group === 'all' || b.group === group) && `${b.location} ${b.id}`.toLowerCase().includes(needle));
  const withCoords = state.bins.filter((b) => state.locationCoords[b.id]);
  const sel = state.bins.find((b) => b.id === selected);

  useEffect(() => { let off = false; loadLeaflet().then(() => !off && setLib('ready')).catch(() => !off && setLib('failed')); return () => { off = true; }; }, []);

  // Create the map once Leaflet is available.
  useEffect(() => {
    if (lib !== 'ready' || !divRef.current || mapRef.current) return undefined;
    const L = window.L;
    const centre = state.campusCentre;
    const map = L.map(divRef.current, { zoomControl: true, scrollWheelZoom: true }).setView(centre ? [centre.lat, centre.lng] : [DEFAULT_MAP_VIEW.lat, DEFAULT_MAP_VIEW.lng], centre ? 17 : DEFAULT_MAP_VIEW.zoom);
    let loaded = false; let errors = 0;
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    tiles.on('tileload', () => { loaded = true; setTilesFailed(false); });
    tiles.on('tileerror', () => { errors += 1; if (!loaded && errors > 3) setTilesFailed(true); });
    map.on('click', (e) => { const id = placingRef.current; if (id) { actions.setCoords({ binId: id, lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6), note: 'Placed by clicking the map' }); setPlacing(''); } });
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize()) : null;
    if (ro) ro.observe(divRef.current);
    setTimeout(() => map.invalidateSize(), 250);
    return () => { if (ro) ro.disconnect(); map.remove(); mapRef.current = null; layerRef.current = null; fitted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib]);

  // Markers come from the same bin records as the rest of the app, so they update automatically.
  useEffect(() => {
    const L = window.L; const map = mapRef.current; const layer = layerRef.current;
    if (lib !== 'ready' || !map || !layer) return;
    layer.clearLayers();
    const pts = [];
    visible.forEach((b) => {
      const c = state.locationCoords[b.id]; if (!c) return;
      const st = binStatus(b);
      const m = L.circleMarker([c.lat, c.lng], { radius: b.id === selected ? 14 : 10, color: b.id === selected ? '#152A35' : '#ffffff', weight: b.id === selected ? 3 : 2, fillColor: st.color, fillOpacity: 1 });
      m.bindTooltip(`${b.id} · ${b.location}${c.illustrative ? ' (illustrative)' : ''}`);
      m.on('click', () => setSelected(b.id));
      m.addTo(layer); pts.push([c.lat, c.lng]);
    });
    if (!fitted.current && pts.length) { map.fitBounds(pts, { padding: [40, 40], maxZoom: 18 }); fitted.current = true; }
  }, [lib, state.bins, state.locationCoords, group, q, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus the map on the selected marker.
  useEffect(() => {
    const c = sel && state.locationCoords[sel.id];
    if (c && mapRef.current) mapRef.current.setView([c.lat, c.lng], Math.max(mapRef.current.getZoom(), 17));
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const fitAll = () => { const pts = withCoords.map((b) => [state.locationCoords[b.id].lat, state.locationCoords[b.id].lng]); if (pts.length && mapRef.current) mapRef.current.fitBounds(pts, { padding: [40, 40], maxZoom: 18 }); };
  const noMarkers = withCoords.length === 0;
  const hasIllustrative = withCoords.some((b) => state.locationCoords[b.id].illustrative);

  return (
    <>
      <PageHeader title="Campus map" subtitle="Proposed e-waste collection points on an interactive OpenStreetMap. Marker colours update from the same bin records as the rest of ECO-TRACK." />

      <div className="mb-4"><Notice title="Proposed locations only">This map shows proposed collection locations. It is not proof that physical bins have been installed. No official or surveyed campus coordinates are built in: markers appear only for locations where a user has entered coordinates.</Notice></div>

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-72"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" placeholder="Search building name or bin ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search buildings" /></div>
        <div className="flex flex-wrap gap-2"><Chip active={group === 'all'} onClick={() => setGroup('all')}>All</Chip>{GROUP_KEYS.map((g) => <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{GROUPS[g].short}</Chip>)}</div>
      </div>

      {(lib === 'failed' || tilesFailed) && (
        <div className="mb-4"><Notice tone="warn" icon={WifiOff} title={lib === 'failed' ? 'The map library could not be loaded' : 'Map tiles could not be loaded'}>The map needs an internet connection. You can still use the directory below, and the Campus Locations page shows every collection point.</Notice></div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="card relative overflow-hidden">
            {lib === 'failed' ? <div className="flex h-[360px] items-center justify-center lg:h-[560px]"><EmptyState icon={WifiOff} title="Map unavailable offline" text="Use the collection point list or the Campus Locations page." /></div>
              : <div ref={divRef} className="z-0 h-[380px] w-full bg-surface lg:h-[560px]" role="application" aria-label="Interactive campus map" />}
            {lib === 'loading' && <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-muted">Loading map...</div>}
            {lib === 'ready' && noMarkers && <div className="pointer-events-none absolute left-3 right-3 top-3 z-[500] rounded-lg border border-warn/40 bg-white/95 p-3 text-xs text-ink shadow">Showing a general Lagos area view, not the campus. No verified campus coordinates have been entered yet. Select a collection point and set its coordinates to place a marker.</div>}
            {placing && <div className="absolute inset-x-3 bottom-3 z-[500] flex items-center justify-between gap-2 rounded-lg bg-navy p-3 text-xs text-white shadow"><span>Click the map to place the marker for {placing}.</span><button className="btn-sm rounded-md bg-white px-2 py-1 font-semibold text-navy" onClick={() => setPlacing('')}>Cancel</button></div>}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink">
            {LEGEND.map(([l, c]) => <span key={l} className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border border-white shadow" style={{ background: c }} />{l}</span>)}
            <span className="text-muted">{withCoords.length} of {state.bins.length} points have coordinates</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-ghost btn-sm" onClick={fitAll} disabled={noMarkers || lib !== 'ready'}><LocateFixed size={14} /> Fit all markers</button>
            <button className="btn-ghost btn-sm" onClick={() => { actions.loadIllustrativeLayout(); fitted.current = false; }}><Layers size={14} /> Load illustrative layout (demo only)</button>
            {hasIllustrative && <button className="btn-ghost btn-sm" onClick={() => { actions.clearIllustrative(); }}><Trash2 size={14} /> Remove illustrative markers</button>}
          </div>
          {hasIllustrative && <p className="mt-2 text-xs text-warn">ILLUSTRATIVE markers are on a fictional grid for demonstration. They are not real positions.</p>}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {sel ? <Panel bin={sel} onClose={() => setSelected('')} placing={placing} setPlacing={setPlacing} /> : (
            <Card title="Collection points" subtitle="Select one to see its details" pad={false}>
              <ul className="max-h-[520px] divide-y divide-line/70 overflow-y-auto px-2 pb-2">
                {visible.length === 0 && <li className="p-4 text-sm text-muted">No locations match.</li>}
                {visible.map((b) => { const st = binStatus(b); const cf = currentFill(b); return (
                  <li key={b.id}><button className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left hover:bg-surface" onClick={() => setSelected(b.id)}>
                    <span className="flex min-w-0 items-center gap-2.5"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: st.color }} /><span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{b.location}</span><span className="tnum block text-[11px] text-muted">{b.id}{state.locationCoords[b.id] ? '' : ' · no coordinates'}</span></span></span>
                    <span className="tnum text-xs font-semibold text-ink">{cf ? `${cf.value}%` : '-'}</span>
                  </button></li>); })}
              </ul>
            </Card>
          )}
          <CentreCard />
        </div>
      </div>

      <details className="card mt-6 p-5">
        <summary className="cursor-pointer text-sm font-semibold text-ink">Map demonstration guide</summary>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink">
          <li>Open this Campus Map. If no markers appear, press <b>Load illustrative layout (demo only)</b> or enter real coordinates for a location.</li>
          <li>Select a collection point from the list or by clicking its marker.</li>
          <li>Read its bin ID, capacity and status in the side panel.</li>
          <li>Use <b>Simulate deposit</b> in the panel to add e-waste.</li>
          <li>Watch the marker colour change (green, yellow, red) as capacity increases.</li>
          <li>When the bin reaches 90% the marker turns red and a collection alert is created. Use <b>Create collection request</b>.</li>
          <li>Use <b>Schedule</b> then <b>Mark collected</b> (demo shortcuts, or the Collection & Alerts page) and watch the marker return to green.</li>
        </ol>
        <p className="mt-3 text-xs text-muted">Collection points are proposed. The map is a representation, not evidence of installed bins.</p>
      </details>
    </>
  );
}

function Panel({ bin, onClose, placing, setPlacing }) {
  const { state, actions } = useApp();
  const st = binStatus(bin); const cf = currentFill(bin); const cs = binCollectionStatus(state, bin.id);
  const req = activeRequestFor(state, bin.id);
  const c = state.locationCoords[bin.id];
  const [dep, setDep] = useState({ category: 'cable', quantity: 5 });
  const [co, setCo] = useState({ lat: c?.lat ?? '', lng: c?.lng ?? '', note: c?.note || '' });
  useEffect(() => { setCo({ lat: state.locationCoords[bin.id]?.lat ?? '', lng: state.locationCoords[bin.id]?.lng ?? '', note: state.locationCoords[bin.id]?.note || '' }); }, [bin.id, state.locationCoords]);

  return (
    <Card title={bin.location} subtitle={`${bin.id} · proposed collection point`} action={<button className="btn-ghost btn-sm" onClick={onClose}>Back to list</button>}>
      <div className="flex items-center justify-between"><Badge tone={st.tone}>{st.label}</Badge><span className="stat !text-2xl text-ink">{cf ? `${cf.value}%` : '-'}</span></div>
      <div className="mt-2"><ProgressBar value={cf ? cf.value : 0} tone={st.tone === 'neutral' ? 'ok' : st.tone} /></div>
      <p className="mt-1 text-[11px] text-muted">{cf ? `${SOURCE_LABEL[cf.source]} · ${fmtDateTime(cf.at)}` : 'No recorded data'}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
        <div><dt className="text-muted">Operational status</dt><dd className="font-medium text-ink">{bin.operationalStatus}</dd></div>
        <div><dt className="text-muted">Collection status</dt><dd><Badge tone={REQ_TONE[cs] || 'neutral'}>{cs}</Badge></dd></div>
        <div><dt className="text-muted">Last recorded activity</dt><dd className="font-medium text-ink">{fmtDateTime(lastActivity(state, bin.id))}</dd></div>
        <div><dt className="text-muted">Disposal events</dt><dd className="tnum font-medium text-ink">{eventCount(state, bin.id)}</dd></div>
        <div className="col-span-2"><dt className="text-muted">Waste categories accepted</dt><dd className="font-medium text-ink">{bin.accepts.map((k) => CATEGORIES[k].label).join(', ')}</dd></div>
      </dl>
      <a className="btn-ghost btn-sm mt-3 w-full" href={`#/bins?bin=${bin.id}`}><Radio size={14} /> Open monitoring record</a>

      <div className="mt-4 border-t border-line pt-4">
        <p className="mb-2 text-[13px] font-semibold text-ink">Demo actions</p>
        <div className="flex gap-2">
          <select className="input" value={dep.category} onChange={(e) => setDep({ ...dep, category: e.target.value })} aria-label="Category">{CAT_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}</select>
          <input type="number" min="1" max="50" className="input !w-20" value={dep.quantity} onChange={(e) => setDep({ ...dep, quantity: e.target.value })} aria-label="Quantity" />
        </div>
        <button className="btn-primary btn-sm mt-2 w-full" onClick={() => actions.deposit({ binId: bin.id, ...dep })}><Cpu size={14} /> Simulate deposit</button>
        {!req && cf && cf.value >= 90 && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => actions.createRequest({ binId: bin.id })}>Create collection request</button>}
        {req?.status === 'PENDING' && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => actions.scheduleRequest({ id: req.id, date: todayStr(), team: TEAMS[0] })}>Schedule today (demo shortcut)</button>}
        {req?.status === 'SCHEDULED' && <button className="btn-ghost btn-sm mt-2 w-full" onClick={() => actions.completeCollection({ id: req.id })}>Mark collected (demo shortcut)</button>}
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <p className="mb-2 text-[13px] font-semibold text-ink">Map position {c?.illustrative && <Badge tone="warn">ILLUSTRATIVE</Badge>}</p>
        <div className="grid grid-cols-2 gap-2">
          <input className="input" inputMode="decimal" placeholder="Latitude" value={co.lat} onChange={(e) => setCo({ ...co, lat: e.target.value })} aria-label="Latitude" />
          <input className="input" inputMode="decimal" placeholder="Longitude" value={co.lng} onChange={(e) => setCo({ ...co, lng: e.target.value })} aria-label="Longitude" />
        </div>
        <input className="input mt-2" placeholder="How were these obtained? (optional)" value={co.note} onChange={(e) => setCo({ ...co, note: e.target.value })} aria-label="Coordinate note" />
        <div className="mt-2 flex flex-wrap gap-2">
          <button className="btn-primary btn-sm" onClick={() => actions.setCoords({ binId: bin.id, ...co })}>Save coordinates</button>
          <button className="btn-ghost btn-sm" onClick={() => setPlacing(placing === bin.id ? '' : bin.id)}><Crosshair size={14} /> Click map to place</button>
          {c && <button className="btn-ghost btn-sm" onClick={() => actions.clearCoords({ binId: bin.id })}>Clear</button>}
        </div>
        <p className="mt-2 text-[11px] text-muted">Coordinates are entered by users and are not surveyed or verified by ECO-TRACK.</p>
      </div>
    </Card>
  );
}

function CentreCard() {
  const { state, actions } = useApp();
  const c = state.campusCentre;
  const [v, setV] = useState({ lat: c?.lat ?? '', lng: c?.lng ?? '' });
  return (
    <Card title="Campus centre" subtitle="Optional: where the map opens">
      <div className="grid grid-cols-2 gap-2">
        <input className="input" inputMode="decimal" placeholder="Latitude" value={v.lat} onChange={(e) => setV({ ...v, lat: e.target.value })} aria-label="Centre latitude" />
        <input className="input" inputMode="decimal" placeholder="Longitude" value={v.lng} onChange={(e) => setV({ ...v, lng: e.target.value })} aria-label="Centre longitude" />
      </div>
      <div className="mt-2 flex gap-2"><button className="btn-ghost btn-sm" onClick={() => actions.setCentre(v)}><MapPin size={14} /> Save centre</button>{c && <button className="btn-ghost btn-sm" onClick={() => { actions.setCentre({ lat: null, lng: null }); setV({ lat: '', lng: '' }); }}>Clear</button>}</div>
      <p className="mt-2 text-[11px] text-muted">Reload the page after changing the centre. With no centre set, the map shows a general Lagos view.</p>
    </Card>
  );
}
