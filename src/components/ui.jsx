import { Battery, Plug, Cable, Headphones, Inbox, X, Info, AlertTriangle, ShieldCheck } from 'lucide-react';
import { SOURCE_LABEL } from '../services/selectors.js';

export const CAT_ICON = { battery: Battery, charger: Plug, cable: Cable, other: Headphones };

const TONES = {
  ok: 'bg-success/10 text-success',
  warn: 'bg-warn/15 text-[#98650f]',
  danger: 'bg-danger/10 text-danger',
  info: 'bg-navy/10 text-navy',
  neutral: 'bg-line text-muted',
};
export const REQ_TONE = { PENDING: 'warn', SCHEDULED: 'info', COLLECTED: 'ok', 'No request': 'neutral' };
export const DEL_TONE = { 'AWAITING DISPATCH': 'warn', 'IN TRANSIT': 'info', DELIVERED: 'ok' };
const BAR = { ok: 'bg-success', warn: 'bg-warn', danger: 'bg-danger' };

export const Badge = ({ tone = 'neutral', children }) => <span className={`badge ${TONES[tone]}`}>{children}</span>;

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="h-page text-ink">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, subtitle, action, children, className = '', pad = true }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      {(title || action) && (
        <header className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="h-card text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={pad ? 'p-5' : 'pt-3'}>{children}</div>
    </section>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'ok' }) {
  const bg = { ok: 'bg-mint/60 text-forest', warn: 'bg-warn/15 text-[#98650f]', danger: 'bg-danger/10 text-danger', info: 'bg-navy/10 text-navy' }[tone];
  return (
    <div className="card min-w-0 p-5">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-muted">{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${bg}`}><Icon size={16} /></span>
      </div>
      <div className="stat mt-3 text-ink">{value}</div>
      <div className="mt-1 text-xs text-muted">{hint}</div>
    </div>
  );
}

export function ProgressBar({ value, tone = 'ok' }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-all duration-500 ${BAR[tone]}`} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-mint/50 text-forest"><Icon size={20} /></span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-muted">{text}</p>
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4" onClick={onClose}>
      <div className={`card max-h-[90vh] w-full overflow-y-auto p-5 ${wide ? 'max-w-2xl' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="h-card text-base">{title}</h2>
          <button className="rounded-md p-1 text-muted hover:bg-surface" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const TableWrap = ({ children }) => <div className="overflow-x-auto"><div className="min-w-full">{children}</div></div>;

// ---- Record source and verification labels (kept separate on purpose) ------------------------
export const SourceBadge = ({ source }) => <Badge tone={source === 'MANUAL_OBSERVATION' ? 'warn' : 'info'}>{SOURCE_LABEL[source] || source}</Badge>;
export const VerifiedBadge = ({ verified }) => (verified ? <Badge tone="ok"><ShieldCheck size={12} className="mr-1" />VERIFIED RECORD</Badge> : null);
export const RecordBadges = ({ rec }) => (
  <span className="flex flex-wrap items-center gap-1"><SourceBadge source={rec.source} /><VerifiedBadge verified={rec.verified} /></span>
);

export function Notice({ tone = 'info', icon, title, children, action }) {
  const Icon = icon || (tone === 'warn' ? AlertTriangle : Info);
  const cls = { info: 'border-navy/15 bg-navy/5 text-navy', warn: 'border-warn/40 bg-warn/10 text-[#7a500c]', danger: 'border-danger/30 bg-danger/5 text-danger', ok: 'border-success/30 bg-success/5 text-forest' }[tone];
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-3.5 text-[13px] leading-relaxed ${cls}`}>
      <Icon size={17} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{title && <p className="font-semibold">{title}</p>}<div>{children}</div></div>
      {action}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1" role="tablist">
      {tabs.map(([k, label, count]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-[13px] font-semibold transition-colors ${value === k ? 'bg-forest text-white' : 'text-ink hover:bg-surface'}`}>
          {label}{count != null && <span className={`ml-1.5 text-[11px] ${value === k ? 'text-mint' : 'text-muted'}`}>{count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Chip = ({ active, onClick, children }) => (
  <button onClick={onClick} className={`btn btn-sm ${active ? 'bg-forest text-white' : 'border border-line bg-white text-ink hover:bg-surface'}`}>{children}</button>
);

export function ConfirmModal({ title, children, confirmLabel = 'Confirm', danger = false, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-sm text-ink">{children}</div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'bg-danger text-white hover:opacity-90' : 'btn-primary'}`} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export const BatteryNotice = () => (
  <Notice tone="warn" title="Battery safety">
    Batteries should be collected in a dedicated, appropriate compartment. Damaged, swollen or leaking batteries need specialised handling and must not be treated as ordinary waste. This prototype does not detect hazardous materials.
  </Notice>
);
