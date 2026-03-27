/**
 * QECPage — Quantum Error Correction Playground
 * Visual stabilizer code builder, syndrome simulation, decoder comparison.
 */
import { useState, useMemo, useCallback } from 'react';
import PlatformNav from '../components/PlatformNav';
import { Icon } from '../components/icons';
import './QECPage.css';

// ── QEC Code Library ─────────────────────────────────────────────────
const QEC_CODES = [
  {
    id: '3-qubit-bit-flip',
    name: '3-Qubit Bit-Flip',
    params: '[[3,1,1]]',
    category: 'Repetition',
    description: 'Encodes 1 logical qubit in 3 physical qubits. Corrects single bit-flip (X) errors.',
    dataQubits: 3, ancillaQubits: 2, logicalQubits: 1, distance: 1,
    stabilizers: ['ZZI', 'IZZ'],
    logicalX: 'XXX', logicalZ: 'ZII',
    corrects: ['X'],
    encodingCircuit: [
      { step: 1, desc: 'Prepare |ψ⟩ on q0' },
      { step: 2, desc: 'CNOT q0→q1' },
      { step: 3, desc: 'CNOT q0→q2' },
    ],
  },
  {
    id: '3-qubit-phase-flip',
    name: '3-Qubit Phase-Flip',
    params: '[[3,1,1]]',
    category: 'Repetition',
    description: 'Encodes 1 logical qubit in 3 physical qubits. Corrects single phase-flip (Z) errors.',
    dataQubits: 3, ancillaQubits: 2, logicalQubits: 1, distance: 1,
    stabilizers: ['XXI', 'IXX'],
    logicalX: 'XII', logicalZ: 'ZZZ',
    corrects: ['Z'],
    encodingCircuit: [
      { step: 1, desc: 'Prepare |ψ⟩ on q0' },
      { step: 2, desc: 'CNOT q0→q1, CNOT q0→q2' },
      { step: 3, desc: 'H on q0, q1, q2' },
    ],
  },
  {
    id: 'shor-9',
    name: 'Shor 9-Qubit',
    params: '[[9,1,3]]',
    category: 'Concatenated',
    description: 'First QEC code. Corrects arbitrary single-qubit errors by concatenating bit-flip and phase-flip codes.',
    dataQubits: 9, ancillaQubits: 8, logicalQubits: 1, distance: 3,
    stabilizers: ['ZZIIIIIII', 'IZZIIIIII', 'IIIZZIIII', 'IIIIZZIII', 'IIIIIIIZZ', 'IIIIIIZZI', 'XXXXXXIII', 'IIIXXXXXX'],
    logicalX: 'XXXXXXXXX', logicalZ: 'ZZZZZZZZZ',
    corrects: ['X', 'Y', 'Z'],
    encodingCircuit: [
      { step: 1, desc: 'Encode logical qubit in phase-flip code (3 blocks)' },
      { step: 2, desc: 'Encode each block in bit-flip code' },
      { step: 3, desc: 'Apply Hadamards to create phase-flip protection' },
    ],
  },
  {
    id: 'steane-7',
    name: 'Steane 7-Qubit',
    params: '[[7,1,3]]',
    category: 'CSS',
    description: 'CSS code based on the [7,4,3] Hamming code. Corrects any single-qubit error. Transversal Clifford gates.',
    dataQubits: 7, ancillaQubits: 6, logicalQubits: 1, distance: 3,
    stabilizers: ['IIIXXXX', 'IXXIIXX', 'XIXIXIX', 'IIIZZZZ', 'IZZIIZZ', 'ZIZIZIZ'],
    logicalX: 'XXXXXXX', logicalZ: 'ZZZZZZZ',
    corrects: ['X', 'Y', 'Z'],
    encodingCircuit: [
      { step: 1, desc: 'Prepare |0⟩^7' },
      { step: 2, desc: 'Apply encoding circuit from Hamming code' },
      { step: 3, desc: 'Transversal H for X stabilizers' },
    ],
  },
  {
    id: 'surface-17',
    name: 'Surface Code (d=3)',
    params: '[[17,1,3]]',
    category: 'Topological',
    description: 'Distance-3 surface code. High threshold (~1%), local operations only. Leading candidate for fault-tolerant QC.',
    dataQubits: 9, ancillaQubits: 8, logicalQubits: 1, distance: 3,
    stabilizers: ['XZXI', 'IXZX', 'ZXIX', 'XIXZ', 'ZIZI', 'IZIZ', 'ZIZI', 'IZIZ'],
    logicalX: 'XXXIIIIII', logicalZ: 'ZIIZIIZII',
    corrects: ['X', 'Y', 'Z'],
    encodingCircuit: [
      { step: 1, desc: 'Initialize data qubits on 3×3 grid' },
      { step: 2, desc: 'Measure X-type plaquette stabilizers' },
      { step: 3, desc: 'Measure Z-type vertex stabilizers' },
    ],
  },
  {
    id: 'color-7',
    name: 'Color Code (d=3)',
    params: '[[7,1,3]]',
    category: 'Topological',
    description: 'Triangular color code. Transversal Clifford + T gates. Useful for magic state distillation.',
    dataQubits: 7, ancillaQubits: 6, logicalQubits: 1, distance: 3,
    stabilizers: ['XXXXIII', 'XXIIXXI', 'ZZZZIIII', 'ZZIZZII'],
    logicalX: 'XXXXXXX', logicalZ: 'ZZZZZZZ',
    corrects: ['X', 'Y', 'Z'],
    encodingCircuit: [
      { step: 1, desc: 'Place 7 data qubits on triangular lattice' },
      { step: 2, desc: 'Measure 3-body X and Z stabilizers per face' },
      { step: 3, desc: 'Verify logical operators' },
    ],
  },
];

