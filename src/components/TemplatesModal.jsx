import { useEffect, useMemo, useState } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import {
  circuitToBraket,
  circuitToCirq,
  circuitToPennyLane,
  circuitToQASM,
  circuitToQSharp,
  circuitToQiskit,
  cirqToCircuit,
  braketToCircuit,
  qiskitToCircuit,
  qasmToCircuit,
} from '../engine/qasm';
import {
  deleteSessionById,
  readSessions,
  saveSessionSnapshot,
} from '../engine/sessions';

const EXPORT_OPTIONS = [
  { value: 'qasm', label: 'OpenQASM 2.0', extension: 'qasm' },
  { value: 'qiskit', label: 'Qiskit (Python)', extension: 'py' },
  { value: 'cirq', label: 'Cirq (Python)', extension: 'py' },
  { value: 'pennylane', label: 'PennyLane', extension: 'py' },
  { value: 'braket', label: 'AWS Braket (Python)', extension: 'py' },
  { value: 'qsharp', label: 'Q#', extension: 'qs' },
  { value: 'json', label: 'Circuit JSON', extension: 'json' },
];

function downloadModalFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function buildExportCode(format, numQubits, numClassical, gates, title) {
  switch (format) {
    case 'qiskit':
      return circuitToQiskit(numQubits, numClassical, gates);
    case 'cirq':
      return circuitToCirq(numQubits, gates);
    case 'pennylane':
      return circuitToPennyLane(numQubits, gates);
    case 'braket':
      return circuitToBraket(numQubits, gates);
    case 'qsharp':
      return circuitToQSharp(numQubits, gates);
    case 'json':
      return JSON.stringify({ title, numQubits, numClassical, gates }, null, 2);
    case 'qasm':
    default:
      return circuitToQASM(numQubits, numClassical, gates);
  }
}

function ModalShell({ title, children, onClose, width = 700 }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: `${width}px` }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

const TEMPLATES = [
  {
    name: 'Bell State',
    description: 'Create a maximally entangled Bell pair |Φ+⟩ = (|00⟩ + |11⟩)/√2',
    qubits: 2,
    category: 'Fundamentals',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
    ],
  },
  {
    name: 'GHZ State (3 qubits)',
    description: 'Greenberger–Horne–Zeilinger state: (|000⟩ + |111⟩)/√2',
    qubits: 3,
    category: 'Fundamentals',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
      { gateId: 'CX', row: 0, col: 2, qubits: [0, 2] },
    ],
  },
  {
    name: 'Quantum Teleportation',
    description: 'Teleport a qubit state using entanglement and classical communication',
    qubits: 3,
    category: 'Protocols',
    gates: [
      { gateId: 'Rx', row: 0, col: 0, params: { theta: 1.2 } },
      { gateId: 'H', row: 1, col: 1 },
      { gateId: 'CX', row: 1, col: 2, qubits: [1, 2] },
      { gateId: 'CX', row: 0, col: 3, qubits: [0, 1] },
      { gateId: 'H', row: 0, col: 4 },
      { gateId: 'M', row: 0, col: 5 },
      { gateId: 'M', row: 1, col: 5 },
    ],
  },
  {
    name: 'Quantum Fourier Transform (3Q)',
    description: 'QFT circuit for 3 qubits — core subroutine of Shor\'s algorithm',
    qubits: 3,
    category: 'Algorithms',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'P', row: 1, col: 1, params: { lambda: Math.PI / 2 } },
      { gateId: 'P', row: 2, col: 2, params: { lambda: Math.PI / 4 } },
      { gateId: 'H', row: 1, col: 3 },
      { gateId: 'P', row: 2, col: 4, params: { lambda: Math.PI / 2 } },
      { gateId: 'H', row: 2, col: 5 },
      { gateId: 'Swap', row: 0, col: 6, qubits: [0, 2] },
    ],
  },
  {
    name: 'Grover (2 qubits)',
    description: 'Grover\'s search algorithm marking the |11⟩ state',
    qubits: 2,
    category: 'Algorithms',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'H', row: 1, col: 0 },
      { gateId: 'CZ', row: 0, col: 1, qubits: [0, 1] },
      { gateId: 'H', row: 0, col: 2 },
      { gateId: 'H', row: 1, col: 2 },
      { gateId: 'Z', row: 0, col: 3 },
      { gateId: 'Z', row: 1, col: 3 },
      { gateId: 'CZ', row: 0, col: 4, qubits: [0, 1] },
      { gateId: 'H', row: 0, col: 5 },
      { gateId: 'H', row: 1, col: 5 },
    ],
  },
  {
    name: 'Superposition (4 qubits)',
    description: 'Put all qubits in equal superposition with Hadamard gates',
    qubits: 4,
    category: 'Fundamentals',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'H', row: 1, col: 0 },
      { gateId: 'H', row: 2, col: 0 },
      { gateId: 'H', row: 3, col: 0 },
    ],
  },
  {
    name: 'Deutsch-Jozsa',
    description: 'Determine if a function is constant or balanced with one query',
    qubits: 3,
    category: 'Algorithms',
    gates: [
      { gateId: 'X', row: 2, col: 0 },
      { gateId: 'H', row: 0, col: 1 },
      { gateId: 'H', row: 1, col: 1 },
      { gateId: 'H', row: 2, col: 1 },
      { gateId: 'CX', row: 0, col: 2, qubits: [0, 2] },
      { gateId: 'CX', row: 1, col: 3, qubits: [1, 2] },
      { gateId: 'H', row: 0, col: 4 },
      { gateId: 'H', row: 1, col: 4 },
      { gateId: 'M', row: 0, col: 5 },
      { gateId: 'M', row: 1, col: 5 },
    ],
  },
  {
    name: 'SWAP Test',
    description: 'Determine if two quantum states are identical',
    qubits: 3,
    category: 'Protocols',
    gates: [
      { gateId: 'H', row: 0, col: 0 },
      { gateId: 'Swap', row: 1, col: 1, qubits: [1, 2] },
      { gateId: 'H', row: 0, col: 2 },
      { gateId: 'M', row: 0, col: 3 },
    ],
  },
];

