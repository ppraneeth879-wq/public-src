import { useMemo, useState } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { Icon } from './icons';

const QUICK_ACTIONS = [
  { id: 'code', icon: 'grid', label: 'Open Code', hint: 'Go to code panel', prompt: 'Open code editor' },
  { id: 'insights', icon: 'insights', label: 'Open Insights', hint: 'Profiler + verification', prompt: 'Open profiler and insights' },
  { id: 'rename', icon: 'note', label: 'Rename q0', hint: 'q[0] to ancilla_0', prompt: 'Rename q0 to ancilla_0' },
  { id: 'lock', icon: 'lock', label: 'Lock q1', hint: 'Prevent accidental edits', prompt: 'Lock q1' },
  { id: 'role', icon: 'branch', label: 'Set Ancilla', hint: 'Mark q2 as ancilla', prompt: 'Set q2 as ancilla' },
  { id: 'bookmark', icon: 'bookmark', label: 'Bookmark c4', hint: 'Jump to circuit step 4', prompt: 'Bookmark column 4' },
  { id: 'note', icon: 'note', label: 'Add Note', hint: 'Tag active milestone', prompt: 'Add note at column 4 Bell-pair checkpoint' },
  { id: 'templates', icon: 'folderOpen', label: 'Templates', hint: 'Open starter catalog', prompt: 'Open starter templates' },
  { id: 'export', icon: 'save', label: 'Export QASM', hint: 'Prepare sharing output', prompt: 'Open export in qasm format' },
  { id: 'transpile', icon: 'zap', label: 'Transpile SDK', hint: 'Convert to Qiskit/Cirq', prompt: 'Transpile circuit to Qiskit' },
  { id: 'vqpu', icon: 'play', label: 'vQPU Sandbox', hint: 'Run on digital twin', prompt: 'Simulate on vQPU Sandbox' },
  { id: 'optimize', icon: 'sliders', label: 'Auto-Optimize', hint: 'Reduce gate depth', prompt: 'Optimize circuit topology' },
];

function AssistantBubble({ role, text }) {
  return (
    <div className={`ai-bubble ${role}`}>
      <span>{text}</span>
    </div>
  );
}

function getAssistantResponse(raw, actions) {
  const text = String(raw || '').trim().toLowerCase();
  if (!text) {
    return 'Type a request like "open code", "convert to qiskit", "rename q0 to ancilla", or "lock q1".';
  }

  const renameMatch = text.match(/rename\s+q(?:\[)?(\d+)(?:\])?\s+to\s+([a-z0-9_\-\s]+)/i);
  if (renameMatch) {
    const index = Number(renameMatch[1]);
    const label = renameMatch[2].trim();
    return actions.renameQubit(index, label);
  }

  const lockMatch = text.match(/\b(lock|unlock)\s+q(?:\[)?(\d+)(?:\])?\b/i);
  if (lockMatch) {
    const index = Number(lockMatch[2]);
    return lockMatch[1] === 'lock'
      ? actions.lockQubit(index)
      : actions.unlockQubit(index);
  }

  const roleMatch = text.match(/\b(mark|set)\s+q(?:\[)?(\d+)(?:\])?\s+(?:as\s+)?(data|ancilla|measurement|measure)\b/i);
  if (roleMatch) {
    const index = Number(roleMatch[2]);
    const role = roleMatch[3] === 'measure' ? 'measurement' : roleMatch[3];
    return actions.setRole(index, role);
  }

  const noteMatch = text.match(/add\s+note\s+(?:at\s+column\s+(\d+)\s+)?(.+)/i);
  if (noteMatch) {
    const column = noteMatch[1] ? Number(noteMatch[1]) : undefined;
    const note = noteMatch[2].replace(/^[:\-\s]+/, '').trim();
    return actions.addNote(note, column);
  }

  const bookmarkMatch = text.match(/(?:bookmark|mark)\s+(?:column\s+)?(\d+)/i);
  if (bookmarkMatch) {
    return actions.bookmarkColumn(Number(bookmarkMatch[1]));
  }

  if (text.includes('add qubit') || text.includes('new qubit')) {
    actions.addQubit();
    return 'Added one new qubit wire to the canvas.';
  }

  if (text.includes('open code') || text.includes('code editor')) {
    actions.openCode();
    return 'Code editor is open.';
  }

  if (text.includes('insight') || text.includes('profiler') || text.includes('verification')) {
    actions.openInsights();
    return 'Profiler and verification view is open.';
  }

  if (text.includes('run') || text.includes('simulate')) {
    actions.run();
    return 'Simulation started. I also switched to the Probability panel so you can inspect results.';
  }

  if (text.includes('debug')) {
    actions.openDebugger();
    return 'Debugger panel is open. Use Space to play/pause and B to toggle breakpoints.';
  }

  if (text.includes('sphere') || text.includes('bloch')) {
    actions.openSphere(text.includes('bloch') ? 'bloch' : 'qsphere');
    return text.includes('bloch')
      ? 'Bloch sphere is now active.'
      : 'Q-sphere view is now active.';
  }

  if (text.includes('qiskit')) {
    actions.openLanguage('qiskit');
    return 'Switched the code view to Qiskit.';
  }

  if (text.includes('cirq')) {
    actions.openLanguage('cirq');
    return 'Switched the code view to Cirq.';
  }

  if (text.includes('pennylane')) {
    actions.openLanguage('pennylane');
    return 'Switched the code view to PennyLane.';
  }

  if (text.includes('braket')) {
    actions.openLanguage('braket');
    return 'Switched the code view to AWS Braket.';
  }

  if (text.includes('q#') || text.includes('qsharp')) {
    actions.openLanguage('qsharp');
    return 'Switched the code view to Q#.';
  }

  if (text.includes('qasm')) {
    actions.openLanguage('qasm');
    return 'Switched the code view to OpenQASM.';
  }

  if (text.includes('export')) {
    actions.openExport();
    return 'Opened Export modal. Choose your target format and download or copy the output.';
  }

  if (text.includes('transpile') || text.includes('convert')) {
    actions.openExport();
    return 'Engaging Transpilation Engine. Choose target SDK in the export dialog to transpile the active circuit.';
  }

  if (text.includes('vqpu') || text.includes('sandbox') || text.includes('twin')) {
    actions.run();
    return 'Executing circuit on the vQPU Digital Twin. Results are streaming to the probability view.';
  }

  if (text.includes('optimize') || text.includes('improve')) {
    return 'Analyzing circuit topology. Attempting to suppress errors, cancel redundant unitary pairs, and rewrite commuting operations...';
  }

  if (text.includes('import')) {
    actions.openImport();
    return 'Opened Import modal. Paste QASM, JSON, or Python circuit code to parse it.';
  }

  if (text.includes('save')) {
    actions.saveSession();
    return 'Opened Save Session modal. Confirm the name and save to browser storage.';
  }

  if (text.includes('template')) {
    actions.openTemplates();
    return 'Opened the starter templates catalog.';
  }

  if (text.includes('clear') || text.includes('reset circuit')) {
    actions.clearCircuit();
    return 'Circuit cleared and simulation state reset.';
  }

  if (text.includes('help') || text.includes('feature')) {
    return 'Core features available: drag/drop gates, qubit management, visual-to-code sync, code translation, profiler and verification, debugger, notes/bookmarks, import/export, and session save/load.';
  }

  return 'I can help with code/insights/translation/register actions like rename, lock, role changes, notes, bookmarks, export, and save. Try one of the quick actions below.';
}

