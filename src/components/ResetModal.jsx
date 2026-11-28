import { useState } from 'react';
import { RotateCcw, Download } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Modal } from './ui.jsx';
import { downloadJson } from '../services/reportService.js';

export default function ResetButton({ className = 'btn-ghost' }) {
  const { state, resetAll } = useApp();
  const [open, setOpen] = useState(false);
  const [keep, setKeep] = useState(true);
  const manual = state.events.filter((e) => e.source === 'MANUAL_OBSERVATION').length + state.inspections.filter((e) => e.source === 'MANUAL_OBSERVATION').length;
  const hasCoords = Object.keys(state.locationCoords).length > 0;
  return (
    <>
      <button className={className} onClick={() => setOpen(true)}><RotateCcw size={16} /> Reset simulation</button>
      {open && (
        <Modal title="Reset to demonstration data?" onClose={() => setOpen(false)}>
          <p className="text-sm">All bins, disposal records, inspections, alerts, collections and deliveries return to the simulated demonstration dataset.</p>
          <p className="mt-2 text-sm font-semibold text-danger">{manual ? `${manual} manually entered record(s) and any edits will be removed.` : 'Any records you added or edited will be removed.'}</p>
          <button className="btn-ghost btn-sm mt-3" onClick={() => downloadJson('ecotrack-backup.json', state)}><Download size={14} /> Download backup first (JSON)</button>
          {hasCoords && (
            <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Keep my map coordinates and campus centre</label>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn bg-danger text-white hover:opacity-90" onClick={() => { resetAll({ keepCoords: hasCoords && keep }); setOpen(false); }}>Reset</button>
          </div>
        </Modal>
      )}
    </>
  );
}