export default function TemplatesModal() {
  const activeModal = useUIStore(s => s.activeModal);
  const modalData = useUIStore(s => s.modalData);
  const closeModal = useUIStore(s => s.closeModal);
  const setWorkspaceTitle = useUIStore(s => s.setWorkspaceTitle);
  const setActiveSessionId = useUIStore(s => s.setActiveSessionId);
  const showGatePanel = useUIStore(s => s.showGatePanel);
  const showBottomPanels = useUIStore(s => s.showBottomPanels);
  const gatePanelWidth = useUIStore(s => s.gatePanelWidth);
  const bottomPanelHeight = useUIStore(s => s.bottomPanelHeight);
  const bottomSplitRatio = useUIStore(s => s.bottomSplitRatio);
  const activeViz = useUIStore(s => s.activeViz);
  const alignmentMode = useUIStore(s => s.alignmentMode);
  const showPhaseDisks = useUIStore(s => s.showPhaseDisks);
  const codeLanguage = useUIStore(s => s.codeLanguage);
  const sessionAutosaveEnabled = useUIStore(s => s.sessionAutosaveEnabled);
  const loadCircuit = useCircuitStore(s => s.loadCircuit);
  const numQubits = useCircuitStore(s => s.numQubits);
  const numClassical = useCircuitStore(s => s.numClassical);
  const qubits = useCircuitStore(s => s.qubits);
  const gates = useCircuitStore(s => s.gates);
  const favoriteGateIds = useCircuitStore(s => s.favoriteGateIds);
  const recentGateIds = useCircuitStore(s => s.recentGateIds);
  const customOperations = useCircuitStore(s => s.customOperations);
  const circuitNotes = useCircuitStore(s => s.circuitNotes);
  const bookmarks = useCircuitStore(s => s.bookmarks);
  const title = useUIStore(s => s.workspaceTitle);
  const shots = useSimulationStore(s => s.shots);
  const backend = useSimulationStore(s => s.backend);
  const noiseEnabled = useSimulationStore(s => s.noiseEnabled);
  const noiseModel = useSimulationStore(s => s.noiseModel);
  const noiseStrength = useSimulationStore(s => s.noiseStrength);
  const playSpeed = useSimulationStore(s => s.playSpeed);
  const setShots = useSimulationStore(s => s.setShots);
  const setBackend = useSimulationStore(s => s.setBackend);
  const setNoiseModel = useSimulationStore(s => s.setNoiseModel);
  const setNoiseStrength = useSimulationStore(s => s.setNoiseStrength);
  const setPlaySpeed = useSimulationStore(s => s.setPlaySpeed);
  const resetSimulation = useSimulationStore(s => s.reset);

  const [importFormat, setImportFormat] = useState('qasm');
  const [importValue, setImportValue] = useState('');
  const [modalError, setModalError] = useState('');
  const [exportFormat, setExportFormat] = useState('qasm');
  const [sessionName, setSessionName] = useState('');
  const [sessionList, setSessionList] = useState([]);

  useEffect(() => {
    if (activeModal === 'import') {
      setImportFormat(modalData?.format || 'qasm');
      setImportValue('');
      setModalError('');
    }

    if (activeModal === 'saveSession') {
      setSessionName(title);
      setModalError('');
    }

    if (activeModal === 'sessions') {
      setSessionList(readSessions());
      setModalError('');
    }

    if (activeModal === 'export') {
      setExportFormat(modalData?.format || 'qasm');
    }
  }, [activeModal, modalData, title]);

  const exportCode = useMemo(() => (
    buildExportCode(exportFormat, numQubits, numClassical, gates, title)
  ), [exportFormat, gates, numClassical, numQubits, title]);

  if (!['templates', 'import', 'export', 'saveSession', 'sessions'].includes(activeModal)) return null;

  const handleSelect = (template) => {
    const circuitData = {
      numQubits: template.qubits,
      numClassical: template.qubits,
      gates: template.gates.map((g) => ({
        gateId: g.gateId,
        col: g.col,
        qubits: g.qubits || [g.row],
        params: g.params || {},
      })),
    };
    loadCircuit(circuitData);
    closeModal();
  };

  const handleImport = () => {
    try {
      let parsed;
      if (importFormat === 'json') parsed = JSON.parse(importValue);
      if (importFormat === 'qiskit') parsed = qiskitToCircuit(importValue);
      if (importFormat === 'cirq') parsed = cirqToCircuit(importValue);
      if (importFormat === 'braket') parsed = braketToCircuit(importValue);
      if (importFormat === 'qasm') parsed = qasmToCircuit(importValue);

      if (!parsed || !Array.isArray(parsed.gates)) {
        throw new Error('The provided circuit data could not be parsed.');
      }

      loadCircuit(parsed);
      closeModal();
    } catch (error) {
      setModalError(error.message || 'Unable to import the circuit.');
    }
  };

  const buildSessionSnapshot = () => ({
    title,
    circuit: {
      numQubits,
      numClassical,
      qubits,
      gates,
      favoriteGateIds,
      recentGateIds,
      customOperations,
      circuitNotes,
      bookmarks,
    },
    ui: {
      showGatePanel,
      showBottomPanels,
      gatePanelWidth,
      bottomPanelHeight,
      bottomSplitRatio,
      activeViz,
      alignmentMode,
      showPhaseDisks,
      codeLanguage,
      sessionAutosaveEnabled,
    },
    simulation: {
      shots,
      backend,
      noiseEnabled,
      noiseModel,
      noiseStrength,
      playSpeed,
    },
  });

  const handleSaveSession = () => {
    const next = saveSessionSnapshot(buildSessionSnapshot(), { name: sessionName || title });
    if (next?.id) {
      setActiveSessionId(next.id);
      setSessionList(readSessions());
      closeModal();
      return;
    }
    setModalError('Unable to save this session.');
  };

  const handleOpenSession = (session) => {
    if (!session?.circuit) return;
    loadCircuit(session.circuit);
    setWorkspaceTitle(session.title || session.name || 'Untitled circuit');

    if (session.simulation) {
      if (typeof session.simulation.shots === 'number') setShots(session.simulation.shots);
      if (typeof session.simulation.backend === 'string') setBackend(session.simulation.backend);
      if (typeof session.simulation.noiseEnabled === 'boolean') {
        useSimulationStore.setState({ noiseEnabled: session.simulation.noiseEnabled });
      }
      if (typeof session.simulation.noiseModel === 'string') setNoiseModel(session.simulation.noiseModel);
      if (typeof session.simulation.noiseStrength === 'number') setNoiseStrength(session.simulation.noiseStrength);
      if (typeof session.simulation.playSpeed === 'number') setPlaySpeed(session.simulation.playSpeed);
    }

    if (session.ui) {
      useUIStore.setState({
        showGatePanel: typeof session.ui.showGatePanel === 'boolean' ? session.ui.showGatePanel : true,
        showBottomPanels: typeof session.ui.showBottomPanels === 'boolean' ? session.ui.showBottomPanels : true,
        gatePanelWidth: typeof session.ui.gatePanelWidth === 'number' ? session.ui.gatePanelWidth : 258,
        bottomPanelHeight: typeof session.ui.bottomPanelHeight === 'number' ? session.ui.bottomPanelHeight : 320,
        bottomSplitRatio: typeof session.ui.bottomSplitRatio === 'number' ? session.ui.bottomSplitRatio : 0.5,
        activeViz: typeof session.ui.activeViz === 'string' ? session.ui.activeViz : 'qsphere',
        alignmentMode: ['freeform', 'left', 'layers'].includes(session.ui.alignmentMode) ? session.ui.alignmentMode : 'left',
        leftAlignment: ['freeform', 'left', 'layers'].includes(session.ui.alignmentMode)
          ? session.ui.alignmentMode !== 'freeform'
          : true,
        showPhaseDisks: typeof session.ui.showPhaseDisks === 'boolean' ? session.ui.showPhaseDisks : true,
        codeLanguage: typeof session.ui.codeLanguage === 'string' ? session.ui.codeLanguage : 'qasm',
        sessionAutosaveEnabled: typeof session.ui.sessionAutosaveEnabled === 'boolean'
          ? session.ui.sessionAutosaveEnabled
          : true,
      });
    }

    setActiveSessionId(session.id);
    resetSimulation();
    closeModal();
  };

  const handleDeleteSession = (sessionId) => {
    const next = deleteSessionById(sessionId);
    setSessionList(next);
  };

  const categories = [...new Set(TEMPLATES.map(t => t.category))];

  if (activeModal === 'import') {
    return (
      <ModalShell title="Import Circuit" onClose={closeModal} width={760}>
        <div className="modal-form-row">
          <label className="modal-field-label">Format</label>
          <select className="modal-select" value={importFormat} onChange={(event) => setImportFormat(event.target.value)}>
            <option value="qasm">OpenQASM 2.0</option>
            <option value="json">Circuit JSON</option>
            <option value="qiskit">Qiskit (paste Python snippet)</option>
            <option value="cirq">Cirq (paste Python snippet)</option>
            <option value="braket">AWS Braket (paste Python snippet)</option>
          </select>
        </div>
        <textarea
          className="modal-code-box"
          value={importValue}
          onChange={(event) => {
            setImportValue(event.target.value);
            setModalError('');
          }}
          placeholder={importFormat === 'json'
            ? '{\n  "numQubits": 3,\n  "gates": []\n}'
            : importFormat === 'qiskit'
              ? 'from qiskit import QuantumCircuit\n\nqc = QuantumCircuit(2, 2)\nqc.h(0)\nqc.cx(0, 1)\nqc.measure(0, 0)\nqc.measure(1, 1)'
              : importFormat === 'cirq'
                ? 'import cirq\n\nqubits = cirq.LineQubit.range(2)\ncircuit = cirq.Circuit()\ncircuit.append([cirq.H(qubits[0]), cirq.CNOT(qubits[0], qubits[1])])\ncircuit.append([cirq.measure(qubits[0]), cirq.measure(qubits[1])])'
                : importFormat === 'braket'
                  ? 'from braket.circuits import Circuit\n\ncircuit = Circuit()\ncircuit.h(0)\ncircuit.cnot(0, 1)\ncircuit.rx(0, 1.5708)\ncircuit.rz(1, 0.7854)'
                  : 'OPENQASM 2.0;\ninclude "qelib1.inc";\n\nqreg q[2];\ncreg c[2];\nh q[0];\ncx q[0], q[1];'}
          spellCheck={false}
        />
        {modalError && <div className="modal-error-banner">{modalError}</div>}
        <div className="modal-actions-row">
          <button className="modal-secondary-btn" onClick={closeModal}>Cancel</button>
          <button className="modal-primary-btn" onClick={handleImport} disabled={!importValue.trim()}>
            Import circuit
          </button>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'saveSession') {
    return (
      <ModalShell title="Save Session" onClose={closeModal} width={560}>
        <div className="modal-form-row">
          <label className="modal-field-label">Name</label>
          <input
            className="modal-select"
            value={sessionName}
            onChange={(event) => setSessionName(event.target.value)}
            placeholder="Session name"
          />
        </div>
        {modalError && <div className="modal-error-banner">{modalError}</div>}
        <div className="modal-actions-row">
          <button className="modal-secondary-btn" onClick={closeModal}>Cancel</button>
          <button className="modal-primary-btn" onClick={handleSaveSession}>Save</button>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'sessions') {
    return (
      <ModalShell title="Open Saved Work" onClose={closeModal} width={760}>
        {sessionList.length === 0 && <div className="prob-empty" style={{ minHeight: '160px' }}>No saved sessions found.</div>}
        {sessionList.length > 0 && (
          <div className="templates-grid" style={{ gridTemplateColumns: '1fr' }}>
            {sessionList.map((session) => (
              <div key={session.id} className="template-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <h3>{session.name}</h3>
                  <p style={{ marginTop: '4px' }}>{session.title || 'Untitled circuit'}</p>
                  <div className="template-meta" style={{ marginTop: '8px' }}>
                    <span>Updated {new Date(session.updatedAt).toLocaleString()}</span>
                    <span>{session.circuit?.numQubits ?? 0} qubits</span>
                  </div>
                </div>
                <div className="modal-actions-row" style={{ marginTop: 0 }}>
                  <button className="modal-secondary-btn" onClick={() => handleDeleteSession(session.id)}>Delete</button>
                  <button className="modal-primary-btn" onClick={() => handleOpenSession(session)}>Open</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'export') {
    const selectedOption = EXPORT_OPTIONS.find((option) => option.value === exportFormat) || EXPORT_OPTIONS[0];
    const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled-circuit';

    return (
      <ModalShell title="Export Circuit" onClose={closeModal} width={760}>
        <div className="modal-form-row">
          <label className="modal-field-label">Format</label>
          <select className="modal-select" value={exportFormat} onChange={(event) => setExportFormat(event.target.value)}>
            {EXPORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <textarea className="modal-code-box" value={exportCode} readOnly spellCheck={false} />
        <div className="modal-actions-row">
          <button className="modal-secondary-btn" onClick={() => navigator.clipboard.writeText(exportCode)}>
            Copy
          </button>
          <button
            className="modal-primary-btn"
            onClick={() => downloadModalFile(`${safeName}.${selectedOption.extension}`, exportCode)}
          >
            Download
          </button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell title="Circuit Templates" onClose={closeModal}>
      {categories.map(cat => (
        <div key={cat} style={{ marginBottom: '20px' }}>
          <div style={{
            fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px',
          }}>
            {cat}
          </div>
          <div className="templates-grid">
            {TEMPLATES.filter(t => t.category === cat).map(template => (
              <div
                key={template.name}
                className="template-card"
                onClick={() => handleSelect(template)}
              >
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                <div className="template-meta">
                  <span>{template.qubits} qubits</span>
                  <span>{template.gates.length} gates</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </ModalShell>
  );
}