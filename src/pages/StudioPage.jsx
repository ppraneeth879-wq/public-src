/**
 * StudioPage — Quanta AI Studio
 * Route: /studio
 *
 * Layout:
 *   PlatformNav (top)
 *   StudioTopBar (toolbar)
 *   StudioAgentBar (status strip)
 *   ┌──────────┬──────────────────────┬──────────────────┐
 *   │ Sidebar  │  Chat + Input        │  Workspace       │
 *   │ Sessions │  (AI conversation)   │  Circuit/Output/ │
 *   │ Tools    │                      │  Code tabs       │
 *   │ Templates│                      │                  │
 *   └──────────┴──────────────────────┴──────────────────┘
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PlatformNav from '../components/PlatformNav';
import TemplatesModal from '../components/TemplatesModal';
import { Icon } from '../components/icons';
import SharedCircuitBanner from '../components/SharedCircuitBanner';
import StudioSidebar from '../components/studio/StudioSidebar';
import StudioChat from '../components/studio/StudioChat';
import StudioInput from '../components/studio/StudioInput';
import StudioAgentBar from '../components/studio/StudioAgentBar';
import { saveSessionSnapshot } from '../engine/sessions';
import { buildSharePayload, createShareUrl, decodeSharePayload } from '../engine/shareLinks';
import { useStudioStore } from '../stores/studioStore';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import './studio.css';

// ── Circuit presets ────────────────────────────────────────────────
const CIRCUIT_PRESETS = {
  bell: {
    numQubits: 2,
    gates: [
      { id: 'g1', gateId: 'H', row: 0, col: 0, qubits: [0] },
      { id: 'g2', gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
    ],
  },
  ghz: {
    numQubits: 3,
    gates: [
      { id: 'g1', gateId: 'H', row: 0, col: 0, qubits: [0] },
      { id: 'g2', gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
      { id: 'g3', gateId: 'CX', row: 0, col: 2, qubits: [0, 2] },
    ],
  },
  teleport: {
    numQubits: 3,
    gates: [
      { id: 'g1', gateId: 'H', row: 1, col: 0, qubits: [1] },
      { id: 'g2', gateId: 'CX', row: 1, col: 1, qubits: [1, 2] },
      { id: 'g3', gateId: 'CX', row: 0, col: 2, qubits: [0, 1] },
      { id: 'g4', gateId: 'H', row: 0, col: 3, qubits: [0] },
      { id: 'g5', gateId: 'M', row: 0, col: 4, qubits: [0] },
      { id: 'g6', gateId: 'M', row: 1, col: 4, qubits: [1] },
    ],
  },
  qft: {
    numQubits: 3,
    gates: [
      { id: 'g1', gateId: 'H', row: 0, col: 0, qubits: [0] },
      { id: 'g2', gateId: 'P', row: 1, col: 1, qubits: [1], params: { lambda: Math.PI / 2 } },
      { id: 'g3', gateId: 'P', row: 2, col: 2, qubits: [2], params: { lambda: Math.PI / 4 } },
      { id: 'g4', gateId: 'H', row: 1, col: 3, qubits: [1] },
      { id: 'g5', gateId: 'P', row: 2, col: 4, qubits: [2], params: { lambda: Math.PI / 2 } },
      { id: 'g6', gateId: 'H', row: 2, col: 5, qubits: [2] },
    ],
  },
  grover: {
    numQubits: 2,
    gates: [
      { id: 'g1', gateId: 'H', row: 0, col: 0, qubits: [0] },
      { id: 'g2', gateId: 'H', row: 1, col: 0, qubits: [1] },
      { id: 'g3', gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
      { id: 'g4', gateId: 'H', row: 0, col: 2, qubits: [0] },
      { id: 'g5', gateId: 'H', row: 1, col: 2, qubits: [1] },
      { id: 'g6', gateId: 'X', row: 0, col: 3, qubits: [0] },
      { id: 'g7', gateId: 'X', row: 1, col: 3, qubits: [1] },
      { id: 'g8', gateId: 'CX', row: 0, col: 4, qubits: [0, 1] },
      { id: 'g9', gateId: 'X', row: 0, col: 5, qubits: [0] },
      { id: 'g10', gateId: 'X', row: 1, col: 5, qubits: [1] },
      { id: 'g11', gateId: 'H', row: 0, col: 6, qubits: [0] },
      { id: 'g12', gateId: 'H', row: 1, col: 6, qubits: [1] },
    ],
  },
  vqe: {
    numQubits: 2,
    gates: [
      { id: 'g1', gateId: 'Ry', row: 0, col: 0, qubits: [0], params: { theta: Math.PI / 4 } },
      { id: 'g2', gateId: 'Ry', row: 1, col: 0, qubits: [1], params: { theta: Math.PI / 4 } },
      { id: 'g3', gateId: 'CX', row: 0, col: 1, qubits: [0, 1] },
      { id: 'g4', gateId: 'Ry', row: 0, col: 2, qubits: [0], params: { theta: Math.PI / 3 } },
      { id: 'g5', gateId: 'Ry', row: 1, col: 2, qubits: [1], params: { theta: Math.PI / 3 } },
    ],
  },
};

// ── StudioTopBar ───────────────────────────────────────────────────

function StudioTopBar({ onRun, onExport, onTemplates, onClear, onShare, onToggleSidebar, shots, onShotsChange, isReadOnly, onDuplicate }) {
  return (
    <div className="studio-topbar" role="toolbar" aria-label="Studio toolbar">
      <button
        type="button"
        className="studio-topbar-btn studio-topbar-btn--icon"
        onClick={onToggleSidebar}
        title="Toggle sidebar"
        aria-label="Toggle sidebar"
      >
        <Icon name="menu" size={15} />
      </button>

      <div className="studio-topbar-brand">
        <Icon name="assistant" size={14} />
        <span>Quanta Studio</span>
      </div>

      <div className="studio-topbar-spacer" />

      {/* NEW: Model & Backend Selectors */}
      <div className="studio-topbar-select-group">
        <label htmlFor="studio-model">Model</label>
        <select id="studio-model" className="studio-topbar-select" defaultValue="qaulium-gpt-4q">
          <option value="qaulium-gpt-4q">Qaulium GPT-4Q</option>
          <option value="co-scientist-pro">Co-Scientist Pro</option>
        </select>
      </div>
      <div className="studio-topbar-select-group">
        <label htmlFor="studio-backend">Backend</label>
        <select id="studio-backend" className="studio-topbar-select" defaultValue="vqpu">
          <option value="vqpu">vQPU Simulator (Browser)</option>
          <option value="cloud-tensor">Tensor Network (Cloud)</option>
          <option value="ibm-heron">IBM Heron (Digital Twin)</option>
        </select>
      </div>

      <div className="studio-topbar-select-group">
        <label htmlFor="studio-shots">Shots</label>
        <select
          id="studio-shots"
          className="studio-topbar-select"
          value={shots}
          onChange={e => onShotsChange(Number(e.target.value))}
          aria-label="Number of simulation shots"
        >
          {[128, 256, 512, 1024, 2048, 4096, 8192].map(n => (
            <option key={n} value={n}>{n.toLocaleString()}</option>
          ))}
        </select>
      </div>

      <button type="button" className="studio-topbar-btn studio-topbar-btn--primary" onClick={onRun} title="Run on Target Backend (Ctrl+Enter)">
        <Icon name="play" size={12} />
        Run
      </button>
      <button type="button" className="studio-topbar-btn" onClick={onExport}>
        <Icon name="save" size={12} />
        Export
      </button>
      <button type="button" className="studio-topbar-btn" onClick={onShare}>
        <Icon name="send" size={12} />
        Share
      </button>
      <button type="button" className="studio-topbar-btn" onClick={onTemplates}>
        <Icon name="folderOpen" size={12} />
        Library
      </button>
      {isReadOnly && (
        <button type="button" className="studio-topbar-btn" onClick={onDuplicate}>
          <Icon name="save" size={12} />
          Duplicate to Edit
        </button>
      )}
      <button
        type="button"
        className="studio-topbar-btn studio-topbar-btn--icon"
        onClick={onClear}
        title="Clear conversation"
        aria-label="Clear conversation"
      >
        <Icon name="trash" size={13} />
      </button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────

