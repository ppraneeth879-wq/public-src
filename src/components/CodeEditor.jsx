import { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useUIStore } from '../stores/uiStore';
import { circuitToQASM, qasmToCircuit, circuitToQiskit, circuitToCirq, circuitToPennyLane, circuitToBraket, circuitToQSharp } from '../engine/qasm';
import { analyzeCircuit } from '../engine/analysis';
import { Icon } from './icons';

export default function CodeEditor() {
  const numQubits = useCircuitStore(s => s.numQubits);
  const numClassical = useCircuitStore(s => s.numClassical);
  const gates = useCircuitStore(s => s.gates);
  const qubits = useCircuitStore(s => s.qubits);
  const loadCircuit = useCircuitStore(s => s.loadCircuit);
  const language = useUIStore(s => s.codeLanguage);
  const setLanguage = useUIStore(s => s.setCodeLanguage);
  const setBottomPanelTab = useUIStore(s => s.setBottomPanelTab);

  const [code, setCode] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const textareaRef = useRef(null);
  const gutterRef = useRef(null);
  const syncTimerRef = useRef(null);
  const lastCircuitRef = useRef('');

  const analysis = useMemo(() => analyzeCircuit({ numQubits, qubits, gates }), [gates, numQubits, qubits]);

  // Generate code from circuit whenever circuit changes
  useEffect(() => {
    if (syncing) return;
    let generated = '';
    try {
      switch (language) {
        case 'qasm':
          generated = circuitToQASM(numQubits, numClassical, gates);
          break;
        case 'qiskit':
          generated = circuitToQiskit(numQubits, numClassical, gates);
          break;
        case 'cirq':
          generated = circuitToCirq(numQubits, gates);
          break;
        case 'pennylane':
          generated = circuitToPennyLane(numQubits, gates);
          break;
        case 'braket':
          generated = circuitToBraket(numQubits, gates);
          break;
        case 'qsharp':
          generated = circuitToQSharp(numQubits, gates);
          break;
        default:
          generated = circuitToQASM(numQubits, numClassical, gates);
      }
    } catch {
      generated = '// Error generating code';
    }
    lastCircuitRef.current = generated;
    setCode(generated);
  }, [numQubits, numClassical, gates, language, syncing]);

  // Parse QASM back into circuit (only for QASM language)
  const handleCodeChange = useCallback((newCode) => {
    setCode(newCode);
    setSyncError('');
    if (language !== 'qasm') return;

    // Debounced sync back to circuit
    setSyncing(true);
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = setTimeout(() => {
      try {
        const parsed = qasmToCircuit(newCode);
        if (parsed && parsed.gates) {
          loadCircuit(parsed);
        }
      } catch (error) {
        setSyncError(error?.message || 'Unable to parse QASM back into the visual circuit.');
      }
      setSyncing(false);
    }, 800);
  }, [language, loadCircuit]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const handleEditorScroll = useCallback((e) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  }, []);

  const lineCount = Math.max(1, code.split('\n').length);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code);
  }, [code]);

  return (
    <div className="code-editor-wrap">
      <div className="code-panel-header">
        <select
          className="code-lang-btn"
          value={language}
          onChange={e => setLanguage(e.target.value)}
          style={{ appearance: 'none', paddingRight: '18px', cursor: 'pointer' }}
        >
          <option value="qasm">OpenQASM 2.0</option>
          <option value="qiskit">Qiskit (Python)</option>
          <option value="cirq">Cirq (Python)</option>
          <option value="pennylane">PennyLane</option>
          <option value="braket">AWS Braket</option>
          <option value="qsharp">Q#</option>
        </select>
        <div className="code-header-actions">
          <button className="code-more-btn" onClick={() => setBottomPanelTab('insights')} title="Open profiler and verification"><Icon name="insights" size={14} /></button>
          <button className="code-more-btn" onClick={handleCopy} title="Copy to clipboard"><Icon name="more" size={14} /></button>
        </div>
      </div>
      <div className="code-insights-strip">
        <div className="code-insight-card">
          <span className="code-insight-label">Depth</span>
          <strong>{analysis.metrics.depth}</strong>
        </div>
        <div className="code-insight-card">
          <span className="code-insight-label">Entangling</span>
          <strong>{analysis.metrics.twoQubit}</strong>
        </div>
        <div className="code-insight-card">
          <span className="code-insight-label">Warnings</span>
          <strong>{analysis.warnings.length}</strong>
        </div>
        <div className="code-insight-card wide">
          <span className="code-insight-label">Pattern</span>
          <strong>{analysis.patterns[0]?.label || 'No named pattern yet'}</strong>
        </div>
      </div>
      {(syncError || analysis.warnings.length > 0) && (
        <div className="code-diagnostics">
          {syncError && <div className="code-diagnostic error">{syncError}</div>}
          {analysis.warnings.slice(0, 2).map((warning) => (
            <div key={warning.id} className={`code-diagnostic ${warning.severity}`}>
              {warning.title}
            </div>
          ))}
        </div>
      )}
      <div className="code-editor-body">
        <div className="code-gutter" ref={gutterRef} aria-hidden>
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i} className="code-gutter-line">{i + 1}</div>
          ))}
        </div>
        <div className="code-editor-scroll">
          <textarea
            ref={textareaRef}
            className="code-box"
            value={code}
            onChange={e => handleCodeChange(e.target.value)}
            onScroll={handleEditorScroll}
            spellCheck={false}
            readOnly={language !== 'qasm'}
          />
        </div>
      </div>
    </div>
  );
}
