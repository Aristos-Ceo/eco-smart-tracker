import { useEffect, useState } from 'react';
import { LayoutDashboard, Radio, ClipboardList, Recycle, Info, Menu, X, Leaf, CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';
import { useApp } from './context/AppContext.jsx';
import Dashboard from './pages/Dashboard.jsx';
import BinMonitoring from './pages/BinMonitoring.jsx';
import CollectionAlerts from './pages/CollectionAlerts.jsx';
import RecyclingReports from './pages/RecyclingReports.jsx';
import ProjectInfo from './pages/ProjectInfo.jsx';

const ROUTES = [
  { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, Page: Dashboard },
  { path: 'bins', label: 'Smart Bin Monitoring', icon: Radio, Page: BinMonitoring },
  { path: 'collection', label: 'Collection & Alerts', icon: ClipboardList, Page: CollectionAlerts },
  { path: 'recycling', label: 'Recycling & Reports', icon: Recycle, Page: RecyclingReports },
  { path: 'info', label: 'Project Information', icon: Info, Page: ProjectInfo },
];
const current = () => window.location.hash.replace(/^#\/?/, '') || 'dashboard';

function Nav({ route, onNavigate }) {
  return (
    <nav className="flex flex-col gap-1 px-3">
      {ROUTES.map(({ path, label, icon: Icon }, i) => (
        <a key={path} href={`#/${path}`} onClick={onNavigate}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${route === path ? 'bg-forest text-white' : 'text-ink hover:bg-line/60'} ${i === 4 ? 'mt-4' : ''}`}>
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
      <p className="mt-1 text-[11px] text-muted">Responsible recycling</p>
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

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <Brand />
        <Nav route={active.path} />
        <p className="mt-auto px-6 pb-6 text-[11px] leading-relaxed text-muted">Intelligent electronic waste collection. Transparent tracking. Responsible recycling.</p>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-white">
            <div className="flex items-center justify-between pr-3"><Brand /><button onClick={() => setOpen(false)} className="rounded-md p-1.5 hover:bg-surface" aria-label="Close menu"><X size={18} /></button></div>
            <Nav route={active.path} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-10">
          <button className="rounded-md p-1.5 hover:bg-surface lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-warn" />
          <p className="text-xs font-medium text-navy sm:text-[13px]">IoT Simulation Mode: readings are simulated for this academic prototype.</p>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <Page />
        </main>
      </div>
      <Toasts />
    </div>
  );
}