export default function StudioPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const sharedTokenRef = useRef(null);
  const shortLinkWarnRef = useRef(null);

  // Studio store
  const {
    sidebarOpen, toggleSidebar,
    clearMessages, processPrompt, addMessage, setDraft,
    agentStatus,
  } = useStudioStore();

  // Circuit store
  const numQubits = useCircuitStore(s => s.numQubits);
  const getSimulationOps = useCircuitStore(s => s.getSimulationOps);
  const clearCircuit = useCircuitStore(s => s.clearCircuit);
  const addQubit = useCircuitStore(s => s.addQubit);
  const loadCircuit = useCircuitStore(s => s.loadCircuit);
  const qubits = useCircuitStore(s => s.qubits);
  const gates = useCircuitStore(s => s.gates);
  const customOperations = useCircuitStore(s => s.customOperations);
  const bookmarks = useCircuitStore(s => s.bookmarks);
  const circuitNotes = useCircuitStore(s => s.circuitNotes);

  // Simulation store
  const runSimulation = useSimulationStore(s => s.runSimulation);
  const resetSim = useSimulationStore(s => s.reset);
  const probabilities = useSimulationStore(s => s.probabilities);
  const counts = useSimulationStore(s => s.counts);
  const isRunning = useSimulationStore(s => s.isRunning);
  const shots = useSimulationStore(s => s.shots);
  const setShots = useSimulationStore(s => s.setShots);
  const setBackend = useSimulationStore(s => s.setBackend);
  const setNoiseEnabled = useSimulationStore(s => s.setNoiseEnabled);
  const setNoiseModel = useSimulationStore(s => s.setNoiseModel);
  const setNoiseStrength = useSimulationStore(s => s.setNoiseStrength);
  const backend = useSimulationStore(s => s.backend);
  const noiseEnabled = useSimulationStore(s => s.noiseEnabled);
  const noiseModel = useSimulationStore(s => s.noiseModel);
  const noiseStrength = useSimulationStore(s => s.noiseStrength);

  // UI store
  const theme = useUIStore(s => s.theme);
  const openModal = useUIStore(s => s.openModal);
  const setWorkspaceTitle = useUIStore(s => s.setWorkspaceTitle);
  const setActiveSessionId = useUIStore(s => s.setActiveSessionId);

  const [isSharedReadOnly, setIsSharedReadOnly] = useState(false);
  const [sharedMeta, setSharedMeta] = useState(null);
  const [showSharedBanner, setShowSharedBanner] = useState(false);

  // ── Agent circuit actions ────────────────────────────────────────
  // Sync theme to documentElement (same as App.jsx)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  }, [theme]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const encoded = params.get('share');
    const shortId = params.get('s');

    if (!encoded && shortId && shortLinkWarnRef.current !== shortId) {
      shortLinkWarnRef.current = shortId;
      window.alert('Short links are not active yet in this frontend build. Ask the sender for the full share link until backend short-link resolution is connected.');
      return;
    }

    if (!encoded || sharedTokenRef.current === encoded) return;

    sharedTokenRef.current = encoded;

    const accepted = window.confirm(
      'This is a shared circuit link. Load it now in read-only mode? You can duplicate it afterward to edit.',
    );
    if (!accepted) return;

    try {
      const payload = decodeSharePayload(encoded);
      loadCircuit(payload.circuit);
      setShots(payload.settings.shots);
      setBackend(payload.settings.backend);
      setNoiseEnabled(payload.settings.noiseEnabled);
      setNoiseModel(payload.settings.noiseModel);
      setNoiseStrength(payload.settings.noiseStrength);
      resetSim();
      setWorkspaceTitle(payload.title || 'Shared circuit');
      setSharedMeta({ title: payload.title, createdAt: payload.createdAt });
      setIsSharedReadOnly(true);
      setShowSharedBanner(true);
    } catch (error) {
      window.alert(error?.message || 'Unable to load shared link.');
    }
  }, [
    loadCircuit,
    location.search,
    resetSim,
    setBackend,
    setNoiseEnabled,
    setNoiseModel,
    setNoiseStrength,
    setShots,
    setWorkspaceTitle,
  ]);

  // ── Agent circuit actions ────────────────────────────────────────
  const circuitActions = useCallback(() => ({
    run: () => {
      runSimulation(numQubits, getSimulationOps());
    },
    clear: () => { clearCircuit(); resetSim(); },
    addQubit,
    buildCircuit: (key) => {
      const preset = CIRCUIT_PRESETS[key];
      if (preset) { loadCircuit(preset); return true; }
      return false;
    },
  }), [numQubits, getSimulationOps, runSimulation, clearCircuit, resetSim, addQubit, loadCircuit]);

  const uiActions = useCallback(() => ({
    openExport: () => openModal('export', { format: 'qasm' }),
    openTemplates: () => openModal('templates'),
  }), [openModal]);

  // ── Submit handler ───────────────────────────────────────────────
  const handleSubmit = useCallback((text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed) return;
    if (isSharedReadOnly) {
      addMessage({
        role: 'assistant',
        type: 'text',
        text: 'This shared circuit is read-only. Use "Duplicate to Edit" to make changes in your workspace.',
      });
      return;
    }
    if (agentStatus === 'thinking' || agentStatus === 'building') return;
    addMessage({ role: 'user', type: 'text', text: trimmed });
    setDraft('');
    processPrompt(trimmed, circuitActions(), uiActions());
  }, [agentStatus, addMessage, isSharedReadOnly, setDraft, processPrompt, circuitActions, uiActions]);

  const handleRun = useCallback(() => {
    runSimulation(numQubits, getSimulationOps());
  }, [runSimulation, numQubits, getSimulationOps]);

  const handleShare = useCallback(async () => {
    const payload = buildSharePayload({
      title: 'Studio shared circuit',
      circuit: {
        numQubits,
        gates: gates.map((gate) => ({
          gateId: gate.gateId,
          col: gate.col,
          qubits: gate.qubits,
          params: gate.params || {},
        })),
      },
      settings: {
        shots,
        backend,
        noiseEnabled,
        noiseModel,
        noiseStrength,
      },
    });

    const url = createShareUrl('/studio', payload);
    try {
      await navigator.clipboard.writeText(url);
      window.alert('Share link copied to clipboard.');
    } catch {
      window.alert('Unable to copy share link.');
    }
  }, [backend, gates, noiseEnabled, noiseModel, noiseStrength, numQubits, shots]);

  const duplicateSharedCircuit = useCallback(() => {
    const snapshot = {
      title: `${sharedMeta?.title || 'Shared circuit'} copy`,
      circuit: {
        numQubits,
        numClassical: numQubits,
        qubits,
        gates,
        customOperations,
        bookmarks,
        circuitNotes,
      },
      simulation: {
        shots,
        backend,
        noiseEnabled,
        noiseModel,
        noiseStrength,
      },
    };

    const saved = saveSessionSnapshot(snapshot, {
      name: `${sharedMeta?.title || 'Shared circuit'} copy`,
    });

    if (saved?.id) {
      setActiveSessionId(saved.id);
      setWorkspaceTitle(saved.name || `${sharedMeta?.title || 'Shared circuit'} copy`);
    }

    const params = new URLSearchParams(location.search);
    params.delete('share');
    navigate({ pathname: location.pathname, search: params.toString() ? `?${params.toString()}` : '' }, { replace: true });
    setIsSharedReadOnly(false);
    setShowSharedBanner(false);
  }, [
    backend,
    bookmarks,
    circuitNotes,
    customOperations,
    gates,
    location.pathname,
    location.search,
    navigate,
    noiseEnabled,
    noiseModel,
    noiseStrength,
    numQubits,
    qubits,
    setActiveSessionId,
    setWorkspaceTitle,
    shots,
    sharedMeta?.title,
  ]);

  // ── Keyboard shortcuts ───────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      // Ctrl/Cmd + Enter → Run simulation
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
      }
      // Ctrl/Cmd + K → Focus input (clear draft)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setDraft('');
        document.querySelector('.studio-input')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleRun, setDraft]);

  return (
    <div className="studio-shell">
      <PlatformNav />

      <StudioTopBar
        onRun={handleRun}
        onExport={() => openModal('export', { format: 'qasm' })}
        onTemplates={() => openModal('templates')}
        onClear={clearMessages}
        onShare={handleShare}
        onToggleSidebar={toggleSidebar}
        shots={shots}
        onShotsChange={setShots}
        isReadOnly={isSharedReadOnly}
        onDuplicate={duplicateSharedCircuit}
      />

      {isSharedReadOnly && showSharedBanner && (
        <SharedCircuitBanner
          title={sharedMeta?.title}
          createdAt={sharedMeta?.createdAt}
          onDuplicate={duplicateSharedCircuit}
          onDismiss={() => setShowSharedBanner(false)}
        />
      )}

      <StudioAgentBar />

      <div className={`studio-body ${isSharedReadOnly ? 'studio-body--readonly' : ''}`}>
        {/* Left sidebar */}
        <div className={`studio-sidebar-wrap ${sidebarOpen ? '' : 'studio-sidebar-wrap--hidden'}`}>
          <StudioSidebar onPrompt={handleSubmit} />
        </div>

        {/* Center: chat feed + input */}
        <div className="studio-center">
          <StudioChat onPrompt={handleSubmit} />
          <StudioInput onSubmit={handleSubmit} />
        </div>
      </div>

      <TemplatesModal />
    </div>
  );
}
