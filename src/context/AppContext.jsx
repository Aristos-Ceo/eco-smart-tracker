import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildInitialData } from '../data/initialData.js';
import { loadState, saveState } from '../services/storageService.js';
import * as sim from '../services/simulationService.js';
import { computeStats } from '../services/reportService.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, setState] = useState(() => loadState() || buildInitialData());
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

  const actions = useMemo(() => ({
    deposit: (a) => run(sim.deposit, a),
    demoEvents: () => run(sim.demoEvents),
    createRequest: (a) => run(sim.createRequest, a),
    scheduleRequest: (a) => run(sim.scheduleRequest, a),
    completeCollection: (a) => run(sim.completeCollection, a),
    createDelivery: (a) => run(sim.createDelivery, a),
    advanceDelivery: (a) => run(sim.advanceDelivery, a),
  }), [run]);

  const resetAll = useCallback(() => {
    const fresh = buildInitialData();
    ref.current = fresh;
    setState(fresh);
    saveState(fresh);
    toast('Demonstration data restored.');
  }, [toast]);

  const stats = useMemo(() => computeStats(state), [state]);
  const value = useMemo(() => ({ state, stats, actions, resetAll, toasts }), [state, stats, actions, resetAll, toasts]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);
