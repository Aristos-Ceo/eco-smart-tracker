import { PageHeader, Card } from '../components/ui.jsx';

const List = ({ items }) => <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
const P = ({ children }) => <p className="text-sm leading-relaxed text-muted">{children}</p>;

export default function ProjectInfo() {
  return (
    <>
      <PageHeader title="Project information" subtitle="Academic background for ECO-TRACK: Smart E-Waste Collection and Reverse Logistics Management System." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Problem statement"><P>Electronic waste is often mixed with ordinary waste, which makes collection, sorting, tracking and responsible recycling difficult.</P></Card>
        <Card title="Proposed solution"><P>A network of IoT-enabled smart e-waste bins on campus, connected to a central monitoring and reverse-logistics platform that tracks capacity, schedules collection and records deliveries to recyclers.</P></Card>
        <Card title="Market gaps"><List items={['Limited dedicated e-waste collection points.', 'Poor visibility into collection-bin capacity.', 'Inefficient collection schedules.', 'Limited disposal traceability.', 'Difficulty coordinating recycling facilities.']} /></Card>
        <Card title="Business applications"><List items={['Universities: fewer unnecessary pickups and a clear sustainability record.', 'Recycling companies: predictable, pre-sorted supply.', 'Electronics manufacturers: take-back and extended producer responsibility data.', 'Environmental organisations: evidence for awareness and campaigns.', 'Government agencies: traceable data for regulation and reporting.']} /></Card>
        <Card title="Proposed IoT hardware (future)"><List items={['ESP32 microcontroller: reads sensors and sends data over Wi-Fi.', 'Ultrasonic sensor: measures distance to the waste surface to estimate fill level.', 'IR detection sensor: detects that an item has been dropped in.', 'Wi-Fi connectivity: sends readings to the platform, for example via MQTT.', 'Separate labelled compartments: allow waste categories to be identified, since the ultrasonic sensor cannot do this.']} /></Card>
        <Card title="System limitations"><List items={['All sensor readings are simulated. No physical IoT hardware is connected.', 'Data is stored in this browser only (LocalStorage) and is not shared between devices.', 'Waste categories come from the administrator\'s selection.', 'Weights are estimates based on fixed per-item values.', 'Recycling facilities are illustrative and unverified.']} /></Card>
        <Card className="lg:col-span-2" title="Future development"><List items={['Physical sensor integration with ESP32 boards.', 'A cloud database replacing browser storage.', 'Multi-campus deployment.', 'Real-time IoT communication using MQTT.', 'Verified recycler integrations with confirmed agreements.']} /></Card>
      </div>
    </>
  );
}
