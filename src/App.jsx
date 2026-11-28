import { useEffect, useState } from 'react';
import { LayoutDashboard, Radio, ClipboardList, Recycle, Info, Menu, X, Leaf, CheckCircle2, AlertCircle, AlertTriangle, Building2, Map, FolderKanban, Truck, BarChart3, Download } from 'lucide-react';
import { useApp } from './context/AppContext.jsx';
import { Notice } from './components/ui.jsx';
import { readBackup } from './services/storageService.js';
import { downloadText } from './services/reportService.js';
import Dashboard from './pages/Dashboard.jsx';
import CampusLocations from './pages/CampusLocations.jsx';
import CampusMap from './pages/CampusMap.jsx';
import BinMonitoring from './pages/BinMonitoring.jsx';
import RecordsTracking from './pages/RecordsTracking.jsx';
import CollectionAlerts from './pages/CollectionAlerts.jsx';
import ReverseLogistics from './pages/ReverseLogistics.jsx';
import Reports from './pages/Reports.jsx';
import ProjectInfo from './pages/ProjectInfo.jsx';

const ROUTES = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, Page: Dashboard },
  { path: 'locations', label: 'Campus Locations', icon: Building2, Page: CampusLocations },
  { path: 'map', label: 'Campus Map', icon: Map, Page: CampusMap },
  { path: 'bins', label: 'Smart Bin Monitoring', icon: Radio, Page: BinMonitoring },
  { path: 'records', label: 'Records & Tracking', icon: FolderKanban, Page: RecordsTracking },
  { path: 'collection', label: 'Collection & Alerts', icon: ClipboardList, Page: CollectionAlerts },
  { path: 'logistics', label: 'Reverse Logistics', icon: Truck, Page: ReverseLogistics },
  { path: 'reports', label: 'Reports', icon: BarChart3, Page: Reports },
  { path: 'info', label: 'Project Information', icon: Info, Page: ProjectInfo },
];
const ALIASES = { recycling: 'logistics' };
const current = () => {
  const r = window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard';
  return ALIASES[r] || r;
};

function Nav({ route, onNavigate }) {
  return (
    <nav className="flex flex-col gap-1 px-3 pb-4">
      {ROUTES.map(({ path, label, icon: Icon }, i) => (
        <a key={path} href={`#/${path}`} onClick={onNavigate}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${route === path ? 'bg-forest text-white' : 'text-ink hover:bg-line/60'} ${i === ROUTES.length - 1 ? 'mt-4' : ''}`}>
          <Icon size={17} /> {label}
        </a>
      ))}
    </nav>
  );
}

const Brand = () => (
  <div className="flex items-center gap-2.5 px-6 py-6">
    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest text-mint"><Leaf size={19} /></span>
    <div>
      <p className="font-display text-[17px] font-extrabold leading-none tracking-tight text-forest">ECO-TRACK</p>
      <p className="mt-1 text-[11px] text-muted">Anchor University</p>
    </div>
  </div>
);

function Toasts() {
  const { toasts } = useApp();
  const icon = { success: <CheckCircle2 size={16} className="text-success" />, error: <AlertCircle size={16} className="text-danger" />, warn: <AlertTriangle size={16} className="text-warn" /> };
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="card flex items-start gap-2.5 p-3 text-sm shadow-lg">{icon[t.type]}<span>{t.message}</span></div>
      ))}
    </div>
  );
}

function StorageNotice() {
  const { notice, dismissNotice } = useApp();
  if (!notice) return null;
  const dismiss = <button className="rounded-md p-1 hover:bg-white/60" onClick={dismissNotice} aria-label="Dismiss"><X size={16} /></button>;
  const backup = readBackup();
  return (
    <div className="mb-5">
      <Notice tone="warn" title={notice === 'migrated' ? 'Your previous ECO-TRACK data was saved as a backup' : 'Saved data could not be read'} action={dismiss}>
        {notice === 'migrated'
          ? 'This version uses the 20 Anchor University collection points, so the earlier sample bins were archived instead of deleted.'
          : 'A copy of the unreadable data was kept in this browser and the demonstration dataset was loaded.'}
        {notice === 'migrated' && backup && (
          <button className="btn-ghost btn-sm mt-2 block" onClick={() => downloadText('ecotrack-v1-backup.json', backup, 'application/json')}><Download size={14} className="mr-1 inline" />Download backup (JSON)</button>
        )}
      </Notice>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState(current());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onHash = () => { setRoute(current()); setOpen(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const active = ROUTES.find((r) => r.path === route) || ROUTES[0];
  const Page = active.Page;
  useEffect(() => { document.title = `${active.label} | ECO-TRACK Anchor University`; }, [active]);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <Brand />
        <div className="min-h-0 flex-1 overflow-y-auto"><Nav route={active.path} /></div>
        <p className="px-6 py-4 text-[11px] leading-relaxed text-muted">Intelligent campus e-waste collection, monitoring and reverse logistics.</p>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col overflow-y-auto bg-white">
            <div className="flex items-center justify-between pr-3"><Brand /><button onClick={() => setOpen(false)} className="rounded-md p-1.5 hover:bg-surface" aria-label="Close menu"><X size={18} /></button></div>
            <Nav route={active.path} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-10">
          <button className="rounded-md p-1.5 hover:bg-surface lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-warn" />
          <p className="text-xs font-medium text-navy sm:text-[13px]">Academic simulation mode: IoT readings are simulated, manual observations are labelled separately. No physical sensors are connected.</p>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <StorageNotice />
          <Page />
        </main>
      </div>
      <Toasts />
    </div>
  );
}
