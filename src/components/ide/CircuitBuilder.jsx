import { useState, useCallback, useRef, useEffect } from 'react';
import CircuitCanvas from './CircuitCanvas';

// ── gate palette ───────────────────────────────────────────────────
const GATE_GROUPS = [
  {
    label: 'Single Qubit',
    gates: [
      { id: 'H',  label: 'H',   color: '#5fd0c4', desc: 'Hadamard — superposition' },
      { id: 'X',  label: 'X',   color: '#f87171', desc: 'Pauli-X — bit flip' },
      { id: 'Y',  label: 'Y',   color: '#fb923c', desc: 'Pauli-Y' },
      { id: 'Z',  label: 'Z',   color: '#a78bfa', desc: 'Pauli-Z — phase flip' },
      { id: 'S',  label: 'S',   color: '#34d399', desc: 'Phase gate (π/2)' },
      { id: 'T',  label: 'T',   color: '#fbbf24', desc: 'T gate (π/4)' },
      { id: 'Sdg',label: 'S†',  color: '#34d399', desc: 'S-dagger' },
      { id: 'Tdg',label: 'T†',  color: '#fbbf24', desc: 'T-dagger' },
    ],
  },
  {
    label: 'Two Qubit',
    gates: [
      { id: 'CX', label: 'CX',  color: '#60a5fa', desc: 'CNOT — controlled-X' },
      { id: 'CZ', label: 'CZ',  color: '#818cf8', desc: 'Controlled-Z' },
      { id: 'SWAP',label:'SWAP',color: '#e879f9', desc: 'Swap two qubits' },
    ],
  },
  {
    label: 'Measure',
    gates: [
      { id: 'M',  label: 'M',   color: '#94a3b8', desc: 'Measure qubit' },
    ],
  },
];

const ALL_GATES = GATE_GROUPS.flatMap(g => g.gates);

function gateColor(id) {
  return ALL_GATES.find(g => g.id === id)?.color ?? '#5fd0c4';
}

// ── serialize circuit to .circuit JSON ────────────────────────────
function serialize(qubits, ops) {
  return JSON.stringify({ version: 1, qubits, ops }, null, 2);
}

function deserialize(raw) {
  try {
    const d = JSON.parse(raw);
    if (d?.version === 1 && Array.isArray(d.ops)) return d;
  } catch (_) {}
  return null;
}

// ── generate QASM from ops ─────────────────────────────────────────
function toQASM(numQubits, ops) {
  const lines = [
    'OPENQASM 2.0;',
    'include "qelib1.inc";',
    '',
    `qreg q[${numQubits}];`,
    `creg c[${numQubits}];`,
    '',
  ];
  for (const op of ops) {
    if (op.gate === 'M') {
      lines.push(`measure q[${op.qubit}] -> c[${op.qubit}];`);
    } else if (op.gate === 'CX') {
      lines.push(`cx q[${op.qubit}], q[${op.target}];`);
    } else if (op.gate === 'CZ') {
      lines.push(`cz q[${op.qubit}], q[${op.target}];`);
    } else if (op.gate === 'SWAP') {
      lines.push(`swap q[${op.qubit}], q[${op.target}];`);
    } else {
      lines.push(`${op.gate.toLowerCase()} q[${op.qubit}];`);
    }
  }
  return lines.join('\n');
}

