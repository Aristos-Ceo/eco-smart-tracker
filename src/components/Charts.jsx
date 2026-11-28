import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler } from 'chart.js';
import { Doughnut, Line, Bar } from 'react-chartjs-2';
import { CATEGORIES, CAT_KEYS } from '../data/initialData.js';
import { EmptyState } from './ui.jsx';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler);
ChartJS.defaults.font.family = 'Inter, system-ui, sans-serif';
ChartJS.defaults.color = '#718078';

const COLORS = ['#174B35', '#26734D', '#B5E8C8', '#152A35'];
const legend = { position: 'bottom', labels: { boxWidth: 8, boxHeight: 8, usePointStyle: true, font: { size: 12 } } };
const grid = { color: '#E7ECE8' };

export function CategoryDoughnut({ totals }) {
  const total = CAT_KEYS.reduce((s, k) => s + totals[k], 0);
  if (!total) return <EmptyState title="No disposal data yet" text="Simulate a deposit to see the category breakdown." />;
  return (
    <div className="h-64">
      <Doughnut
        data={{ labels: CAT_KEYS.map((k) => CATEGORIES[k].label), datasets: [{ data: CAT_KEYS.map((k) => totals[k]), backgroundColor: COLORS, borderColor: '#fff', borderWidth: 2 }] }}
        options={{ responsive: true, maintainAspectRatio: false, cutout: '64%', plugins: { legend } }}
      />
    </div>
  );
}

export function MonthlyChart({ series }) {
  return (
    <div className="h-64">
      <Line
        data={{
          labels: series.map((m) => m.label),
          datasets: [
            { label: 'Estimated kg collected', data: series.map((m) => m.kg), borderColor: '#26734D', backgroundColor: 'rgba(181,232,200,0.35)', fill: true, tension: 0.35, pointBackgroundColor: '#174B35', yAxisID: 'y' },
            { label: 'Items deposited', data: series.map((m) => m.items), borderColor: '#152A35', borderDash: [5, 4], tension: 0.35, pointRadius: 3, pointBackgroundColor: '#152A35', yAxisID: 'y1' },
          ],
        }}
        options={{
          responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { legend },
          scales: {
            x: { grid: { display: false } },
            y: { beginAtZero: true, grid, title: { display: true, text: 'kg' } },
            y1: { beginAtZero: true, position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: 'items' } },
          },
        }}
      />
    </div>
  );
}

export function LocationBar({ rows, height = 'h-64' }) {
  return (
    <div className={height}>
      <Bar
        data={{ labels: rows.map((r) => r.label), datasets: [{ label: 'Items deposited', data: rows.map((r) => r.items), backgroundColor: '#26734D', borderRadius: 4, maxBarThickness: 22 }] }}
        options={{ responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, grid }, y: { grid: { display: false } } } }}
      />
    </div>
  );
}
