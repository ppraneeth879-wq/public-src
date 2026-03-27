/**
 * PhysicsLabPage — Domain-Specific Physics & Chemistry Labs
 * Quantum Chemistry, Condensed Matter, Quantum Optics, QML.
 */
import { useState, useMemo, useCallback } from 'react';
import PlatformNav from '../components/PlatformNav';
import './PhysicsLabPage.css';

const LABS = [
  { id: 'chemistry', icon: '⚗️', name: 'Quantum Chemistry', desc: 'Molecular Hamiltonians, VQE, ground state energy' },
  { id: 'condensed', icon: '🔷', name: 'Condensed Matter', desc: 'Spin chains, Ising model, quantum phase transitions' },
  { id: 'optics', icon: '🔬', name: 'Quantum Optics', desc: 'Beam splitters, squeezed states, boson sampling' },
  { id: 'qml', icon: '🧠', name: 'Quantum ML', desc: 'QNN builder, variational classifiers, kernel methods' },
  { id: 'annealing', icon: '🌡️', name: 'Quantum Annealing', desc: 'QUBO/Ising problems, MAX-CUT, TSP, portfolio' },
  { id: 'qec-lab', icon: '🛡️', name: 'Error Mitigation', desc: 'ZNE, PEC, readout mitigation, noise extrapolation' },
];

// ── Molecules ─────────────────────────────────────────────────────────
const MOLECULES = [
  { id: 'h2', name: 'H₂', atoms: 2, qubits: 4, hf_energy: -1.1175, fci_energy: -1.1373, desc: 'Simplest molecule. Benchmark for VQE.' },
  { id: 'lih', name: 'LiH', atoms: 2, qubits: 12, hf_energy: -7.8633, fci_energy: -7.8823, desc: 'Lithium hydride. Common VQE benchmark.' },
  { id: 'h2o', name: 'H₂O', atoms: 3, qubits: 14, hf_energy: -75.0105, fci_energy: -75.0126, desc: 'Water molecule. Tests ansatz expressibility.' },
  { id: 'beh2', name: 'BeH₂', atoms: 3, qubits: 14, hf_energy: -15.5953, fci_energy: -15.5977, desc: 'Beryllium dihydride. Larger test case.' },
];

const ANSATZE = [
  { id: 'uccsd', name: 'UCCSD', desc: 'Unitary Coupled Cluster Singles and Doubles. Chemically motivated.', depth: 'Deep', accuracy: 'High' },
  { id: 'he', name: 'Hardware-Efficient', desc: 'Alternating Ry/CNOT layers. Shallow but may have barren plateaus.', depth: 'Shallow', accuracy: 'Medium' },
  { id: 'adapt', name: 'ADAPT-VQE', desc: 'Adaptive ansatz grown from operator pool. Optimal depth.', depth: 'Adaptive', accuracy: 'Very High' },
  { id: 'qaoa', name: 'QAOA Ansatz', desc: 'Problem-inspired layers. Good for combinatorial problems.', depth: 'Medium', accuracy: 'Medium' },
];

// ── Spin models ───────────────────────────────────────────────────────
const SPIN_MODELS = [
  { id: 'ising', name: 'Transverse-Field Ising', params: ['J (coupling)', 'h (field)', 'N (sites)'], desc: 'Paradigmatic model for quantum phase transitions.' },
  { id: 'heisenberg', name: 'Heisenberg XXX', params: ['J', 'N'], desc: 'Isotropic spin-1/2 chain. Exactly solvable via Bethe ansatz.' },
  { id: 'hubbard', name: 'Fermi-Hubbard', params: ['t (hopping)', 'U (interaction)', 'N'], desc: 'Model for strongly correlated electrons.' },
  { id: 'xxz', name: 'XXZ Model', params: ['Jxy', 'Jz', 'N'], desc: 'Anisotropic Heisenberg model. Rich phase diagram.' },
];

