# ECO-TRACK: Smart E-Waste Collection and Reverse Logistics

A zero-cost React prototype that simulates IoT smart e-waste bins on a university campus.
All sensor readings are **simulated**; data is stored in the browser (LocalStorage).

## Run locally
Requires Node.js 18+.

    npm install   (or just double-click start-eco-track.cmd on Windows)
    npm run dev

Open the URL Vite prints (usually http://localhost:5173).

## Demo walkthrough
1. Dashboard: BIN-004 is already at 91% with a pending request.
2. Collection & Alerts: Schedule pickup, then Mark collected (bin resets to 0%, history is kept).
3. Recycling & Reports: Assign the collected batch to a destination, Mark dispatched, Confirm delivery.
4. Smart Bin Monitoring: simulate a deposit into BIN-003 (77%) until it passes 90% to trigger an automatic alert.
5. Recycling & Reports: export CSV reports. Use "Reset simulation" to restore demo data.

## Structure
- `src/data/initialData.js`: categories, sample bins, history, illustrative recyclers
- `src/services/simulationService.js`: IoT simulation and workflow rules (pure functions)
- `src/services/storageService.js`, `reportService.js`: LocalStorage and CSV/statistics
- `src/context/AppContext.jsx`: single source of truth and toast notifications
- `src/pages/`: the four sections plus Project Information
