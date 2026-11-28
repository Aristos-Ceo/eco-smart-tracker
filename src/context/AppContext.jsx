import { createContext, useCallback, useContext, useMemo, useRef, useState, useEffect } from 'react';
import { buildInitialData } from '../data/initialData.js';
import { loadState, saveState } from '../services/storageService.js';
import * as sim from '../services/simulationService.js';
import { computeStats } from '../services/reportService.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [initial] = useState(() => loadState());
  const [state, setState] = useState(initial.state);
  const [notice, setNotice] = useState(initial.notice);
  const ref = useRef(state);
  const [toasts, setToasts] = useState([]);

  useEffect(() => { saveState(ref.current); }, []);

  const toast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  // Single source of truth: every action is a pure function (state, args) -> result.
  const run = useCallback((fn, args) => {
    const res = fn(ref.current, args);
    if (res.ok && res.state) {
      ref.current = res.state;
      setState(res.state);
      saveState(res.state);
    }
    if (res.message) toast(res.message, res.ok ? (res.alertCreated ? 'warn' : 'success') : 'error');
    return res;
  }, [toast]);

  const actions = useMemo(() => Object.fromEntries([
    'deposit', 'demoSequence', 'manualObservation', 'recordInspection', 'setOperationalStatus', 'addBin',
    'createRequest', 'scheduleRequest', 'cancelRequest', 'completeCollection', 'createDelivery', 'advanceDelivery',
    'updateRecord', 'deleteRecord', 'setCoords', 'clearCoords', 'setCentre', 'loadIllustrativeLayout', 'clearIllustrative',
  ].map((name) => [name, (a) => run(sim[name], a)])), [run]);

  // Restores the complete demonstration dataset. Optionally keeps user-entered map coordinates.
  const resetAll = useCallback((opts = {}) => {
    const fresh = buildInitialData();
    if (opts.keepCoords) { fresh.locationCoords = ref.current.locationCoords; fresh.campusCentre = ref.current.campusCentre; }
    ref.current = fresh;
    setState(fresh);
    saveState(fresh);
    toast('Demonstration data restored.');
  }, [toast]);

  const stats = useMemo(() => computeStats(state), [state]);
  const value = useMemo(() => ({ state, stats, actions, resetAll, toasts, notice, dismissNotice: () => setNotice(null) }), [state, stats, actions, resetAll, toasts, notice]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