const DECODERS = [
  { id: 'mwpm', name: 'MWPM', full: 'Minimum Weight Perfect Matching', speed: 'Fast', accuracy: 'High', notes: 'Standard decoder for surface codes. Polynomial time.' },
  { id: 'union-find', name: 'Union-Find', full: 'Union-Find Decoder', speed: 'Very Fast', accuracy: 'Good', notes: 'Near-linear time. Slightly lower threshold than MWPM.' },
  { id: 'ml', name: 'ML Decoder', full: 'Maximum Likelihood', speed: 'Slow', accuracy: 'Optimal', notes: 'Exponential time but optimal. Used as benchmark.' },
  { id: 'bp-osd', name: 'BP+OSD', full: 'Belief Propagation + OSD', speed: 'Medium', accuracy: 'Very High', notes: 'Best for LDPC codes. Handles correlations well.' },
];

const ERROR_TYPES = ['X (bit-flip)', 'Z (phase-flip)', 'Y (both)', 'Depolarizing', 'Erasure'];

// ── Syndrome grid visualization ───────────────────────────────────────
function SyndromeGrid({ code, errors }) {
  const n = code.dataQubits;
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);

  return (
    <div className="qec-syndrome-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: n }, (_, i) => {
        const hasError = errors.includes(i);
        return (
          <div key={i} className={`qec-qubit-cell ${hasError ? 'error' : ''}`}>
            <span>q{i}</span>
            {hasError && <span className="qec-error-badge">E</span>}
          </div>
        );
      })}
    </div>
  );
}

// ── Stabilizer table ─────────────────────────────────────────────────
function StabilizerTable({ stabilizers, logicalX, logicalZ }) {
  return (
    <div className="qec-stab-table">
      <div className="qec-stab-header">
        <span>Stabilizer</span>
        <span>Type</span>
        <span>Weight</span>
      </div>
      {stabilizers.map((s, i) => {
        const type = s.includes('X') && s.includes('Z') ? 'Y-type' : s.includes('X') ? 'X-type' : 'Z-type';
        const weight = s.split('').filter(c => c !== 'I').length;
        return (
          <div key={i} className="qec-stab-row">
            <span className="qec-stab-op">{s}</span>
            <span className={`qec-stab-type ${type.replace('-type', '').toLowerCase()}`}>{type}</span>
            <span className="qec-stab-weight">{weight}</span>
          </div>
        );
      })}
      <div className="qec-stab-row logical">
        <span className="qec-stab-op">{logicalX}</span>
        <span className="qec-stab-type logical">L̄X</span>
        <span className="qec-stab-weight">{logicalX.split('').filter(c => c !== 'I').length}</span>
      </div>
      <div className="qec-stab-row logical">
        <span className="qec-stab-op">{logicalZ}</span>
        <span className="qec-stab-type logical">L̄Z</span>
        <span className="qec-stab-weight">{logicalZ.split('').filter(c => c !== 'I').length}</span>
      </div>
    </div>
  );
}

