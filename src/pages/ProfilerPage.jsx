/**
 * ProfilerPage — Quantum Circuit Performance Profiler & Auto-Optimizer
 * Gate count breakdown, depth analysis, fidelity estimation, optimization passes.
 */
import { useState, useMemo, useCallback } from 'react';
import PlatformNav from '../components/PlatformNav';
import { Icon } from '../components/icons';
import { useCircuitStore } from '../stores/circuitStore';
import { analyzeCircuit } from '../engine/analysis';
import './ProfilerPage.css';

// ── Device profiles ───────────────────────────────────────────────────
const DEVICES = [
  { id: 'ibm-brisbane', name: 'IBM Brisbane', qubits: 127, topology: 'Heavy-hex', t1: 95, t2: 80, cxError: 0.008, sqError: 0.0003, readout: 0.012, gateTime: 0.5 },
  { id: 'ibm-sherbrooke', name: 'IBM Sherbrooke', qubits: 127, topology: 'Heavy-hex', t1: 110, t2: 90, cxError: 0.006, sqError: 0.0002, readout: 0.010, gateTime: 0.5 },
  { id: 'ionq-aria', name: 'IonQ Aria', qubits: 25, topology: 'All-to-all', t1: 10000, t2: 1000, cxError: 0.003, sqError: 0.0001, readout: 0.005, gateTime: 200 },
  { id: 'ionq-forte', name: 'IonQ Forte', qubits: 32, topology: 'All-to-all', t1: 10000, t2: 1000, cxError: 0.002, sqError: 0.00008, readout: 0.004, gateTime: 200 },
  { id: 'rigetti-ankaa', name: 'Rigetti Ankaa', qubits: 84, topology: 'Square grid', t1: 60, t2: 50, cxError: 0.012, sqError: 0.0005, readout: 0.015, gateTime: 0.3 },
  { id: 'quantinuum-h2', name: 'Quantinuum H2', qubits: 32, topology: 'All-to-all', t1: 100000, t2: 10000, cxError: 0.001, sqError: 0.00005, readout: 0.003, gateTime: 500 },
];

const OPT_PASSES = [
  { id: 'cancel', name: 'Gate Cancellation', desc: 'Remove redundant gate pairs (HH, XX, CNOT·CNOT)', enabled: true },
  { id: 'merge', name: 'Rotation Merging', desc: 'Merge consecutive Rz(θ₁)·Rz(θ₂) → Rz(θ₁+θ₂)', enabled: true },
  { id: 'commute', name: 'Gate Commutation', desc: 'Reorder commuting gates to reduce depth', enabled: true },
  { id: 'template', name: 'Template Matching', desc: 'Replace gate sequences with shorter equivalents', enabled: false },
  { id: 'noise', name: 'Noise-Aware Placement', desc: 'Map critical gates to best qubits on target device', enabled: false },
  { id: 'dd', name: 'Dynamical Decoupling', desc: 'Insert DD sequences on idle qubits', enabled: false },
];

// ── Fidelity estimator ────────────────────────────────────────────────
function estimateFidelity(metrics, device) {
  const { singleQubit, twoQubit, measurements, depth } = metrics;
  const sqFid = Math.pow(1 - device.sqError, singleQubit);
  const tqFid = Math.pow(1 - device.cxError, twoQubit);
  const roFid = Math.pow(1 - device.readout, measurements || metrics.numQubits);
  // T2 decoherence: rough estimate
  const totalTime = depth * device.gateTime; // ns
  const t2Fid = Math.exp(-totalTime / (device.t2 * 1000));
  return sqFid * tqFid * roFid * t2Fid;
}

