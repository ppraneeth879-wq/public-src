import { lazy, Suspense, useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useCircuitStore } from '../stores/circuitStore';

const RechartsHistogramPane = lazy(() => import('./RechartsHistogramPane'));

function HistogramLoading() {
  return <div className="prob-empty">Loading probability chart...</div>;
}

export default function ProbabilityHistogram() {
  const probabilities = useSimulationStore(s => s.probabilities);
  const counts = useSimulationStore(s => s.counts);
  const stateVector = useSimulationStore(s => s.stateVector);
  const stateHistory = useSimulationStore(s => s.stateHistory);
  const debugStep = useSimulationStore(s => s.debugStep);
  const numQubits = useCircuitStore(s => s.numQubits);

  if (numQubits > 8) {
    return (
      <div className="prob-empty">
        <div className="prob-empty-icon">!</div>
        <div>Probabilities view supports up to 8 qubits. Current circuit has {numQubits} qubits.</div>
      </div>
    );
  }

  const data = useMemo(() => {
    const n = Math.min(numQubits, 8);
    const nStates = 1 << n;
    const stateMap = {};

    const currentState = debugStep >= 0 && stateHistory?.[debugStep]
      ? stateHistory[debugStep].stateVector
      : stateVector;

    if (debugStep >= 0 && currentState?.length) {
      currentState.forEach((amplitude, index) => {
        const [re, im] = amplitude;
        const label = index.toString(2).padStart(n, '0');
        stateMap[label] = (re * re + im * im) * 100;
      });
    } else if (counts && Object.keys(counts).length > 0) {
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      Object.entries(counts).forEach(([label, count]) => {
        stateMap[label.padStart(n, '0')] = (count / total) * 100;
      });
    } else if (probabilities && probabilities.length > 0) {
      probabilities.forEach(p => {
        const label = (p.label || (p.index ?? 0).toString(2)).padStart(n, '0');
        stateMap[label] = (p.probability ?? 0) * 100;
      });
    }
    const hasAny = Object.keys(stateMap).length > 0;
    return Array.from({ length: nStates }, (_, i) => {
      const state = i.toString(2).padStart(n, '0');
      return { state, prob: stateMap[state] ?? (hasAny ? 0 : i === 0 ? 100 : 0) };
    });
  }, [counts, debugStep, numQubits, probabilities, stateHistory, stateVector]);

  return (
    <Suspense fallback={<HistogramLoading />}>
      <RechartsHistogramPane data={data} />
    </Suspense>
  );
}