// ── main component ─────────────────────────────────────────────────
export default function CircuitBuilder({ content, onChange, theme }) {
  const parsed = deserialize(content);
  const [numQubits, setNumQubits] = useState(parsed?.qubits ?? 3);
  const [ops, setOps] = useState(parsed?.ops ?? []);
  const [selectedGate, setSelectedGate] = useState(null); // gate id being placed
  const [selectedOp, setSelectedOp] = useState(null);     // op index selected
  const [twoQubitFirst, setTwoQubitFirst] = useState(null); // {gate, qubit} for 2-qubit placement

  // Sync to file content whenever ops/qubits change
  const save = useCallback((q, o) => {
    onChange(serialize(q, o));
  }, [onChange]);

  const addOp = useCallback((qubit) => {
    if (!selectedGate) return;
    const isTwoQ = ['CX', 'CZ', 'SWAP'].includes(selectedGate);

    if (isTwoQ) {
      if (!twoQubitFirst) {
        setTwoQubitFirst({ gate: selectedGate, qubit });
        return;
      }
      if (twoQubitFirst.qubit === qubit) { setTwoQubitFirst(null); return; }
      const newOp = { gate: twoQubitFirst.gate, qubit: twoQubitFirst.qubit, target: qubit, col: ops.length };
      const next = [...ops, newOp];
      setOps(next);
      save(numQubits, next);
      setTwoQubitFirst(null);
      return;
    }

    const newOp = { gate: selectedGate, qubit, col: ops.length };
    const next = [...ops, newOp];
    setOps(next);
    save(numQubits, next);
  }, [selectedGate, twoQubitFirst, ops, numQubits, save]);

  const deleteOp = useCallback((idx) => {
    const next = ops.filter((_, i) => i !== idx);
    setOps(next);
    setSelectedOp(null);
    save(numQubits, next);
  }, [ops, numQubits, save]);

  const clearAll = useCallback(() => {
    setOps([]);
    setSelectedOp(null);
    save(numQubits, []);
  }, [numQubits, save]);

  const changeQubits = useCallback((n) => {
    const q = Math.max(1, Math.min(8, n));
    const filtered = ops.filter(o => o.qubit < q && (o.target === undefined || o.target < q));
    setNumQubits(q);
    setOps(filtered);
    save(q, filtered);
  }, [ops, save]);

  const qasm = toQASM(numQubits, ops);

  return (
    <div className="cb-root">
      {/* ── Left: gate palette + QASM ── */}
      <div className="cb-left">
        {/* Toolbar */}
        <div className="cb-toolbar">
          <span className="cb-toolbar-title">Circuit Builder</span>
          <div className="cb-toolbar-right">
            <label className="cb-qubit-label">Qubits</label>
            <button className="cb-qubit-btn" onClick={() => changeQubits(numQubits - 1)}>−</button>
            <span className="cb-qubit-count">{numQubits}</span>
            <button className="cb-qubit-btn" onClick={() => changeQubits(numQubits + 1)}>+</button>
            <button className="cb-clear-btn" onClick={clearAll} title="Clear all gates">Clear</button>
          </div>
        </div>

        {/* Gate palette */}
        <div className="cb-palette">
          {GATE_GROUPS.map(group => (
            <div key={group.label} className="cb-gate-group">
              <div className="cb-gate-group-label">{group.label}</div>
              <div className="cb-gate-row">
                {group.gates.map(g => (
                  <button
                    key={g.id}
                    className={`cb-gate-chip${selectedGate === g.id ? ' selected' : ''}`}
                    style={{ '--gate-color': g.color }}
                    onClick={() => {
                      setSelectedGate(prev => prev === g.id ? null : g.id);
                      setTwoQubitFirst(null);
                    }}
                    title={g.desc}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Placement hint */}
        <div className="cb-hint">
          {twoQubitFirst
            ? `Click target qubit for ${twoQubitFirst.gate} (control: q${twoQubitFirst.qubit})`
            : selectedGate
              ? `Click a qubit wire to place ${selectedGate}`
              : 'Select a gate above, then click a qubit wire'}
        </div>

        {/* Op list */}
        <div className="cb-op-list-header">
          <span>Operations — {ops.length}</span>
          {selectedOp !== null && (
            <button className="cb-op-delete" onClick={() => deleteOp(selectedOp)}>
              🗑 Delete
            </button>
          )}
        </div>
        <div className="cb-op-list">
          {ops.length === 0 && (
            <div className="cb-op-empty">No gates placed yet.</div>
          )}
          {ops.map((op, i) => (
            <div
              key={i}
              className={`cb-op-row${selectedOp === i ? ' selected' : ''}`}
              onClick={() => setSelectedOp(prev => prev === i ? null : i)}
            >
              <span
                className="cb-op-gate"
                style={{ color: gateColor(op.gate) }}
              >
                {op.gate}
              </span>
              <span className="cb-op-target">
                q[{op.qubit}]{op.target !== undefined ? ` → q[${op.target}]` : ''}
              </span>
              <span className="cb-op-idx">#{i}</span>
            </div>
          ))}
        </div>

        {/* QASM preview */}
        <div className="cb-qasm-header">QASM Preview</div>
        <pre className="cb-qasm">{qasm}</pre>
      </div>

      {/* ── Right: radial canvas ── */}
      <div className="cb-right">
        <CircuitCanvas
          numQubits={numQubits}
          ops={ops}
          selectedGate={selectedGate}
          twoQubitFirst={twoQubitFirst}
          selectedOp={selectedOp}
          onQubitClick={addOp}
          onOpClick={setSelectedOp}
          theme={theme}
        />
      </div>
    </div>
  );
}