// ── Threshold plot (SVG) ─────────────────────────────────────────────
function ThresholdPlot({ threshold = 0.01 }) {
  const W = 300, H = 160, PAD = { t: 10, r: 10, b: 30, l: 40 };
  const cW = W - PAD.l - PAD.r, cH = H - PAD.t - PAD.b;

  // Simulated logical error rate curves for d=3,5,7
  const distances = [3, 5, 7];
  const colors = ['#ef4444', '#f59e0b', '#0d8177'];
  const physRates = Array.from({ length: 20 }, (_, i) => i * 0.001);

  function logicalRate(p, d) {
    // simplified: p_L ≈ (p/p_th)^((d+1)/2) for p < p_th
    const pth = threshold;
    if (p < pth) return Math.pow(p / pth, Math.floor((d + 1) / 2)) * 0.5;
    return 0.5 + (p - pth) * 10;
  }

  const paths = distances.map(d =>
    physRates.map((p, i) => {
      const x = PAD.l + (p / 0.019) * cW;
      const y = PAD.t + cH - Math.min(logicalRate(p, d), 1) * cH;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ')
  );

  const thX = PAD.l + (threshold / 0.019) * cW;

  return (
    <svg width={W} height={H} className="qec-threshold-svg">
      {/* Grid */}
      {[0, 0.25, 0.5, 0.75, 1].map(t => {
        const y = PAD.t + cH - t * cH;
        return <line key={t} x1={PAD.l} y1={y} x2={PAD.l + cW} y2={y} stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3,2" />;
      })}
      {/* Threshold line */}
      <line x1={thX} y1={PAD.t} x2={thX} y2={PAD.t + cH} stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4,3" />
      <text x={thX + 3} y={PAD.t + 10} fontSize="9" fill="#f59e0b">p_th={threshold}</text>
      {/* Curves */}
      {paths.map((path, i) => (
        <path key={i} d={path} fill="none" stroke={colors[i]} strokeWidth="1.8" strokeLinejoin="round" />
      ))}
      {/* Legend */}
      {distances.map((d, i) => (
        <g key={d}>
          <line x1={PAD.l + cW - 60} y1={PAD.t + 12 + i * 14} x2={PAD.l + cW - 46} y2={PAD.t + 12 + i * 14} stroke={colors[i]} strokeWidth="2" />
          <text x={PAD.l + cW - 42} y={PAD.t + 16 + i * 14} fontSize="9" fill="var(--text-muted)">d={d}</text>
        </g>
      ))}
      {/* Axes */}
      <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + cH} stroke="var(--border)" strokeWidth="1" />
      <line x1={PAD.l} y1={PAD.t + cH} x2={PAD.l + cW} y2={PAD.t + cH} stroke="var(--border)" strokeWidth="1" />
      <text x={PAD.l - 4} y={PAD.t + 4} textAnchor="end" fontSize="8" fill="var(--text-muted)">p_L</text>
      <text x={PAD.l + cW} y={H - 4} textAnchor="end" fontSize="8" fill="var(--text-muted)">p_phys</text>
    </svg>
  );
}

export default function QECPage() {
  const [selectedCode, setSelectedCode] = useState(QEC_CODES[0]);
  const [selectedDecoder, setSelectedDecoder] = useState(DECODERS[0]);
  const [errorRate, setErrorRate] = useState(0.005);
  const [errorType, setErrorType] = useState('Depolarizing');
  const [numErrors, setNumErrors] = useState(0);
  const [simulatedErrors, setSimulatedErrors] = useState([]);
  const [syndromes, setSyndromes] = useState([]);
  const [corrected, setCorrected] = useState(false);
  const [logicalError, setLogicalError] = useState(false);
  const [tab, setTab] = useState('code'); // code | syndrome | threshold | decoder

  const runSimulation = useCallback(() => {
    // Simulate random errors on data qubits
    const errors = [];
    for (let i = 0; i < selectedCode.dataQubits; i++) {
      if (Math.random() < errorRate) errors.push(i);
    }
    setSimulatedErrors(errors);
    setNumErrors(errors.length);

    // Compute syndromes (simplified: parity of errors touching each stabilizer)
    const syns = selectedCode.stabilizers.map((stab, si) => {
      const parity = errors.reduce((acc, qi) => {
        const op = stab[qi] || 'I';
        return acc ^ (op !== 'I' ? 1 : 0);
      }, 0);
      return parity;
    });
    setSyndromes(syns);

    // Decoder decision (simplified)
    const canCorrect = errors.length <= Math.floor((selectedCode.distance - 1) / 2);
    setCorrected(canCorrect);
    setLogicalError(!canCorrect && errors.length > 0);
  }, [selectedCode, errorRate]);

  const resetSim = useCallback(() => {
    setSimulatedErrors([]);
    setSyndromes([]);
    setCorrected(false);
    setLogicalError(false);
    setNumErrors(0);
  }, []);

  return (
    <div className="qec-shell">
      <PlatformNav />
      <div className="qec-body">
        {/* ── Left rail: code library ── */}
        <aside className="qec-rail">
          <div className="qec-rail-header">
            <span>Code Library</span>
            <span className="qec-badge">{QEC_CODES.length}</span>
          </div>
          <div className="qec-code-list">
            {QEC_CODES.map(code => (
              <button
                key={code.id}
                className={`qec-code-card ${selectedCode.id === code.id ? 'active' : ''}`}
                onClick={() => { setSelectedCode(code); resetSim(); }}
              >
                <div className="qec-code-top">
                  <span className="qec-code-name">{code.name}</span>
                  <span className="qec-code-params">{code.params}</span>
                </div>
                <span className="qec-code-cat">{code.category}</span>
                <p className="qec-code-desc">{code.description}</p>
              </button>
            ))}
          </div>
        </aside>

        {/* ── Main content ── */}
        <main className="qec-main">
          {/* Header */}
          <div className="qec-main-header">
            <div>
              <div className="qec-eyebrow">QEC Playground</div>
              <h1 className="qec-title">{selectedCode.name} <span className="qec-params-badge">{selectedCode.params}</span></h1>
              <p className="qec-subtitle">{selectedCode.description}</p>
            </div>
            <div className="qec-header-stats">
              {[
                { label: 'Data Qubits', value: selectedCode.dataQubits },
                { label: 'Ancilla', value: selectedCode.ancillaQubits },
                { label: 'Logical', value: selectedCode.logicalQubits },
                { label: 'Distance', value: selectedCode.distance },
              ].map(s => (
                <div key={s.label} className="qec-stat-card">
                  <span>{s.label}</span>
                  <strong>{s.value}</strong>
                </div>
              ))}
            </div>
          </div>

          {/* Tabs */}
          <div className="qec-tabs">
            {[
              { id: 'code', label: 'Code Details' },
              { id: 'syndrome', label: 'Syndrome Simulation' },
              { id: 'threshold', label: 'Error Threshold' },
              { id: 'decoder', label: 'Decoder Comparison' },
            ].map(t => (
              <button key={t.id} className={`qec-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {tab === 'code' && (
            <div className="qec-tab-content">
              <div className="qec-two-col">
                <div className="qec-card">
                  <div className="qec-card-title">Stabilizer Generators</div>
                  <StabilizerTable
                    stabilizers={selectedCode.stabilizers}
                    logicalX={selectedCode.logicalX}
                    logicalZ={selectedCode.logicalZ}
                  />
                </div>
                <div className="qec-card">
                  <div className="qec-card-title">Encoding Circuit</div>
                  <div className="qec-encoding-steps">
                    {selectedCode.encodingCircuit.map(s => (
                      <div key={s.step} className="qec-encoding-step">
                        <div className="qec-step-num">{s.step}</div>
                        <span>{s.desc}</span>
                      </div>
                    ))}
                  </div>
                  <div className="qec-card-title" style={{ marginTop: 16 }}>Correctable Errors</div>
                  <div className="qec-error-chips">
                    {selectedCode.corrects.map(e => (
                      <span key={e} className="qec-error-chip">{e} errors</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'syndrome' && (
            <div className="qec-tab-content">
              <div className="qec-sim-controls">
                <label className="qec-field">
                  <span>Physical Error Rate</span>
                  <div className="qec-slider-row">
                    <input type="range" min="0" max="0.05" step="0.001" value={errorRate}
                      onChange={e => setErrorRate(Number(e.target.value))} className="qec-slider" />
                    <span>{(errorRate * 100).toFixed(1)}%</span>
                  </div>
                </label>
                <label className="qec-field">
                  <span>Error Type</span>
                  <select className="qec-select" value={errorType} onChange={e => setErrorType(e.target.value)}>
                    {ERROR_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label className="qec-field">
                  <span>Decoder</span>
                  <select className="qec-select" value={selectedDecoder.id} onChange={e => setSelectedDecoder(DECODERS.find(d => d.id === e.target.value))}>
                    {DECODERS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </label>
                <button className="qec-run-btn" onClick={runSimulation}>Run Simulation</button>
                <button className="qec-reset-btn" onClick={resetSim}>Reset</button>
              </div>

              {simulatedErrors.length > 0 || numErrors === 0 && syndromes.length > 0 ? (
                <div className="qec-sim-results">
                  <div className="qec-result-cards">
                    <div className={`qec-result-card ${logicalError ? 'fail' : corrected ? 'pass' : 'neutral'}`}>
                      <span>Outcome</span>
                      <strong>{logicalError ? '❌ Logical Error' : corrected ? '✅ Corrected' : '— No errors'}</strong>
                    </div>
                    <div className="qec-result-card">
                      <span>Physical Errors</span>
                      <strong>{numErrors}</strong>
                    </div>
                    <div className="qec-result-card">
                      <span>Syndrome Weight</span>
                      <strong>{syndromes.filter(Boolean).length}</strong>
                    </div>
                    <div className="qec-result-card">
                      <span>Decoder</span>
                      <strong>{selectedDecoder.name}</strong>
                    </div>
                  </div>

                  <div className="qec-two-col">
                    <div className="qec-card">
                      <div className="qec-card-title">Error Pattern</div>
                      <SyndromeGrid code={selectedCode} errors={simulatedErrors} />
                    </div>
                    <div className="qec-card">
                      <div className="qec-card-title">Syndrome Measurements</div>
                      <div className="qec-syndrome-list">
                        {syndromes.map((s, i) => (
                          <div key={i} className={`qec-syndrome-item ${s ? 'triggered' : ''}`}>
                            <span className="qec-syndrome-stab">{selectedCode.stabilizers[i]}</span>
                            <span className={`qec-syndrome-val ${s ? 'one' : 'zero'}`}>{s ? '−1' : '+1'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="qec-empty-state">Click "Run Simulation" to inject random errors and measure syndromes.</div>
              )}
            </div>
          )}

          {tab === 'threshold' && (
            <div className="qec-tab-content">
              <div className="qec-two-col">
                <div className="qec-card">
                  <div className="qec-card-title">Logical Error Rate vs Physical Error Rate</div>
                  <p className="qec-card-desc">Below the threshold p_th, increasing code distance exponentially suppresses logical errors.</p>
                  <ThresholdPlot threshold={selectedCode.category === 'Topological' ? 0.01 : 0.005} />
                </div>
                <div className="qec-card">
                  <div className="qec-card-title">Code Performance</div>
                  <div className="qec-perf-table">
                    {[
                      { label: 'Error threshold', value: selectedCode.category === 'Topological' ? '~1%' : '~0.5%' },
                      { label: 'Overhead (d=3)', value: `${selectedCode.dataQubits + selectedCode.ancillaQubits} physical / 1 logical` },
                      { label: 'Transversal gates', value: selectedCode.category === 'CSS' || selectedCode.category === 'Topological' ? 'Clifford' : 'None' },
                      { label: 'Connectivity', value: selectedCode.category === 'Topological' ? 'Local (2D)' : 'All-to-all' },
                      { label: 'Best decoder', value: selectedCode.category === 'Topological' ? 'MWPM' : 'ML' },
                    ].map(r => (
                      <div key={r.label} className="qec-perf-row">
                        <span>{r.label}</span>
                        <strong>{r.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'decoder' && (
            <div className="qec-tab-content">
              <div className="qec-decoder-grid">
                {DECODERS.map(d => (
                  <div key={d.id} className={`qec-decoder-card ${selectedDecoder.id === d.id ? 'active' : ''}`}
                    onClick={() => setSelectedDecoder(d)}>
                    <div className="qec-decoder-name">{d.name}</div>
                    <div className="qec-decoder-full">{d.full}</div>
                    <div className="qec-decoder-meta">
                      <span className="qec-decoder-tag speed">{d.speed}</span>
                      <span className="qec-decoder-tag accuracy">{d.accuracy} accuracy</span>
                    </div>
                    <p className="qec-decoder-notes">{d.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