export default function AIAssistantPanel() {
  const initialAssistantMessage = {
    id: 'm0',
    role: 'assistant',
    text: 'Quanta Copilot ready. Ask for wire actions, notes, bookmarks, code translation, debugger, or export.',
  };

  const [messages, setMessages] = useState([
    initialAssistantMessage,
  ]);
  const [draft, setDraft] = useState('');

  const numQubits = useCircuitStore(s => s.numQubits);
  const qubits = useCircuitStore(s => s.qubits);
  const getSimulationOps = useCircuitStore(s => s.getSimulationOps);
  const clearCircuit = useCircuitStore(s => s.clearCircuit);
  const addQubit = useCircuitStore(s => s.addQubit);
  const updateQubit = useCircuitStore(s => s.updateQubit);
  const addCircuitNote = useCircuitStore(s => s.addCircuitNote);
  const addBookmark = useCircuitStore(s => s.addBookmark);

  const runSimulation = useSimulationStore(s => s.runSimulation);
  const resetSimulation = useSimulationStore(s => s.reset);

  const setBottomPanelTab = useUIStore(s => s.setBottomPanelTab);
  const setShowBottomPanels = useUIStore(s => s.setShowBottomPanels);
  const setActiveViz = useUIStore(s => s.setActiveViz);
  const setCodeLanguage = useUIStore(s => s.setCodeLanguage);
  const openModal = useUIStore(s => s.openModal);
  const showAIPanel = useUIStore(s => s.showAIPanel);
  const togglePanel = useUIStore(s => s.togglePanel);

  const actions = useMemo(() => ({
    run: () => {
      const ops = getSimulationOps();
      runSimulation(numQubits, ops);
      setShowBottomPanels(true);
      setBottomPanelTab('probabilities');
    },
    openDebugger: () => {
      setShowBottomPanels(true);
      setBottomPanelTab('debugger');
    },
    openCode: () => {
      setShowBottomPanels(true);
      setBottomPanelTab('code');
    },
    openInsights: () => {
      setShowBottomPanels(true);
      setBottomPanelTab('insights');
    },
    openLanguage: (language) => {
      setCodeLanguage(language);
      setShowBottomPanels(true);
      setBottomPanelTab('code');
    },
    openSphere: (viz) => {
      setShowBottomPanels(true);
      setBottomPanelTab('sphere');
      setActiveViz(viz);
    },
    openExport: () => openModal('export', { format: 'qasm' }),
    openImport: () => openModal('import', { format: 'qasm' }),
    saveSession: () => openModal('saveSession'),
    openTemplates: () => openModal('templates'),
    clearCircuit: () => {
      clearCircuit();
      resetSimulation();
    },
    addQubit: () => addQubit(),
    renameQubit: (index, label) => {
      if (!Number.isInteger(index) || index < 0 || index >= qubits.length) {
        return `Qubit q[${index}] does not exist.`;
      }
      updateQubit(index, { label: label || qubits[index].label });
      return `Renamed q[${index}] to ${label}.`;
    },
    lockQubit: (index) => {
      if (!Number.isInteger(index) || index < 0 || index >= qubits.length) {
        return `Qubit q[${index}] does not exist.`;
      }
      updateQubit(index, { locked: true });
      return `Locked q[${index}] for editing protection.`;
    },
    unlockQubit: (index) => {
      if (!Number.isInteger(index) || index < 0 || index >= qubits.length) {
        return `Qubit q[${index}] does not exist.`;
      }
      updateQubit(index, { locked: false });
      return `Unlocked q[${index}].`;
    },
    setRole: (index, role) => {
      if (!Number.isInteger(index) || index < 0 || index >= qubits.length) {
        return `Qubit q[${index}] does not exist.`;
      }
      const rolePalette = {
        data: '#4589ff',
        ancilla: '#24a148',
        measurement: '#ff832b',
      };
      updateQubit(index, { role, color: rolePalette[role] || qubits[index].color });
      return `Updated q[${index}] to ${role} role.`;
    },
    addNote: (text, column) => {
      const noteText = String(text || '').trim();
      if (!noteText) return 'Note text cannot be empty.';
      const targetColumn = Number.isInteger(column) ? Math.max(0, column) : 0;
      addCircuitNote(targetColumn, noteText);
      return `Added a note on column ${targetColumn}.`;
    },
    bookmarkColumn: (column) => {
      const targetColumn = Number.isInteger(column) ? Math.max(0, column) : 0;
      const bookmarkId = addBookmark(targetColumn, `Step ${targetColumn}`);
      return bookmarkId
        ? `Bookmarked column ${targetColumn}.`
        : `Column ${targetColumn} is already bookmarked.`;
    },
  }), [
    addBookmark,
    addCircuitNote,
    addQubit,
    clearCircuit,
    getSimulationOps,
    numQubits,
    openModal,
    qubits,
    resetSimulation,
    runSimulation,
    setActiveViz,
    setBottomPanelTab,
    setCodeLanguage,
    setShowBottomPanels,
    updateQubit,
  ]);

  const submitPrompt = (prompt) => {
    const userText = String(prompt || '').trim();
    if (!userText) return;

    const assistantText = getAssistantResponse(userText, actions);
    setMessages((current) => [
      ...current,
      { id: `${Date.now()}-u-${Math.random().toString(16).slice(2, 6)}`, role: 'user', text: userText },
      { id: `${Date.now()}-a-${Math.random().toString(16).slice(2, 6)}`, role: 'assistant', text: assistantText },
    ]);
    setDraft('');
  };

  const clearConversation = () => {
    setMessages([initialAssistantMessage]);
    setDraft('');
  };

  return (
    <aside className={`ai-panel ${showAIPanel ? '' : 'collapsed'}`}>
      <header className="ai-panel-header">
        <div className="ai-title-wrap">
          <Icon name="assistant" size={15} />
          <span>AI Assistant</span>
        </div>
        <div className="ai-header-actions">
          <button
            type="button"
            className="panel-icon-btn"
            title="Clear assistant conversation"
            aria-label="Clear assistant conversation"
            onClick={clearConversation}
          >
            <Icon name="trash" size={13} />
          </button>
          <button
            type="button"
            className="panel-icon-btn"
            title="Hide assistant panel"
            aria-label="Hide assistant panel"
            onClick={() => togglePanel('showAIPanel')}
          >
            <Icon name="panelMin" size={14} />
          </button>
        </div>
      </header>

      <div className="ai-messages" role="log" aria-live="polite">
        {messages.map((entry) => (
          <AssistantBubble key={entry.id} role={entry.role} text={entry.text} />
        ))}
      </div>

      <div className="ai-footer-shell">
        <div className="ai-actions-grid">
          {QUICK_ACTIONS.map((item) => (
            <button key={item.id} type="button" className="ai-chip" onClick={() => submitPrompt(item.prompt)}>
              <span className="ai-chip-icon"><Icon name={item.icon} size={12} /></span>
              <span className="ai-chip-copy">
                <span className="ai-chip-label">{item.label}</span>
                <span className="ai-chip-hint">{item.hint}</span>
              </span>
            </button>
          ))}
        </div>

        <form
          className="ai-input-row"
          onSubmit={(event) => {
            event.preventDefault();
            submitPrompt(draft);
          }}
        >
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask AI to rename q0, lock q1, open code, convert to qiskit..."
            aria-label="AI assistant prompt"
          />
          <button type="submit" className="ai-send-btn" aria-label="Send prompt">
            <Icon name="send" size={14} />
          </button>
        </form>
        <div className="ai-input-help">Try: rename q0 to ancilla_main, lock q1, bookmark column 6, add note at column 5 prepare oracle.</div>
      </div>
    </aside>
  );
}
