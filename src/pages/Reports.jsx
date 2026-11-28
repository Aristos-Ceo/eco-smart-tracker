import { useState } from 'react';
import { Download, Database, Boxes, Recycle, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PageHeader, Card, StatCard, Notice } from '../components/ui.jsx';
import ResetButton from '../components/ResetModal.jsx';
import { CategoryDoughnut, LocationBar, MonthlyChart } from '../components/Charts.jsx';
import { locationTotals, downloadCsv, downloadJson, EXPORTS } from '../services/reportService.js';

export default function Reports() {
  const { state, stats } = useApp();
  const [exp, setExp] = useState('summary');
  const rows = locationTotals(state);

  return (
    <>
      <PageHeader title="Reports" subtitle="Charts and CSV exports built from the live ECO-TRACK records.">
        <ResetButton />
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Boxes} label="Items recorded" value={stats.totalItems} hint={`${stats.totalEvents} disposal events`} />
        <StatCard icon={Recycle} label="Collected weight" value={`${stats.collectedKg} kg`} hint={`${stats.completed} collections`} />
        <StatCard icon={Clock} label="Avg. collection time" value={`${stats.perf.avgHours} h`} hint={`${stats.perf.rate}% of requests completed`} tone="info" />
        <StatCard icon={Database} label="Records by source" value={stats.sources.manual} hint={`manual · ${stats.sources.simulated} simulated · ${stats.sources.verified} verified`} tone="warn" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Waste by category" subtitle="Items recorded in all disposal records"><CategoryDoughnut totals={stats.catTotals} /></Card>
        <Card title="Monthly activity" subtitle="Collected weight and items deposited"><MonthlyChart series={stats.monthly} /></Card>
      </div>
      <Card className="mb-6" title="Waste by campus location" subtitle="Items recorded per collection point"><LocationBar rows={rows} height="h-[34rem]" /></Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="CSV reports" subtitle="Every export includes the data source and verification status of each record.">
          <label className="label" htmlFor="x-sel">Report</label>
          <select id="x-sel" className="input" value={exp} onChange={(e) => setExp(e.target.value)}>{Object.entries(EXPORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <button className="btn-primary mt-3" onClick={() => downloadCsv(EXPORTS[exp].file, EXPORTS[exp].fn(state))}><Download size={16} /> Download CSV</button>
        </Card>
        <Card title="Data management" subtitle="Everything is stored in this browser (LocalStorage).">
          <p className="mb-3 text-sm text-muted">Download a full JSON backup before resetting or clearing browser data. Reset restores the simulated demonstration dataset.</p>
          <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={() => downloadJson('ecotrack-backup.json', state)}><Download size={16} /> Export all data (JSON)</button><ResetButton /></div>
        </Card>
      </div>
      <div className="mt-6"><Notice>Figures include simulated demonstration data. Use the Records & Tracking page to see which records are simulated, manually observed or verified.</Notice></div>
    </>
  );
}
