import { useMemo } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useCircuitStore } from '../stores/circuitStore';

export default function StateVectorTable() {
  const numQubits = useCircuitStore(s => s.numQubits);
  const stateVector = useSimulationStore(s => s.stateVector);
  const stateHistory = useSimulationStore(s => s.stateHistory);
  const debugStep = useSimulationStore(s => s.debugStep);

  const currentState = useMemo(() => {
    if (debugStep >= 0 && stateHistory?.[debugStep]) {
      return stateHistory[debugStep].stateVector;
    }
    return stateVector;
  }, [debugStep, stateHistory, stateVector]);

  const rows = useMemo(() => {
    if (!currentState || currentState.length === 0) return [];
    // stateVector is an array of [re, im] pairs
    const n = currentState.length;
    const numQubits = Math.log2(n);
    const result = [];
    for (let i = 0; i < n; i++) {
      const [re, im] = currentState[i];
      const prob = re * re + im * im;
      if (prob < 1e-14) continue;
      result.push({
        index: i,
        label: `|${i.toString(2).padStart(numQubits, '0')}⟩`,
        re,
        im,
        prob,
        phase: Math.atan2(im, re),
      });
    }
    return result;
  }, [currentState]);

  if (numQubits > 6) {
    return (
      <div className="prob-empty">
        <div className="prob-empty-icon">!</div>
        <div>Statevector view supports up to 6 qubits. Current circuit has {numQubits} qubits.</div>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="prob-empty">
        <div className="prob-empty-icon">ψ</div>
        <div>Run the circuit to see the state vector</div>
      </div>
    );
  }

  return (
    <div style={{ overflow: 'auto', height: '100%' }}>
      <table className="sv-table">
        <thead>
          <tr>
            <th>State</th>
            <th>Amplitude</th>
            <th>Probability</th>
            <th>Phase</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.index}>
              <td>{r.label}</td>
              <td>
                {r.re.toFixed(4)}{r.im >= 0 ? '+' : ''}{r.im.toFixed(4)}i
              </td>
              <td>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span className="sv-bar" style={{ width: `${r.prob * 80}px` }} />
                  <span>{(r.prob * 100).toFixed(2)}%</span>
                </div>
              </td>
              <td>{(r.phase * 180 / Math.PI).toFixed(1)}°</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