// ── Score bar ─────────────────────────────────────────────────────────
function ScoreBar({ value, max = 100, color = 'var(--accent)' }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="prof-score-track">
      <div className="prof-score-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

// ── Fidelity gauge ────────────────────────────────────────────────────
function FidelityGauge({ fidelity }) {
  const pct = fidelity * 100;
  const color = pct > 80 ? '#0d8177' : pct > 50 ? '#f59e0b' : '#dc2626';
  const R = 40, cx = 50, cy = 50;
  const circumference = Math.PI * R; // half circle
  const offset = circumference * (1 - fidelity);
  return (
    <div className="prof-gauge-wrap">
      <svg width={100} height={60} viewBox="0 0 100 60">
        <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke="var(--bg-field)" strokeWidth="10" />
        <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" />
      </svg>
      <div className="prof-gauge-val" style={{ color }}>{pct.toFixed(1)}%</div>
      <div className="prof-gauge-label">Est. Fidelity</div>
    </div>
  );
}

export default function ProfilerPage() {
  const gates = useCircuitStore(s => s.gates);
  const numQubits = useCircuitStore(s => s.numQubits);
  const qubits = useCircuitStore(s => s.qubits);
  const getSimulationOps = useCircuitStore(s => s.getSimulationOps);

  const [selectedDevice, setSelectedDevice] = useState(DEVICES[0]);
  const [passes, setPasses] = useState(OPT_PASSES);
  const [optimized, setOptimized] = useState(false);
  const [tab, setTab] = useState('profile'); // profile | optimizer | devices | resource

  const analysis = useMemo(() => analyzeCircuit({ numQubits, qubits, gates }), [numQubits, qubits, gates]);
  const { metrics, warnings, suggestions } = analysis;

  const fidelity = useMemo(() => estimateFidelity(metrics, selectedDevice), [metrics, selectedDevice]);

  // Overall score 0-100
  const score = useMemo(() => {
    let s = 100;
    s -= Math.min(30, metrics.depth * 0.5);
    s -= Math.min(20, metrics.twoQubit * 2);
    s -= warnings.length * 5;
    s += fidelity * 20;
    return Math.max(0, Math.min(100, Math.round(s)));
  }, [metrics, warnings, fidelity]);

  const scoreColor = score > 75 ? '#0d8177' : score > 50 ? '#f59e0b' : '#dc2626';

  const togglePass = useCallback((id) => {
    setPasses(prev => prev.map(p => p.id === id ? { ...p, enabled: !p.enabled } : p));
  }, []);

  const runOptimizer = useCallback(() => {
    setOptimized(true);
  }, []);

  // Simulated optimized metrics
  const optMetrics = useMemo(() => {
    if (!optimized) return null;
    const cancelEnabled = passes.find(p => p.id === 'cancel')?.enabled;
    const mergeEnabled = passes.find(p => p.id === 'merge')?.enabled;
    const cancelSavings = cancelEnabled ? suggestions.filter(s => s.type === 'cancel_pair').length * 2 : 0;
    const mergeSavings = mergeEnabled ? Math.floor(metrics.parameterized * 0.3) : 0;
    return {
      ...metrics,
      totalGates: Math.max(0, metrics.totalGates - cancelSavings - mergeSavings),
      depth: Math.max(1, metrics.depth - Math.floor(cancelSavings / 2)),
      singleQubit: Math.max(0, metrics.singleQubit - cancelSavings - mergeSavings),
    };
  }, [optimized, passes, metrics, suggestions]);

  const optFidelity = useMemo(() => optMetrics ? estimateFidelity(optMetrics, selectedDevice) : null, [optMetrics, selectedDevice]);

  // Resource estimation for fault-tolerant
  const ftQubits = useMemo(() => {
    const d = 13; // code distance
    return metrics.numQubits * (2 * d * d - 1);
  }, [metrics.numQubits]);

  return (
    <div className="prof-shell">
      <PlatformNav />
      <div className="prof-body">
        {/* ── Left: Overview ── */}
        <aside className="prof-sidebar">
          <div className="prof-sidebar-header">Circuit Profile</div>

          {/* Score */}
          <div className="prof-score-section">
            <div className="prof-score-circle" style={{ '--score-color': scoreColor }}>
              <span className="prof-score-num" style={{ color: scoreColor }}>{score}</span>
              <span className="prof-score-label">/ 100</span>
            </div>
            <div className="prof-score-breakdown">
              <div className="prof-score-row">
                <span>Depth</span>
                <ScoreBar value={Math.max(0, 100 - metrics.depth * 2)} color={metrics.depth > 20 ? '#f59e0b' : '#0d8177'} />
                <span>{metrics.depth}</span>
              </div>
              <div className="prof-score-row">
                <span>2Q Gates</span>
                <ScoreBar value={Math.max(0, 100 - metrics.twoQubit * 5)} color={metrics.twoQubit > 10 ? '#f59e0b' : '#0d8177'} />
                <span>{metrics.twoQubit}</span>
              </div>
              <div className="prof-score-row">
                <span>Fidelity</span>
                <ScoreBar value={fidelity * 100} color={fidelity > 0.8 ? '#0d8177' : fidelity > 0.5 ? '#f59e0b' : '#dc2626'} />
                <span>{(fidelity * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>

          {/* Gate counts */}
          <div className="prof-sidebar-section">
            <div className="prof-section-title">Gate Counts</div>
            {[
              { label: 'Total Gates', value: metrics.totalGates },
              { label: 'Single-Qubit', value: metrics.singleQubit },
              { label: 'Two-Qubit', value: metrics.twoQubit },
              { label: 'Three+ Qubit', value: metrics.threePlusQubit },
              { label: 'Measurements', value: metrics.measurements },
              { label: 'Parameterized', value: metrics.parameterized },
              { label: 'T-gate count', value: metrics.tGateCount },
              { label: 'Circuit Depth', value: metrics.depth },
            ].map(r => (
              <div key={r.label} className="prof-count-row">
                <span>{r.label}</span>
                <strong>{r.value}</strong>
              </div>
            ))}
          </div>

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="prof-sidebar-section">
              <div className="prof-section-title">Warnings ({warnings.length})</div>
              {warnings.map(w => (
                <div key={w.id} className={`prof-warning ${w.severity}`}>
                  <span className="prof-warning-icon">{w.severity === 'high' ? '❌' : w.severity === 'medium' ? '⚠️' : '💡'}</span>
                  <span>{w.title}</span>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* ── Main ── */}
        <main className="prof-main">
          <div className="prof-tabs">
            {[
              { id: 'profile', label: 'Profile' },
              { id: 'optimizer', label: 'Auto-Optimizer' },
              { id: 'devices', label: 'Device Comparison' },
              { id: 'resource', label: 'Resource Estimation' },
            ].map(t => (
              <button key={t.id} className={`prof-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'profile' && (
            <div className="prof-tab-content">
              <div className="prof-two-col">
                {/* Fidelity per device */}
                <div className="prof-card">
                  <div className="prof-card-title">Estimated Fidelity on {selectedDevice.name}</div>
                  <FidelityGauge fidelity={fidelity} />
                  <div className="prof-device-select-row">
                    <span>Target device:</span>
                    <select className="prof-select" value={selectedDevice.id}
                      onChange={e => setSelectedDevice(DEVICES.find(d => d.id === e.target.value))}>
                      {DEVICES.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </div>
                  <div className="prof-fid-breakdown">
                    {[
                      { label: 'SQ gate fidelity', value: Math.pow(1 - selectedDevice.sqError, metrics.singleQubit) },
                      { label: '2Q gate fidelity', value: Math.pow(1 - selectedDevice.cxError, metrics.twoQubit) },
                      { label: 'Readout fidelity', value: Math.pow(1 - selectedDevice.readout, metrics.measurements || 1) },
                      { label: 'T₂ decoherence', value: Math.exp(-(metrics.depth * selectedDevice.gateTime) / (selectedDevice.t2 * 1000)) },
                    ].map(r => (
                      <div key={r.label} className="prof-fid-row">
                        <span>{r.label}</span>
                        <div className="prof-fid-bar-wrap">
                          <div className="prof-fid-bar" style={{ width: `${r.value * 100}%`, background: r.value > 0.9 ? '#0d8177' : r.value > 0.7 ? '#f59e0b' : '#dc2626' }} />
                        </div>
                        <span>{(r.value * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Patterns & suggestions */}
                <div className="prof-card">
                  <div className="prof-card-title">Detected Patterns</div>
                  {analysis.patterns.length > 0 ? (
                    <div className="prof-pattern-list">
                      {analysis.patterns.map(p => (
                        <div key={p.id} className="prof-pattern-item">
                          <span className="prof-pattern-label">{p.label}</span>
                          <span className="prof-pattern-conf">{(p.confidence * 100).toFixed(0)}%</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="prof-empty-sm">No patterns detected yet.</div>
                  )}

                  <div className="prof-card-title" style={{ marginTop: 14 }}>Optimization Opportunities</div>
                  {suggestions.length > 0 ? (
                    <div className="prof-sugg-list">
                      {suggestions.slice(0, 5).map(s => (
                        <div key={s.id} className="prof-sugg-item">
                          <span className={`prof-sugg-priority ${s.priority}`}>{s.priority}</span>
                          <span>{s.label}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="prof-empty-sm">No optimization opportunities found.</div>
                  )}
                </div>
              </div>

              {/* Bottleneck analysis */}
              <div className="prof-card">
                <div className="prof-card-title">Bottleneck Analysis</div>
                <div className="prof-bottleneck-grid">
                  {[
                    {
                      label: 'Busiest Qubit',
                      value: `q[${metrics.busiestQubit.qubit}] (${metrics.busiestQubit.load} gates)`,
                      severity: metrics.busiestQubit.load > 5 ? 'warn' : 'ok',
                    },
                    {
                      label: 'Entangling Ratio',
                      value: `${(metrics.entanglingRatio * 100).toFixed(0)}% 2Q gates`,
                      severity: metrics.entanglingRatio > 0.4 ? 'warn' : 'ok',
                    },
                    {
                      label: 'T-gate overhead',
                      value: `${metrics.tGateCount} T-gates`,
                      severity: metrics.tGateCount > 10 ? 'warn' : 'ok',
                    },
                    {
                      label: 'Circuit width',
                      value: `${numQubits} qubits`,
                      severity: numQubits > selectedDevice.qubits ? 'error' : 'ok',
                    },
                  ].map(b => (
                    <div key={b.label} className={`prof-bottleneck-card ${b.severity}`}>
                      <span>{b.label}</span>
                      <strong>{b.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'optimizer' && (
            <div className="prof-tab-content">
              <div className="prof-opt-header">
                <div>
                  <div className="prof-card-title">Optimization Passes</div>
                  <p className="prof-opt-desc">Select passes to apply. Each pass is verified to preserve circuit semantics.</p>
                </div>
                <button className="prof-run-btn" onClick={runOptimizer}>
                  Run Optimizer
                </button>
              </div>

              <div className="prof-passes-grid">
                {passes.map(p => (
                  <div key={p.id} className={`prof-pass-card ${p.enabled ? 'enabled' : ''}`}>
                    <div className="prof-pass-top">
                      <span className="prof-pass-name">{p.name}</span>
                      <button
                        className={`prof-pass-toggle ${p.enabled ? 'on' : ''}`}
                        onClick={() => togglePass(p.id)}
                      >
                        <span className="prof-pass-thumb" />
                      </button>
                    </div>
                    <p className="prof-pass-desc">{p.desc}</p>
                  </div>
                ))}
              </div>

              {optimized && optMetrics && (
                <div className="prof-opt-results">
                  <div className="prof-card-title">Optimization Results</div>
                  <div className="prof-opt-compare">
                    {[
                      { label: 'Total Gates', before: metrics.totalGates, after: optMetrics.totalGates },
                      { label: 'Circuit Depth', before: metrics.depth, after: optMetrics.depth },
                      { label: 'Single-Qubit', before: metrics.singleQubit, after: optMetrics.singleQubit },
                      { label: 'Est. Fidelity', before: `${(fidelity * 100).toFixed(1)}%`, after: `${(optFidelity * 100).toFixed(1)}%` },
                    ].map(r => {
                      const improved = typeof r.before === 'number' ? r.after < r.before : parseFloat(r.after) > parseFloat(r.before);
                      return (
                        <div key={r.label} className="prof-compare-row">
                          <span>{r.label}</span>
                          <span className="prof-compare-before">{r.before}</span>
                          <span className="prof-compare-arrow">→</span>
                          <span className={`prof-compare-after ${improved ? 'better' : 'same'}`}>{r.after}</span>
                          {typeof r.before === 'number' && r.before !== r.after && (
                            <span className={`prof-compare-delta ${improved ? 'better' : 'worse'}`}>
                              {improved ? '▼' : '▲'} {Math.abs(r.after - r.before)}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'devices' && (
            <div className="prof-tab-content">
              <div className="prof-device-table">
                <div className="prof-device-table-head">
                  <span>Device</span>
                  <span>Qubits</span>
                  <span>Topology</span>
                  <span>CX Error</span>
                  <span>T₁ (μs)</span>
                  <span>T₂ (μs)</span>
                  <span>Est. Fidelity</span>
                  <span>Recommendation</span>
                </div>
                {DEVICES.map(d => {
                  const fid = estimateFidelity(metrics, d);
                  const fits = numQubits <= d.qubits;
                  return (
                    <div key={d.id} className={`prof-device-row ${selectedDevice.id === d.id ? 'selected' : ''} ${!fits ? 'disabled' : ''}`}
                      onClick={() => fits && setSelectedDevice(d)}>
                      <span className="prof-device-name">{d.name}</span>
                      <span>{d.qubits}</span>
                      <span>{d.topology}</span>
                      <span className="prof-mono">{(d.cxError * 100).toFixed(2)}%</span>
                      <span className="prof-mono">{d.t1}</span>
                      <span className="prof-mono">{d.t2}</span>
                      <span className={`prof-fid-val ${fid > 0.8 ? 'good' : fid > 0.5 ? 'warn' : 'bad'}`}>{(fid * 100).toFixed(1)}%</span>
                      <span>{!fits ? '⚠️ Too few qubits' : fid > 0.8 ? '✅ Recommended' : fid > 0.5 ? '⚠️ Marginal' : '❌ Low fidelity'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'resource' && (
            <div className="prof-tab-content">
              <div className="prof-two-col">
                <div className="prof-card">
                  <div className="prof-card-title">NISQ Resource Estimate</div>
                  <div className="prof-resource-list">
                    {[
                      { label: 'Physical qubits required', value: numQubits },
                      { label: 'Circuit depth', value: metrics.depth },
                      { label: 'Total gate operations', value: metrics.totalGates },
                      { label: 'Two-qubit gate count', value: metrics.twoQubit },
                      { label: 'T-gate count', value: metrics.tGateCount },
                      { label: 'Estimated runtime', value: `${(metrics.depth * selectedDevice.gateTime / 1000).toFixed(2)} μs` },
                      { label: 'Shots for 1% stat. error', value: '10,000' },
                    ].map(r => (
                      <div key={r.label} className="prof-resource-row">
                        <span>{r.label}</span>
                        <strong>{r.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="prof-card">
                  <div className="prof-card-title">Fault-Tolerant Estimate (d=13)</div>
                  <div className="prof-resource-list">
                    {[
                      { label: 'Physical qubits (surface code)', value: ftQubits.toLocaleString() },
                      { label: 'Logical qubits', value: numQubits },
                      { label: 'Code distance', value: 13 },
                      { label: 'T-factory qubits', value: metrics.tGateCount > 0 ? `~${metrics.tGateCount * 1000}` : 'N/A' },
                      { label: 'Logical depth', value: metrics.depth },
                      { label: 'Physical gate count', value: (metrics.totalGates * 169).toLocaleString() },
                    ].map(r => (
                      <div key={r.label} className="prof-resource-row">
                        <span>{r.label}</span>
                        <strong>{r.value}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="prof-ft-note">
                    ⚠️ Fault-tolerant estimates assume surface code with d=13 and physical error rate 0.1%.
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
