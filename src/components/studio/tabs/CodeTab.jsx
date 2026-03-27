/**
 * CodeTab — live code view with language switcher, copy, and download.
 */
import { useState } from 'react';
import { useCircuitStore } from '../../../stores/circuitStore';
import {
  circuitToQASM,
  circuitToQiskit,
  circuitToCirq,
  circuitToPennyLane,
} from '../../../engine/qasm';

const LANGS = [
  { value: 'qasm',      label: 'OpenQASM',  ext: 'qasm' },
  { value: 'qiskit',    label: 'Qiskit',    ext: 'py'   },
  { value: 'cirq',      label: 'Cirq',      ext: 'py'   },
  { value: 'pennylane', label: 'PennyLane', ext: 'py'   },
];

export default function CodeTab() {
  const [lang, setLang]     = useState('qasm');
  const [copied, setCopied] = useState(false);

  const gates        = useCircuitStore(s => s.gates);
  const numQubits    = useCircuitStore(s => s.numQubits);
  const numClassical = useCircuitStore(s => s.numClassical);

  const getCode = () => {
    switch (lang) {
      case 'qiskit':    return circuitToQiskit(numQubits, numClassical, gates);
      case 'cirq':      return circuitToCirq(numQubits, gates);
      case 'pennylane': return circuitToPennyLane(numQubits, gates);
      default:          return circuitToQASM(numQubits, numClassical, gates);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getCode()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  const handleDownload = () => {
    const ext = LANGS.find(l => l.value === lang)?.ext ?? 'txt';
    const blob = new Blob([getCode()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `circuit.${ext}`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const lineCount = getCode().split('\n').length;

  return (
    <div className="studio-tab-panel studio-code-view">
      <div className="studio-panel-toolbar">
        <select
          className="studio-code-lang-select"
          value={lang}
          onChange={e => setLang(e.target.value)}
          aria-label="Select code language"
        >
          {LANGS.map(l => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
        <span className="sc-line-count">{lineCount} lines</span>
        <div className="studio-panel-spacer" />
        <button type="button" className="studio-panel-btn" onClick={handleDownload} title="Download file">
          ↓
        </button>
        <button type="button" className="studio-panel-btn" onClick={handleCopy}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <pre className="studio-code-body" aria-label={`${lang} circuit code`}>
        {getCode()}
      </pre>
    </div>
  );
}
