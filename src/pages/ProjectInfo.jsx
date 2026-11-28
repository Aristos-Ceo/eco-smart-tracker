import { ArrowRight, ArrowDown, Cpu, Wifi, Server, Users, Recycle, Radio, ShieldAlert, Info, Layers } from 'lucide-react';
import { PageHeader, Card, Notice, BatteryNotice } from '../components/ui.jsx';

const FLOW = [
  [Radio, 'Smart bin and sensors'], [Cpu, 'ESP32'], [Wifi, 'Wi-Fi / IoT communication'], [Server, 'ECO-TRACK monitoring platform'], [Users, 'Collection team'], [Recycle, 'Recycling facility'],
];
const HW = [
  ['ESP32 microcontroller', 'Reads the sensors and sends fill-level data over Wi-Fi.'],
  ['Ultrasonic sensor', 'Measures the distance to the waste surface to estimate how full the bin is.'],
  ['Optional IR detection sensor', 'Detects that an item has been dropped into the bin.'],
  ['Wi-Fi connectivity', 'Carries readings from each bin to the monitoring platform.'],
  ['Central monitoring platform', 'This ECO-TRACK application: capacity, alerts, records and reports.'],
  ['Separate labelled compartments', 'Batteries, chargers, cables and other accessories are kept apart.'],
];

export default function ProjectInfo() {
  return (
    <>
      <PageHeader title="Project information" subtitle="ECO-TRACK: Anchor University Smart E-Waste Management System. Business applications of IoT and market gaps." />

      <div className="mb-6"><Notice tone="warn" icon={Info} title="What this application is">
        This application demonstrates the proposed IoT workflow through software simulation and manual observations. No physical sensors are currently connected.
      </Notice></div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="The Anchor University use case">
          <p className="text-sm leading-relaxed text-ink">Small electronic waste such as batteries, chargers, cables and earphones is often thrown away with ordinary rubbish. ECO-TRACK proposes 20 smart collection points across the Anchor University campus: lecture blocks, the admin block, hostels, food outlets and other facilities. Bins report how full they are, a collection alert is raised at 90%, and collected waste is followed to a recycling destination.</p>
          <p className="mt-3 text-sm leading-relaxed text-muted">The market gap: most campuses have no e-waste collection at all, and where they do, nobody knows when a bin is full or where its contents end up. IoT monitoring and record keeping address both problems.</p>
        </Card>
        <Card title="Two tracking modes">
          <ul className="space-y-3 text-sm text-ink">
            <li><b>Mode A, Simulated IoT.</b> Shows how future smart bins would behave. Every event is labelled SIMULATED IOT READING.</li>
            <li><b>Mode B, Manual observation.</b> Lets a project demonstrator or waste officer record real observed disposal without hardware. Labelled MANUALLY RECORDED OBSERVATION. Fill levels and weights are never invented: if they were not observed, they show as not recorded.</li>
            <li><b>Verification is separate.</b> A record is only a VERIFIED RECORD when someone adds evidence. Simulated records can never be verified.</li>
          </ul>
        </Card>
      </div>

      <Card className="mb-6" title="IoT system architecture (proposed)" subtitle="How a physical smart bin would connect to ECO-TRACK">
        <ol className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
          {FLOW.map(([Icon, label], i) => (
            <li key={label} className="flex flex-1 flex-col items-center gap-2 lg:flex-row">
              <div className="flex w-full flex-1 flex-col items-center gap-2 rounded-xl border border-line bg-surface p-4 text-center"><span className={`flex h-10 w-10 items-center justify-center rounded-lg ${i === 3 ? 'bg-forest text-mint' : 'bg-mint/60 text-forest'}`}><Icon size={20} /></span><span className="text-xs font-semibold text-ink">{label}</span></div>
              {i < FLOW.length - 1 && <><ArrowRight size={16} className="hidden shrink-0 text-muted lg:block" /><ArrowDown size={16} className="shrink-0 text-muted lg:hidden" /></>}
            </li>
          ))}
        </ol>
      </Card>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Proposed physical components">
          <ul className="divide-y divide-line/70">{HW.map(([t, d]) => <li key={t} className="py-2.5 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-ink">{t}</p><p className="text-xs text-muted">{d}</p></li>)}</ul>
        </Card>
        <Card title="Limits of the sensors" subtitle="Why categories are chosen manually in this prototype">
          <p className="text-sm leading-relaxed text-ink">Ultrasonic sensors estimate fill level only. They cannot tell whether an item is a charger, a battery or a cable. The current prototype therefore needs manual category selection, or separate labelled compartments in a physical bin.</p>
          <div className="mt-4"><BatteryNotice /></div>
        </Card>
      </div>

      <Card title="Pages in this application" subtitle="All pages read and write the same records">
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[['Campus Locations', 'Directory of the 20 collection points'], ['Campus Map', 'Map of proposed locations (positions are entered by users, never invented)'], ['Smart Bin Monitoring', 'Capacity, simulated deposits, manual observations'], ['Records & Tracking', 'Disposal, inspection, collection and delivery records'], ['Collection & Alerts', 'Automatic alerts and the PENDING, SCHEDULED, COLLECTED workflow'], ['Reverse Logistics', 'Recycler assignment and delivery tracking'], ['Reports', 'Charts and CSV exports']].map(([t, d]) => (
            <div key={t} className="flex gap-2.5"><Layers size={16} className="mt-0.5 shrink-0 text-leaf" /><div><p className="font-semibold text-ink">{t}</p><p className="text-xs text-muted">{d}</p></div></div>
          ))}
        </div>
        <p className="mt-4 flex items-start gap-2 text-xs text-muted"><ShieldAlert size={14} className="mt-0.5 shrink-0" />Recycling destinations are illustrative and unverified. Collection points are proposed, not installed. No student personal information is collected.</p>
      </Card>
    </>
  );
}