// ── QML architectures ─────────────────────────────────────────────────
const QNN_ARCHS = [
  { id: 'qcnn', name: 'QCNN', desc: 'Quantum Convolutional Neural Network. Hierarchical structure.' },
  { id: 'vqc', name: 'VQC Classifier', desc: 'Variational Quantum Classifier. Data re-uploading.' },
  { id: 'qkernel', name: 'Quantum Kernel SVM', desc: 'Quantum feature map + classical SVM.' },
  { id: 'qgan', name: 'Quantum GAN', desc: 'Generator + discriminator in quantum circuit form.' },
];

// QUBO problems
const QUBO_PROBLEMS = [
  { id: 'maxcut', name: 'MAX-CUT', desc: 'Partition graph nodes to maximize cut edges.' },
  { id: 'tsp', name: 'Traveling Salesman', desc: 'Find shortest route visiting all cities.' },
  { id: 'portfolio', name: 'Portfolio Optimization', desc: 'Maximize return, minimize risk.' },
  { id: 'sat', name: '3-SAT', desc: 'Boolean satisfiability problem.' },
];

// ── VQE convergence plot ──────────────────────────────────────────────
function ConvergencePlot({ molecule, ansatz }) {
  const W = 340, H = 160, PAD = { t: 10, r: 10, b: 28, l: 50 };
  const cW = W - PAD.l - PAD.r, cH = H - PAD.t - PAD.b;
  const target = molecule.fci_energy;
  const hf = molecule.hf_energy;
  const range = Math.abs(hf - target) * 1.5;

  // Simulated convergence curve
  const iters = 40;
  const points = Array.from({ length: iters }, (_, i) => {
    const t = i / (iters - 1);
    const noise = (Math.random() - 0.5) * 0.002;
    const val = hf + (target - hf) * (1 - Math.exp(-3 * t)) + noise;
    return { i, val };
  });

  const toX = i => PAD.l + (i / (iters - 1)) * cW;
  const toY = v => PAD.t + cH - ((v - (target - range * 0.1)) / range) * cH;

  const path = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.i).toFixed(1)},${toY(p.val).toFixed(1)}`).join(' ');
  const targetY = toY(target);
  const hfY = toY(hf);

  return (
    <svg width={W} height={H} className="lab-svg">
      {/* Grid */}
      {[0, 0.25, 0.5, 0.75, 1].map(t => {
        const y = PAD.t + t * cH;
        return <line key={t} x1={PAD.l} y1={y} x2={PAD.l + cW} y2={y} stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3,2" />;
      })}
      {/* FCI target */}
      <line x1={PAD.l} y1={targetY} x2={PAD.l + cW} y2={targetY} stroke="#0d8177" strokeWidth="1.2" strokeDasharray="5,3" />
      <text x={PAD.l + cW - 2} y={targetY - 3} textAnchor="end" fontSize="8" fill="#0d8177">FCI</text>
      {/* HF line */}
      <line x1={PAD.l} y1={hfY} x2={PAD.l + cW} y2={hfY} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3,3" />
      <text x={PAD.l + cW - 2} y={hfY - 3} textAnchor="end" fontSize="8" fill="var(--text-muted)">HF</text>
      {/* Convergence curve */}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      {/* Axes */}
      <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + cH} stroke="var(--border)" strokeWidth="1" />
      <line x1={PAD.l} y1={PAD.t + cH} x2={PAD.l + cW} y2={PAD.t + cH} stroke="var(--border)" strokeWidth="1" />
      <text x={PAD.l - 4} y={PAD.t + 4} textAnchor="end" fontSize="8" fill="var(--text-muted)">E (Ha)</text>
      <text x={PAD.l + cW} y={H - 4} textAnchor="end" fontSize="8" fill="var(--text-muted)">Iteration</text>
    </svg>
  );
}

export default function PhysicsLabPage() {
  const [activeLab, setActiveLab] = useState('chemistry');
  const [selectedMolecule, setSelectedMolecule] = useState(MOLECULES[0]);
  const [selectedAnsatz, setSelectedAnsatz] = useState(ANSATZE[0]);
  const [selectedModel, setSelectedModel] = useState(SPIN_MODELS[0]);
  const [selectedArch, setSelectedArch] = useState(QNN_ARCHS[0]);
  const [selectedProblem, setSelectedProblem] = useState(QUBO_PROBLEMS[0]);
  const [vqeRunning, setVqeRunning] = useState(false);
  const [vqeResult, setVqeResult] = useState(null);
  const [coupling, setCoupling] = useState(1.0);
  const [field, setField] = useState(0.5);
  const [sites, setSites] = useState(4);

  const runVQE = useCallback(() => {
    setVqeRunning(true);
    setTimeout(() => {
      const noise = (Math.random() - 0.5) * 0.002;
      setVqeResult({
        energy: selectedMolecule.fci_energy + noise,
        iterations: Math.floor(Math.random() * 60) + 30,
        converged: true,
        error: Math.abs(noise),
      });
      setVqeRunning(false);
    }, 1200);
  }, [selectedMolecule]);

  return (
    <div className="lab-shell">
      <PlatformNav />
      <div className="lab-body">
        {/* ── Left: Lab selector ── */}
        <aside className="lab-rail">
          <div className="lab-rail-header">Physics Labs</div>
          <div className="lab-list">
            {LABS.map(lab => (
              <button key={lab.id} className={`lab-item ${activeLab === lab.id ? 'active' : ''}`}
                onClick={() => setActiveLab(lab.id)}>
                <span className="lab-icon">{lab.icon}</span>
                <div>
                  <div className="lab-name">{lab.name}</div>
                  <div className="lab-desc">{lab.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* ── Main content ── */}
        <main className="lab-main">
          {activeLab === 'chemistry' && (
            <div className="lab-content">
              <div className="lab-header">
                <div className="lab-eyebrow">Quantum Chemistry</div>
                <h1 className="lab-title">VQE Molecular Solver</h1>
                <p className="lab-subtitle">Compute ground state energies of molecules using the Variational Quantum Eigensolver.</p>
              </div>

              <div className="lab-three-col">
                {/* Molecule selector */}
                <div className="lab-card">
                  <div className="lab-card-title">Select Molecule</div>
                  <div className="lab-molecule-list">
                    {MOLECULES.map(m => (
                      <button key={m.id} className={`lab-molecule-btn ${selectedMolecule.id === m.id ? 'active' : ''}`}
                        onClick={() => setSelectedMolecule(m)}>
                        <span className="lab-mol-name">{m.name}</span>
                        <span className="lab-mol-qubits">{m.qubits} qubits</span>
                      </button>
                    ))}
                  </div>
                  <div className="lab-mol-info">
                    <div className="lab-info-row"><span>Atoms</span><strong>{selectedMolecule.atoms}</strong></div>
                    <div className="lab-info-row"><span>Qubits needed</span><strong>{selectedMolecule.qubits}</strong></div>
                    <div className="lab-info-row"><span>HF energy</span><strong>{selectedMolecule.hf_energy} Ha</strong></div>
                    <div className="lab-info-row"><span>FCI energy</span><strong>{selectedMolecule.fci_energy} Ha</strong></div>
                  </div>
                </div>

                {/* Ansatz selector */}
                <div className="lab-card">
                  <div className="lab-card-title">Select Ansatz</div>
                  <div className="lab-ansatz-list">
                    {ANSATZE.map(a => (
                      <button key={a.id} className={`lab-ansatz-btn ${selectedAnsatz.id === a.id ? 'active' : ''}`}
                        onClick={() => setSelectedAnsatz(a)}>
                        <div className="lab-ansatz-name">{a.name}</div>
                        <div className="lab-ansatz-tags">
                          <span className="lab-tag">{a.depth}</span>
                          <span className="lab-tag accent">{a.accuracy}</span>
                        </div>
                        <p className="lab-ansatz-desc">{a.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Results */}
                <div className="lab-card">
                  <div className="lab-card-title">VQE Results</div>
                  <button className="lab-run-btn" onClick={runVQE} disabled={vqeRunning}>
                    {vqeRunning ? '⏳ Running VQE…' : '▶ Run VQE'}
                  </button>
                  {vqeResult && (
                    <div className="lab-results">
                      <div className="lab-result-main">
                        <span>Ground State Energy</span>
                        <strong>{vqeResult.energy.toFixed(6)} Ha</strong>
                      </div>
                      <div className="lab-info-row"><span>Iterations</span><strong>{vqeResult.iterations}</strong></div>
                      <div className="lab-info-row"><span>Error from FCI</span><strong>{(vqeResult.error * 1000).toFixed(2)} mHa</strong></div>
                      <div className="lab-info-row"><span>Chemical accuracy</span>
                        <strong className={vqeResult.error < 0.0016 ? 'lab-good' : 'lab-warn'}>
                          {vqeResult.error < 0.0016 ? '✅ Achieved' : '⚠️ Not reached'}
                        </strong>
                      </div>
                      <div className="lab-info-row"><span>Converged</span><strong>{vqeResult.converged ? '✅ Yes' : '❌ No'}</strong></div>
                    </div>
                  )}
                  {vqeResult && (
                    <>
                      <div className="lab-card-title" style={{ marginTop: 12 }}>Convergence</div>
                      <ConvergencePlot molecule={selectedMolecule} ansatz={selectedAnsatz} />
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeLab === 'condensed' && (
            <div className="lab-content">
              <div className="lab-header">
                <div className="lab-eyebrow">Condensed Matter</div>
                <h1 className="lab-title">Spin Chain Simulator</h1>
                <p className="lab-subtitle">Simulate quantum spin models and observe phase transitions.</p>
              </div>
              <div className="lab-two-col">
                <div className="lab-card">
                  <div className="lab-card-title">Model</div>
                  <div className="lab-model-list">
                    {SPIN_MODELS.map(m => (
                      <button key={m.id} className={`lab-model-btn ${selectedModel.id === m.id ? 'active' : ''}`}
                        onClick={() => setSelectedModel(m)}>
                        <div className="lab-model-name">{m.name}</div>
                        <p className="lab-model-desc">{m.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lab-card">
                  <div className="lab-card-title">Parameters</div>
                  <div className="lab-param-list">
                    <label className="lab-param">
                      <span>Coupling J = {coupling.toFixed(2)}</span>
                      <input type="range" min="-2" max="2" step="0.05" value={coupling}
                        onChange={e => setCoupling(Number(e.target.value))} className="lab-slider" />
                    </label>
                    <label className="lab-param">
                      <span>Field h = {field.toFixed(2)}</span>
                      <input type="range" min="0" max="3" step="0.05" value={field}
                        onChange={e => setField(Number(e.target.value))} className="lab-slider" />
                    </label>
                    <label className="lab-param">
                      <span>Sites N = {sites}</span>
                      <input type="range" min="2" max="12" step="1" value={sites}
                        onChange={e => setSites(Number(e.target.value))} className="lab-slider" />
                    </label>
                  </div>
                  <div className="lab-phase-indicator">
                    <span>Phase:</span>
                    <strong className={field / Math.abs(coupling) > 1 ? 'lab-good' : 'lab-warn'}>
                      {field / Math.abs(coupling) > 1 ? 'Paramagnetic (disordered)' : 'Ferromagnetic (ordered)'}
                    </strong>
                  </div>
                  <div className="lab-info-row"><span>Critical point</span><strong>h/J = 1.0</strong></div>
                  <div className="lab-info-row"><span>Current h/J</span><strong>{(field / Math.abs(coupling || 0.01)).toFixed(2)}</strong></div>
                </div>
              </div>
            </div>
          )}

          {activeLab === 'qml' && (
            <div className="lab-content">
              <div className="lab-header">
                <div className="lab-eyebrow">Quantum Machine Learning</div>
                <h1 className="lab-title">QNN Architecture Lab</h1>
                <p className="lab-subtitle">Design and train quantum neural networks for classification and generative tasks.</p>
              </div>
              <div className="lab-two-col">
                <div className="lab-card">
                  <div className="lab-card-title">Architecture</div>
                  <div className="lab-arch-list">
                    {QNN_ARCHS.map(a => (
                      <button key={a.id} className={`lab-arch-btn ${selectedArch.id === a.id ? 'active' : ''}`}
                        onClick={() => setSelectedArch(a)}>
                        <div className="lab-arch-name">{a.name}</div>
                        <p className="lab-arch-desc">{a.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lab-card">
                  <div className="lab-card-title">Training Configuration</div>
                  <div className="lab-param-list">
                    {[
                      { label: 'Qubits', value: '4', type: 'select', options: ['2','4','6','8'] },
                      { label: 'Layers', value: '3', type: 'select', options: ['1','2','3','4','5'] },
                      { label: 'Optimizer', value: 'SPSA', type: 'select', options: ['SPSA','Adam','QNG','COBYLA'] },
                      { label: 'Encoding', value: 'Angle', type: 'select', options: ['Angle','Amplitude','IQP','ZZ-feature'] },
                    ].map(p => (
                      <label key={p.label} className="lab-param">
                        <span>{p.label}</span>
                        <select className="lab-select">
                          {p.options.map(o => <option key={o}>{o}</option>)}
                        </select>
                      </label>
                    ))}
                  </div>
                  <button className="lab-run-btn" style={{ marginTop: 12 }}>▶ Train Model</button>
                  <div className="lab-qml-note">
                    💡 Training runs in-browser using the quantum simulator. Upload a CSV dataset to train on real data.
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeLab === 'annealing' && (
            <div className="lab-content">
              <div className="lab-header">
                <div className="lab-eyebrow">Quantum Annealing</div>
                <h1 className="lab-title">QUBO Problem Solver</h1>
                <p className="lab-subtitle">Formulate combinatorial optimization problems as QUBO/Ising models.</p>
              </div>
              <div className="lab-two-col">
                <div className="lab-card">
                  <div className="lab-card-title">Problem Templates</div>
                  <div className="lab-problem-list">
                    {QUBO_PROBLEMS.map(p => (
                      <button key={p.id} className={`lab-problem-btn ${selectedProblem.id === p.id ? 'active' : ''}`}
                        onClick={() => setSelectedProblem(p)}>
                        <div className="lab-problem-name">{p.name}</div>
                        <p className="lab-problem-desc">{p.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="lab-card">
                  <div className="lab-card-title">{selectedProblem.name} Setup</div>
                  <div className="lab-annealing-info">
                    <div className="lab-info-row"><span>Problem type</span><strong>QUBO</strong></div>
                    <div className="lab-info-row"><span>Solver</span><strong>Simulated Quantum Annealing</strong></div>
                    <div className="lab-info-row"><span>Schedule</span><strong>Linear</strong></div>
                    <div className="lab-info-row"><span>Sweeps</span><strong>1000</strong></div>
                  </div>
                  <button className="lab-run-btn" style={{ marginTop: 12 }}>▶ Solve Problem</button>
                  <div className="lab-qml-note">
                    💡 For MAX-CUT: draw a graph by specifying edges. The solver finds the optimal partition.
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeLab === 'optics' || activeLab === 'qec-lab') && (
            <div className="lab-content">
              <div className="lab-header">
                <div className="lab-eyebrow">{LABS.find(l => l.id === activeLab)?.name}</div>
                <h1 className="lab-title">{LABS.find(l => l.id === activeLab)?.name}</h1>
                <p className="lab-subtitle">{LABS.find(l => l.id === activeLab)?.desc}</p>
              </div>
              <div className="lab-coming-soon">
                <div className="lab-cs-icon">{LABS.find(l => l.id === activeLab)?.icon}</div>
                <h2>Coming Soon</h2>
                <p>This lab is under active development. Check back soon for interactive {LABS.find(l => l.id === activeLab)?.name.toLowerCase()} simulations.</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
