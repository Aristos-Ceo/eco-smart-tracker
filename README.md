# ECO-TRACK — Anchor University Smart E-Waste Management System

Intelligent Campus E-Waste Collection, Monitoring and Reverse Logistics.

An academic prototype for the course theme **Business Applications of IoT and Market Gaps**. It demonstrates the
proposed IoT workflow through **software simulation and manual observations. No physical sensors are connected.**

Stack: React 18, Vite 5, JavaScript, Tailwind CSS, Lucide React, Chart.js, LocalStorage. No backend, no paid services, no API keys.

## Run it

```
npm install
npm run dev
```

On Windows you can double-click `start-eco-track.cmd`. Run the logic tests with `npm test` (Node 20+, no extra packages).

## Pages

| Page | Purpose |
|---|---|
| Dashboard | Totals, charts, recent activity, alerts, and a split of simulated / manual / verified records |
| Campus Locations | Directory of the 20 proposed collection points (AUB-001 to AUB-020) with search and group filters |
| Campus Map | Leaflet + OpenStreetMap map. Markers only appear for coordinates a user enters |
| Smart Bin Monitoring | Mode A simulated IoT deposits, Mode B manual observations, bin cards, demo sequence |
| Records & Tracking | Central records: disposal, bin inspections, collections, recycling and delivery. Search, filters, details, edit, delete, CSV |
| Collection & Alerts | Automatic 90% alerts and PENDING, SCHEDULED, COLLECTED workflow |
| Reverse Logistics | Recycler assignment and AWAITING DISPATCH, IN TRANSIT, DELIVERED tracking |
| Reports | Charts, CSV exports, JSON backup, reset |
| Project Information | Use case, ESP32 architecture, sensor limits, battery safety |

## How the data works

There is one set of records in one state object (`src/context/AppContext.jsx`). Every page reads and writes it, so a
simulated deposit updates the bin, the disposal record, the alert, the dashboard and the map marker together.
Derived values (fill status, event counts, totals) are computed, never stored twice. IDs are never reused after a deletion.

Every record has a **source** (SIMULATED IOT or MANUAL OBSERVATION) and a separate **verification** flag.
A record is a VERIFIED RECORD only when a user adds an evidence reference. Simulated records can never be verified.

Each bin shows two readings: the **simulated fill** and the **last observed fill** (from a manual observation or inspection).
The current capacity is the most recent of the two, with its source shown. If a manual observation has no observed fill or
weight, it is stored as "Not observed" or "Not recorded"; nothing is invented.

## Demonstration walkthrough

1. **Dashboard**: note the academic-simulation banner and the data-source counts.
2. **Smart Bin Monitoring**: Mode A, simulate a deposit in AUB-007 (Purity Hostel). Or press *Run demo sequence*.
3. Watch AUB-007 pass 70% (approaching) and 90% (collection required, alert created).
4. Mode B: record a manual observation. Leave weight and fill blank to see "Not recorded".
5. **Collection & Alerts**: create a request, schedule it, record the collection (quantities are editable). The bin resets to 0%; history stays.
6. **Reverse Logistics**: assign the batch to an illustrative recycler, mark dispatched, confirm delivery.
7. **Records & Tracking**: see every step recorded; filter by source; export a CSV.
8. **Campus Map**: press *Load illustrative layout (demo only)* (or enter real coordinates), select a point, simulate deposits and watch the marker go green, yellow, red, then back after collection.

## Map notes

- No official or surveyed coordinates are built in. Enter real coordinates per location (or click the map to place a marker). Until then the map shows a general Lagos view and says so.
- The *illustrative layout* button places the 20 markers on a fictional grid for demos only. They are labelled ILLUSTRATIVE.
- Leaflet and map tiles load from the internet (cdnjs, with an unpkg fallback). Offline, the page shows a notice and the Campus Locations page still lists every point.
- Google Maps is not used.

## Storage, upgrades and reset

- Data is saved in the browser under `ecotrack.state.v2`.
- If data from the earlier version (`ecotrack.state.v1`) exists, it is copied to `ecotrack.backup.v1` and never deleted. A banner offers a JSON download. The old 5 sample bins cannot be mapped to the 20 campus bins, so they are archived rather than converted.
- Unreadable saved data is kept under `ecotrack.corrupt.<time>` before the demo data loads.
- *Reset simulation* restores the full demonstration dataset (confirmation, optional backup, optional keep-coordinates).

## Honest limits

- All seeded data is SIMULATED demonstration data, not real Anchor University operations.
- The 20 collection points are proposed, not installed.
- Recycling destinations are illustrative and unverified. No delivery receipts are generated.
- Ultrasonic sensors measure fill only; item category must be chosen manually or by separate compartments.
- Batteries: damaged, swollen or leaking batteries need specialised handling. The prototype does not detect hazards.
- No student personal information is collected.
