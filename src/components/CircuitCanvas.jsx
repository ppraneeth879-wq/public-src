import { useCallback, useState, useRef, useEffect, useMemo } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import {
  analyzeCircuit,
  applySuggestionToCircuit,
  decomposeGate,
  describeBlochEffect,
  getControlledVariant,
  getGateMatrixPreview,
} from '../engine/analysis';
import { Icon } from './icons';

function getDefaultGateParams(gateId) {
  if (gateId === 'P') return { lambda: Math.PI / 2 };
  if (gateId === 'U') return { theta: Math.PI / 2, phi: 0, lambda: Math.PI / 2 };
  if (['Rx', 'Ry', 'Rz', 'RX', 'RY', 'RZ', 'CRx', 'CRy', 'CRz', 'RXX', 'RZZ'].includes(gateId)) {
    return { theta: Math.PI / 2 };
  }
  return undefined;
}

function getPlacement(gateData, row, totalQubits) {
  const gateWidth = Math.max(1, gateData.qubits || 1);
  const maxStart = Math.max(0, totalQubits - gateWidth);
  const startRow = Math.min(row, maxStart);
  const qubits = Array.from({ length: gateWidth }, (_, index) => startRow + index);
  return { row: startRow, extraQubits: qubits.slice(1) };
}

function buildColumnMaps(gates, alignmentMode) {
  if (alignmentMode === 'freeform') {
    const maxCol = gates.length ? Math.max(...gates.map((gate) => gate.col)) : 0;
    const visibleToSource = Array.from({ length: maxCol + 3 }, (_, index) => index);
    const sourceToVisible = new Map(visibleToSource.map((value) => [value, value]));
    return { visibleToSource, sourceToVisible };
  }

  const sortedCols = [...new Set(gates.map((gate) => gate.col))].sort((a, b) => a - b);
  const visibleToSource = sortedCols.length ? sortedCols : [0];
  const sourceToVisible = new Map(visibleToSource.map((sourceCol, visibleCol) => [sourceCol, visibleCol]));
  return { visibleToSource, sourceToVisible };
}

function getPhaseDiskMetrics(stateVector, numQubits) {
  if (!stateVector || !stateVector.length || !Number.isInteger(numQubits) || numQubits <= 0) {
    return [];
  }

  const size = stateVector.length;
  const metrics = [];

  for (let q = 0; q < numQubits; q += 1) {
    const bit = numQubits - 1 - q;
    const mask = 1 << bit;
    let rho00 = 0;
    let rho11 = 0;
    let rho01Re = 0;
    let rho01Im = 0;

    for (let i = 0; i < size; i += 1) {
      if (i & mask) continue;
      const i1 = i | mask;
      const a0 = stateVector[i] || [0, 0];
      const a1 = stateVector[i1] || [0, 0];
      rho00 += a0[0] * a0[0] + a0[1] * a0[1];
      rho11 += a1[0] * a1[0] + a1[1] * a1[1];
      rho01Re += a0[0] * a1[0] + a0[1] * a1[1];
      rho01Im += a0[1] * a1[0] - a0[0] * a1[1];
    }

    const x = 2 * rho01Re;
    const y = 2 * rho01Im;
    const z = rho00 - rho11;
    const blochMagnitude = Math.min(1, Math.sqrt(x * x + y * y + z * z));
    const probabilityOne = Math.max(0, Math.min(1, rho11));
    metrics.push({
      qubit: q,
      probabilityOne,
      phase: Math.atan2(y, x),
      purity: 0.5 * (1 + blochMagnitude * blochMagnitude),
    });
  }

  return metrics;
}

const GATE_PARAM_FIELDS = {
  U: ['theta', 'phi', 'lambda'],
  P: ['lambda'],
  Rx: ['theta'],
  Ry: ['theta'],
  Rz: ['theta'],
  RX: ['theta'],
  RY: ['theta'],
  RZ: ['theta'],
  CRx: ['theta'],
  CRy: ['theta'],
  CRz: ['theta'],
  RXX: ['theta'],
  RZZ: ['theta'],
};

const GATE_QUBIT_ROLES = {
  CX: ['Control (a)', 'Target (b)'],
  CY: ['Control (a)', 'Target (b)'],
  CZ: ['Control (a)', 'Target (b)'],
  CH: ['Control (a)', 'Target (b)'],
  CRx: ['Control (a)', 'Target (b)'],
  CRy: ['Control (a)', 'Target (b)'],
  CRz: ['Control (a)', 'Target (b)'],
  Swap: ['Qubit (a)', 'Qubit (b)'],
  SWAP: ['Qubit (a)', 'Qubit (b)'],
  RXX: ['Qubit (a)', 'Qubit (b)'],
  RZZ: ['Qubit (a)', 'Qubit (b)'],
  CCX: ['Control (a)', 'Control (b)', 'Target (c)'],
  RCCX: ['Control (a)', 'Control (b)', 'Target (c)'],
  RC3X: ['Control (a)', 'Control (b)', 'Control (c)', 'Target (d)'],
};

const ROLE_STYLE_PRESETS = {
  data: { role: 'data', color: '#1e88ff' },
  ancilla: { role: 'ancilla', color: '#18a26b' },
  measurement: { role: 'measurement', color: '#f28f34' },
};

function getLayoutCssValue(variableName, fallback) {
  if (typeof window === 'undefined') return fallback;
  const raw = window.getComputedStyle(document.documentElement).getPropertyValue(variableName);
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : fallback;
}

function formatAngle(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '0';
  const ratio = value / Math.PI;
  if (Math.abs(value) < 1e-10) return '0';
  if (Math.abs(ratio - 1) < 1e-10) return 'pi';
  if (Math.abs(ratio + 1) < 1e-10) return '-pi';
  if (Math.abs(ratio - 0.5) < 1e-10) return 'pi/2';
  if (Math.abs(ratio + 0.5) < 1e-10) return '-pi/2';
  if (Math.abs(ratio - 0.25) < 1e-10) return 'pi/4';
  if (Math.abs(ratio + 0.25) < 1e-10) return '-pi/4';
  return Number(value.toFixed(6)).toString();
}

function parseAngleInput(raw) {
  const value = String(raw ?? '').trim().toLowerCase().replace(/\u03c0/g, 'pi');
  if (!value) return { ok: false, error: 'Value cannot be empty.' };

  if (/^[+-]?\d*\.?\d+$/.test(value)) {
    const n = Number(value);
    if (Number.isFinite(n)) return { ok: true, value: n };
  }

  const sanitized = value.replace(/\s+/g, '');
  if (!/^[0-9pi+\-*/().]+$/.test(sanitized)) {
    return { ok: false, error: 'Use numbers, pi, and arithmetic operators only.' };
  }

  const expr = sanitized.replace(/pi/g, `${Math.PI}`);
  try {
    const n = Function(`"use strict"; return (${expr});`)();
    if (!Number.isFinite(n)) {
      return { ok: false, error: 'Angle expression did not evaluate to a finite number.' };
    }
    return { ok: true, value: n };
  } catch {
    return { ok: false, error: 'Unable to parse angle expression.' };
  }
}

const GATE_COLORS = {
  H: '#EFF2F9',
  CX: '#E4EBF1', CY: '#E4EBF1', CZ: '#E4EBF1', CH: '#E4EBF1',
  X: '#EFF2F9', Z: '#EFF2F9', I: '#EFF2F9',
  T: '#E8EDF5', S: '#E8EDF5', Tdg: '#E8EDF5', Sdg: '#E8EDF5', P: '#E8EDF5',
  Y: '#E8EDF5', RZ: '#E8EDF5', RXX: '#E8EDF5', RZZ: '#E8EDF5',
  Rx: '#EFF2F9', Ry: '#EFF2F9', Rz: '#EFF2F9', RX: '#EFF2F9', RY: '#EFF2F9', U: '#EFF2F9',
  CCX: '#E4EBF1', Swap: '#E4EBF1', SWAP: '#E4EBF1',
  RCCX: '#EFF2F9', RC3X: '#EFF2F9',
  Reset: '#EFF2F9',
  M: '#F5F7FC',
  Barrier: 'transparent',
};

// ── Gate type classification ─────────────────────────────────────
const CLIFFORD_GATES = new Set([
  'H', 'X', 'Y', 'Z', 'S', 'Sdg', 'I', 'CX', 'CY', 'CZ', 'CH', 'Swap', 'SWAP',
]);
const T_GATE_SET = new Set(['T', 'Tdg']);
const PHASE_GATE_SET = new Set(['P', 'U']);
const ROTATION_GATE_SET = new Set(['Rx', 'Ry', 'Rz', 'RX', 'RY', 'RZ', 'CRx', 'CRy', 'CRz']);
const MULTI_GATE_SET = new Set(['CCX', 'RCCX', 'RC3X', 'RXX', 'RZZ']);

function getGateTypeClass(gateId) {
  if (gateId === 'M') return 'gate-measurement';
  if (gateId === 'Barrier') return 'gate-barrier';
  if (gateId === 'Reset') return 'gate-reset';
  if (CLIFFORD_GATES.has(gateId)) return 'gate-clifford';
  if (T_GATE_SET.has(gateId)) return 'gate-tgate';
  if (PHASE_GATE_SET.has(gateId)) return 'gate-phase';
  if (ROTATION_GATE_SET.has(gateId)) return 'gate-rotation';
  if (MULTI_GATE_SET.has(gateId)) return 'gate-multiqubit';
  return 'gate-std';
}

function getGateDisplay(gate) {
  const id = gate.gateId;
  if (id === 'M') return { label: 'M', extraClass: 'gate-measurement' };
  if (id === 'Barrier') return { label: '|', extraClass: 'gate-barrier' };

  const labels = {
    H: 'H', X: 'X', Y: 'Y', Z: 'Z', I: 'I',
    CX: '⊕', CY: '⊕', CZ: '●',
    T: 'T', S: 'S', Tdg: 'T†', Sdg: 'S†', P: 'P',
    Rx: '√X', Ry: '√X†', Rz: 'Rz', RZ: 'RZ', RX: 'RX', RY: 'RY',
    Swap: '×', SWAP: '×', CH: 'H',
    CCX: '⊕', RCCX: '⊕', RC3X: '⊕',
    U: 'U', RXX: 'XX', RZZ: 'ZZ',
    Reset: '|0⟩',
  };
  return {
    label: labels[id] || id,
    extraClass: '',
  };
}

function isMultiQubitGate(gateId) {
  return ['CX', 'CY', 'CZ', 'CH', 'Swap', 'SWAP', 'CCX', 'RCCX', 'RC3X', 'RXX', 'RZZ', 'CRx', 'CRy', 'CRz'].includes(gateId);
}

function getControlQubits(gate) {
  if (!gate.qubits || gate.qubits.length <= 1) return [];
  const id = gate.gateId;
  if (['CX', 'CY', 'CZ', 'CH', 'CRx', 'CRy', 'CRz'].includes(id)) return [gate.qubits[0]];
  if (['CCX', 'RCCX'].includes(id)) return [gate.qubits[0], gate.qubits[1]];
  if (id === 'RC3X') return [gate.qubits[0], gate.qubits[1], gate.qubits[2]];
  return [];
}

function canEditGate(gate) {
  if (!gate) return false;
  const paramFields = GATE_PARAM_FIELDS[gate.gateId] || [];
  const qubitRoles = GATE_QUBIT_ROLES[gate.gateId] || [];
  return paramFields.length > 0 || qubitRoles.length > 0;
}

function getTargetQubit(gate) {
  if (!gate.qubits || gate.qubits.length <= 1) return gate.row;
  return gate.qubits[gate.qubits.length - 1];
}

function GateNode({ gate, selected, redundant, onClick, onContextMenu, onDoubleClick }) {
  const { label, extraClass } = getGateDisplay(gate);
  const typeClass = getGateTypeClass(gate.gateId);
  const paramHint = gate.params && Object.keys(gate.params).length
    ? ' (' + Object.entries(gate.params).map(([k, v]) => `${k}: ${formatAngle(v)}`).join(', ') + ')'
    : '';
  return (
    <div
      className={`gate-node ${typeClass} ${extraClass} ${selected ? 'selected' : ''} ${redundant ? 'redundant' : ''}`}
      onClick={e => { e.stopPropagation(); onClick(gate, e); }}
      onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onContextMenu(gate, e); }}
      onDoubleClick={e => { e.stopPropagation(); onDoubleClick(gate); }}
      title={gate.gateId + paramHint}
    >
      {label}
    </div>
  );
}

function CircuitStatsBar({ metrics, redundantPairs }) {
  return (
    <div className="circuit-stats-bar">
      <span className="stats-pill">
        <span className="stats-label">Depth</span>
        <strong>{metrics.depth}</strong>
      </span>
      <span className="stats-pill">
        <span className="stats-label">Gates</span>
        <strong>{metrics.totalGates}</strong>
      </span>
      <span className="stats-pill">
        <span className="stats-label">1Q</span>
        <strong>{metrics.singleQubit}</strong>
      </span>
      <span className="stats-pill">
        <span className="stats-label">2Q</span>
        <strong>{metrics.twoQubit}</strong>
      </span>
      <span className="stats-pill">
        <span className="stats-label">T-gates</span>
        <strong>{metrics.tGateCount ?? 0}</strong>
      </span>
      {redundantPairs > 0 && (
        <span className="stats-pill redundant-stat">
          <span className="stats-label">⚠ Redundant</span>
          <strong>{redundantPairs}</strong>
        </span>
      )}
      <div className="stats-type-legend">
        <span className="legend-item" title="Clifford gates (H, X, Y, Z, CX, Swap…)"><span className="legend-dot clifford" />Clifford</span>
        <span className="legend-item" title="Non-Clifford T-gates"><span className="legend-dot tgate" />T-gate</span>
        <span className="legend-item" title="Rotation gates (Rx, Ry, Rz, CRx…)"><span className="legend-dot rotation" />Rotation</span>
        <span className="legend-item" title="Multi-qubit entangling gates (CCX, RXX…)"><span className="legend-dot multi" />Multi-Q</span>
        <span className="legend-item" title="Measurement and reset"><span className="legend-dot measure" />Measure</span>
      </div>
    </div>
  );
}

function ConnectionLine({ fromRow, toRow, col }) {
  const cellHeight = getLayoutCssValue('--cell-h', 48);
  const cellWidth = getLayoutCssValue('--cell-w', 64);
  const wireLabelWidth = getLayoutCssValue('--wire-label-w', 124);
  const rulerHeight = getLayoutCssValue('--ruler-h', 30);
  const top = rulerHeight + Math.min(fromRow, toRow) * cellHeight + cellHeight / 2;
  const height = Math.abs(toRow - fromRow) * cellHeight;
  return (
    <div
      className="gate-connection-line"
      style={{
        top: `${top}px`,
        height: `${height}px`,
        left: `${wireLabelWidth + col * cellWidth + cellWidth / 2}px`,
      }}
    />
  );
}

function PhaseDiskNode({ metrics }) {
  const probabilityPercent = `${Math.max(0, Math.min(100, metrics.probabilityOne * 100)).toFixed(1)}%`;
  const phaseDeg = `${((metrics.phase * 180) / Math.PI).toFixed(1)}deg`;
  const purity = metrics.purity.toFixed(3);
  return (
    <div className="phase-disk-node" title={`p(|1>)=${probabilityPercent}, phase=${phaseDeg}, purity=${purity}`}>
      <div className="phase-disk-fill" style={{ height: `${Math.max(0, Math.min(100, metrics.probabilityOne * 100))}%` }} />
      <div className="phase-disk-arrow" style={{ transform: `translate(-50%, -50%) rotate(${phaseDeg})` }} />
      <div className="phase-disk-purity" style={{ transform: `translate(-50%, -50%) scale(${Math.max(0.7, Math.min(1, metrics.purity))})` }} />
    </div>
  );
}

function ControlDot() {
  return <div className="gate-control-dot" />;
}

function TargetCircle() {
  return <div className="gate-target-circle" />;
}

function WireCell({ row, col, gate, selected, redundant, keyboardFocused, onClick, onContextMenu, onDoubleClick, onDrop, children }) {
  const [dragOver, setDragOver] = useState(false);
  const handleDragOver = useCallback(e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragOver(true);
  }, []);
  const handleDragLeave = useCallback(() => setDragOver(false), []);
  const handleDrop = useCallback(e => {
    e.preventDefault();
    setDragOver(false);
    try {
      const data = JSON.parse(e.dataTransfer.getData('application/quanta-gate'));
      onDrop(data, row, col);
    } catch { }
  }, [onDrop, row, col]);

  let content = null;
  if (gate) {
    const controlQubits = getControlQubits(gate);
    const targetQubit = getTargetQubit(gate);
    if (controlQubits.includes(row)) {
      content = <ControlDot />;
    } else if (isMultiQubitGate(gate.gateId) && ['Swap', 'SWAP'].includes(gate.gateId)) {
      content = <div className="gate-swap-x" />;
    } else if (isMultiQubitGate(gate.gateId) && row === targetQubit &&
      ['CX', 'CY', 'CCX', 'RCCX', 'RC3X'].includes(gate.gateId)) {
      content = <TargetCircle />;
    } else {
      content = (
        <GateNode
          gate={gate}
          selected={selected}
          redundant={redundant}
          onClick={onClick}
          onContextMenu={onContextMenu}
          onDoubleClick={onDoubleClick}
        />
      );
    }
  }

  return (
    <div
      className={`wire-cell ${dragOver ? 'drop-over' : ''} ${keyboardFocused ? 'keyboard-focus' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <span className="wire-line" />
      {content}
      {children}
    </div>
  );
}
function ParamEditor({ gate, numQubits, onSave, onClose }) {
  const paramFields = GATE_PARAM_FIELDS[gate.gateId] || [];
  const qubitRoles = GATE_QUBIT_ROLES[gate.gateId] || [];
  const ref = useRef(null);
  const [paramInputs, setParamInputs] = useState(() => {
    const next = {};
    paramFields.forEach((field) => {
      next[field] = formatAngle(gate.params?.[field] ?? 0);
    });
    return next;
  });
  const [qubitInputs, setQubitInputs] = useState(() => [...(gate.qubits || [gate.row])]);
  const [error, setError] = useState('');

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  useEffect(() => {
    const next = {};
    paramFields.forEach((field) => {
      next[field] = formatAngle(gate.params?.[field] ?? 0);
    });
    setParamInputs(next);
    setQubitInputs([...(gate.qubits || [gate.row])]);
    setError('');
  }, [gate, gate.gateId]);

  if (paramFields.length === 0 && qubitRoles.length === 0) return null;

  const handleApply = () => {
    const nextParams = {};
    for (const field of paramFields) {
      const parsed = parseAngleInput(paramInputs[field]);
      if (!parsed.ok) {
        setError(`${field}: ${parsed.error}`);
        return;
      }
      nextParams[field] = parsed.value;
    }

    if (qubitRoles.length > 0 && new Set(qubitInputs).size !== qubitInputs.length) {
      setError('Control and target qubits must be unique.');
      return;
    }

    const result = onSave({
      params: nextParams,
      qubits: qubitRoles.length > 0 ? qubitInputs : undefined,
    });

    if (result?.ok === false) {
      setError(result.error || 'Could not apply gate changes.');
      return;
    }

    onClose();
  };

  return (
    <div className="param-editor" ref={ref}>
      <div className="param-editor-title">Edit {gate.gateId}</div>

      {paramFields.length > 0 && (
        <div className="param-editor-block">
          {paramFields.map((field) => (
            <div key={field}>
              <label>{field} (radians)</label>
              <input
                type="text"
                value={paramInputs[field] ?? ''}
                onChange={(e) => {
                  setError('');
                  setParamInputs((p) => ({ ...p, [field]: e.target.value }));
                }}
                placeholder="e.g. pi/2"
              />
            </div>
          ))}
          <div className="param-editor-hint">Supports values like 1.5708, pi/2, -pi.</div>
        </div>
      )}

      {qubitRoles.length > 0 && (
        <div className="param-editor-block">
          {qubitRoles.map((role, index) => (
            <div key={`${role}-${index}`}>
              <label>{role}</label>
              <select
                value={qubitInputs[index] ?? 0}
                onChange={(e) => {
                  const nextQubit = Number(e.target.value);
                  setError('');
                  setQubitInputs((prev) => {
                    const next = [...prev];
                    next[index] = nextQubit;
                    return next;
                  });
                }}
              >
                {Array.from({ length: numQubits }, (_, q) => (
                  <option key={`${role}-q-${q}`} value={q}>q[{q}]</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {error && <div className="param-editor-error">{error}</div>}

      <div className="param-editor-actions">
        <button className="btn btn-sm" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary btn-sm" onClick={handleApply}>Apply</button>
      </div>
    </div>
  );
}

function WireLabelEditor({
  qubit,
  index,
  totalQubits,
  readOnly,
  isEditing,
  onStartEditing,
  onCommitLabel,
  onUpdateRole,
  onToggleLock,
  onMove,
  onDragStart,
  onDragEnd,
}) {
  const [draft, setDraft] = useState(qubit.label);

  useEffect(() => {
    setDraft(qubit.label);
  }, [qubit.label]);

  if (isEditing) {
    return (
      <input
        className="wire-label-input"
        disabled={readOnly}
        value={draft}
        autoFocus
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onCommitLabel(index, draft)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onCommitLabel(index, draft);
          if (event.key === 'Escape') onCommitLabel(index, qubit.label);
        }}
      />
    );
  }

  return (
    <div className="wire-label-stack">
      <button type="button" className="wire-label-main" onDoubleClick={() => onStartEditing(index)} title={qubit.label} disabled={readOnly}>
        {qubit.label}
      </button>
      <div className="wire-meta-row">
        <button
          type="button"
          className="wire-icon-btn wire-drag-handle"
          draggable
          disabled={readOnly}
          onDragStart={(event) => onDragStart(index, event)}
          onDragEnd={onDragEnd}
          title="Drag to reorder wire"
          aria-label={`Drag to reorder ${qubit.label}`}
        >
          <Icon name="menu" size={11} />
        </button>
        <select
          className="wire-role-select"
          value={qubit.role || 'data'}
          disabled={readOnly}
          onChange={(event) => {
            const selectedRole = event.target.value;
            onUpdateRole(index, ROLE_STYLE_PRESETS[selectedRole] || { role: selectedRole });
          }}
        >
          <option value="data">data</option>
          <option value="ancilla">ancilla</option>
          <option value="measurement">measure</option>
        </select>
        <label className="wire-color-picker" title="Choose wire color">
          <span className="visually-hidden">Choose color for {qubit.label}</span>
          <input
            type="color"
            value={qubit.color || '#4589ff'}
            disabled={readOnly}
            onChange={(event) => onUpdateRole(index, { color: event.target.value })}
          />
        </label>
        <button type="button" className="wire-icon-btn" onClick={() => onToggleLock(index)} title={qubit.locked ? 'Unlock wire' : 'Lock wire'} disabled={readOnly}>
          <Icon name={qubit.locked ? 'lock' : 'unlock'} size={12} />
        </button>
        <button type="button" className="wire-icon-btn" onClick={() => onMove(index, -1)} disabled={readOnly || index === 0} title="Move wire up">
          <Icon name="arrowUp" size={12} />
        </button>
        <button type="button" className="wire-icon-btn" onClick={() => onMove(index, 1)} disabled={readOnly || index >= totalQubits - 1} title="Move wire down">
          <Icon name="arrowDown" size={12} />
        </button>
      </div>
    </div>
  );
}

function ContextMenuItemGroup({ x, y, gate, onClose, onDelete, onDuplicate, onEditParams, onPreviewMatrix, onPreviewBloch, onConvertControlled, onDecompose, onUngroup }) {
  const editable = canEditGate(gate);
  return (
    <ContextMenu
      x={x}
      y={y}
      canEditParams={editable}
      isCustomGate={Boolean(gate?.customOpId)}
      onClose={onClose}
      onDelete={onDelete}
      onDuplicate={onDuplicate}
      onEditParams={() => {
        if (!editable) return;
        onEditParams();
      }}
      onPreviewMatrix={onPreviewMatrix}
      onPreviewBloch={onPreviewBloch}
      onConvertControlled={onConvertControlled}
      onDecompose={onDecompose}
      onUngroup={onUngroup}
    />
  );
}

function ContextMenu({ x, y, canEditParams, isCustomGate, onClose, onDelete, onDuplicate, onEditParams, onPreviewMatrix, onPreviewBloch, onConvertControlled, onDecompose, onUngroup }) {
  const ref = useRef(null);

  useEffect(() => {
    const handler = e => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div className="context-menu" style={{ left: x, top: y }} ref={ref}>
      <button className="context-menu-item" onClick={onEditParams} disabled={!canEditParams}>
        Edit Parameters <span className="context-menu-shortcut">Dbl-click</span>
      </button>
      <button className="context-menu-item" onClick={onPreviewMatrix}>
        Show Matrix Representation
      </button>
      <button className="context-menu-item" onClick={onPreviewBloch}>
        Show Bloch Sphere Effect
      </button>
      <button className="context-menu-item" onClick={onConvertControlled}>
        Convert to Controlled Version
      </button>
      <button className="context-menu-item" onClick={onDecompose}>
        Decompose into Native Gates
      </button>
      <button className="context-menu-item" onClick={onDuplicate}>
        Duplicate
      </button>
      {isCustomGate && (
        <button className="context-menu-item" onClick={onUngroup}>
          Ungroup custom operation
        </button>
      )}
      <div className="context-menu-sep" />
      <button className="context-menu-item" onClick={onDelete}>
        Delete <span className="context-menu-shortcut">Del</span>
      </button>
    </div>
  );
}

export default function CircuitCanvas() {
  const numQubits = useCircuitStore(s => s.numQubits);
  const qubits = useCircuitStore(s => s.qubits);
  const gates = useCircuitStore(s => s.gates);
  const numCols = useCircuitStore(s => s.numCols);
  const favoriteGateIds = useCircuitStore(s => s.favoriteGateIds);
  const recentGateIds = useCircuitStore(s => s.recentGateIds);
  const circuitNotes = useCircuitStore(s => s.circuitNotes);
  const bookmarks = useCircuitStore(s => s.bookmarks);
  const selectedGateIds = useCircuitStore(s => s.selectedGateIds);
  const addGate = useCircuitStore(s => s.addGate);
  const removeGate = useCircuitStore(s => s.removeGate);
  const selectGate = useCircuitStore(s => s.selectGate);
  const clearSelection = useCircuitStore(s => s.clearSelection);
  const deleteSelected = useCircuitStore(s => s.deleteSelected);
  const copySelected = useCircuitStore(s => s.copySelected);
  const paste = useCircuitStore(s => s.paste);
  const addQubit = useCircuitStore(s => s.addQubit);
  const removeQubit = useCircuitStore(s => s.removeQubit);
  const numClassical = useCircuitStore(s => s.numClassical);
  const updateGateConfiguration = useCircuitStore(s => s.updateGateConfiguration);
  const updateQubit = useCircuitStore(s => s.updateQubit);
  const moveQubit = useCircuitStore(s => s.moveQubit);
  const addCircuitNote = useCircuitStore(s => s.addCircuitNote);
  const removeCircuitNote = useCircuitStore(s => s.removeCircuitNote);
  const addBookmark = useCircuitStore(s => s.addBookmark);
  const removeBookmark = useCircuitStore(s => s.removeBookmark);
  const customOperations = useCircuitStore(s => s.customOperations);
  const groupSelectedGates = useCircuitStore(s => s.groupSelectedGates);
  const ungroupGate = useCircuitStore(s => s.ungroupGate);
  const getExpandedOps = useCircuitStore(s => s.getExpandedOps);
  const loadCircuit = useCircuitStore(s => s.loadCircuit);
  const undo = useCircuitStore(s => s.undo);
  const redo = useCircuitStore(s => s.redo);
  const circuitZoom = useUIStore(s => s.circuitZoom);
  const selectAllGates = useCircuitStore(s => s.selectAllGates);

  const alignmentMode = useUIStore(s => s.alignmentMode);
  const setAlignmentMode = useUIStore(s => s.setAlignmentMode);
  const inspectMode = useUIStore(s => s.inspectMode);
  const toggleInspectMode = useUIStore(s => s.toggleInspectMode);
  const inspectSelectionGateIds = useUIStore(s => s.inspectSelectionGateIds);
  const toggleInspectSelectionGateId = useUIStore(s => s.toggleInspectSelectionGateId);
  const clearInspectSelection = useUIStore(s => s.clearInspectSelection);
  const showPhaseDisks = useUIStore(s => s.showPhaseDisks);
  const toggleShowPhaseDisks = useUIStore(s => s.toggleShowPhaseDisks);
  const inspectGate = useUIStore(s => s.inspectGate);
  const clearInspection = useUIStore(s => s.clearInspection);
  const showGatePanel = useUIStore(s => s.showGatePanel);
  const showAIPanel = useUIStore(s => s.showAIPanel);
  const togglePanel = useUIStore(s => s.togglePanel);
  const setBottomPanelTab = useUIStore(s => s.setBottomPanelTab);
  const setShowBottomPanels = useUIStore(s => s.setShowBottomPanels);
  const setActiveViz = useUIStore(s => s.setActiveViz);

  const [contextMenu, setContextMenu] = useState(null);
  const [editingGate, setEditingGate] = useState(null);
  const [canvasNotice, setCanvasNotice] = useState(null);
  const [previewCard, setPreviewCard] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [activeColumn, setActiveColumn] = useState(0);
  const [editingQubitIndex, setEditingQubitIndex] = useState(null);
  const [draggedWireIndex, setDraggedWireIndex] = useState(null);
  const [wireDropIndex, setWireDropIndex] = useState(null);


  const [keyboardFocus, setKeyboardFocus] = useState(null); // { row, col }
  const [lasso, setLasso] = useState(null); // { x0,y0,x1,y1 }
  const circuitGridRef = useRef(null);

  const { visibleToSource, sourceToVisible } = useMemo(() => buildColumnMaps(gates, alignmentMode), [alignmentMode, gates]);

  const analysis = analyzeCircuit({ numQubits, qubits, gates });
  // Pre-compute redundant gate ids for inline highlighting
  const redundantGateIds = new Set(
    analysis.suggestions
      .filter(s => s.type === 'cancel_pair')
      .flatMap(s => s.gateIds)
  );
  const redundantPairCount = analysis.suggestions.filter(s => s.type === 'cancel_pair').length;

  const simulationStateVector = useSimulationStore(s => s.stateVector);
  const simulationHistory = useSimulationStore(s => s.stateHistory);
  const simulationDebugStep = useSimulationStore(s => s.debugStep);

  const expandedOps = useMemo(() => getExpandedOps(), [gates, customOperations, getExpandedOps]);

  const phaseDiskStateVector = useMemo(() => {
    if (!showPhaseDisks || numQubits > 15) return null;
    if (simulationDebugStep >= 0 && simulationHistory?.[simulationDebugStep]?.stateVector) {
      return simulationHistory[simulationDebugStep].stateVector;
    }

    if (!simulationHistory?.length) return simulationStateVector;

    const targetSourceCol = activeColumn;
    let stepIndex = 0;
    for (let i = 0; i < expandedOps.length; i += 1) {
      if (expandedOps[i].col <= targetSourceCol) {
        stepIndex = i + 1;
      } else {
        break;
      }
    }

    return simulationHistory?.[stepIndex]?.stateVector || simulationStateVector;
  }, [activeColumn, expandedOps, numQubits, showPhaseDisks, simulationDebugStep, simulationHistory, simulationStateVector]);

  const phaseDiskMetricsByQubit = useMemo(() => {
    const metrics = getPhaseDiskMetrics(phaseDiskStateVector, numQubits);
    const map = new Map();
    metrics.forEach((entry) => map.set(entry.qubit, entry));
    return map;
  }, [numQubits, phaseDiskStateVector]);

  useEffect(() => {
    if (inspectMode && alignmentMode === 'freeform') {
      setAlignmentMode('left');
    }
  }, [alignmentMode, inspectMode, setAlignmentMode]);

  // Build a lookup: (row, col) => gate
  const cellGateMap = {};
  gates.forEach(gate => {
    const visibleCol = sourceToVisible.get(gate.col) ?? gate.col;
    const key = `${gate.row}-${visibleCol}`;
    cellGateMap[key] = gate;
    // Also mark multi-qubit gate cells
    if (gate.qubits && gate.qubits.length > 1) {
      gate.qubits.forEach(q => {
        cellGateMap[`${q}-${visibleCol}`] = gate;
      });
    }
  });

  const handleDrop = useCallback((gateData, row, col) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before editing the circuit.' });
      return;
    }
    const sourceCol = alignmentMode === 'freeform' ? col : (visibleToSource[col] ?? col);
    const { row: placedRow, extraQubits } = getPlacement(gateData, row, useCircuitStore.getState().numQubits);
    const gateId = addGate(
      gateData.gateId,
      placedRow,
      sourceCol,
      gateData.hasParam ? getDefaultGateParams(gateData.gateId) : undefined,
      extraQubits,
    );
    if (!gateId) {
      setCanvasNotice({ type: 'error', message: 'One or more target wires are locked.' });
      return;
    }
    setActiveColumn(sourceCol);
  }, [addGate, alignmentMode, inspectMode, visibleToSource]);

  const handleGateClick = useCallback((gate, e) => {
    if (inspectMode) {
      toggleInspectSelectionGateId(gate.id);
      inspectGate(gate);
      return;
    }
    selectGate(gate.id, e.ctrlKey || e.metaKey);
  }, [inspectGate, inspectMode, selectGate, toggleInspectSelectionGateId]);

  const handleGateContextMenu = useCallback((gate, e) => {
    setActiveColumn(gate.col);
    const menuWidth = 280;
    const menuHeight = 280;
    const x = Math.max(8, Math.min(e.clientX, window.innerWidth - menuWidth));
    const y = Math.max(8, Math.min(e.clientY, window.innerHeight - menuHeight));
    setContextMenu({ x, y, gate });
  }, []);

  const handleGateDoubleClick = useCallback((gate) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only. Disable it to edit operations.' });
      return;
    }
    if (!canEditGate(gate)) {
      setCanvasNotice({ type: 'error', message: `${gate.gateId} has no editable parameters in this build.` });
      return;
    }
    setEditingGate(gate);
  }, [inspectMode]);

  const handleWireDragStart = useCallback((index, event) => {
    setDraggedWireIndex(index);
    setWireDropIndex(index);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }, []);

  const handleWireDragOver = useCallback((index, event) => {
    if (draggedWireIndex === null) return;
    event.preventDefault();
    setWireDropIndex(index);
  }, [draggedWireIndex]);

  const handleWireDrop = useCallback((index, event) => {
    event.preventDefault();
    const source = draggedWireIndex ?? Number(event.dataTransfer.getData('text/plain'));
    if (Number.isInteger(source) && source >= 0 && source < numQubits && source !== index) {
      moveQubit(source, index);
      setCanvasNotice({ type: 'success', message: `Moved ${qubits[source]?.label || `q[${source}]`} to row ${index + 1}.` });
    }
    setDraggedWireIndex(null);
    setWireDropIndex(null);
  }, [draggedWireIndex, moveQubit, numQubits, qubits]);

  const handleWireDragEnd = useCallback(() => {
    setDraggedWireIndex(null);
    setWireDropIndex(null);
  }, []);

  const handleParamSave = useCallback((update) => {
    if (editingGate) {
      const result = updateGateConfiguration(editingGate.id, update);
      if (result.ok) {
        setEditingGate(null);
      }
      return result;
    }
    return { ok: false, error: 'Gate no longer exists.' };
  }, [editingGate, updateGateConfiguration]);

  const handleDeleteQubitLine = useCallback((row) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before editing qubit registers.' });
      return;
    }
    const label = qubits[row]?.label || `q[${row}]`;
    if (numQubits <= 1) {
      setCanvasNotice({ type: 'error', message: 'Cannot delete the last remaining qubit line.' });
      return;
    }

    const hasGate = gates.some((gate) => gate.qubits.includes(row));
    if (hasGate) {
      setCanvasNotice({
        type: 'error',
        message: `${label} still has gates. Remove those gates first, then delete the line.`,
      });
      return;
    }

    removeQubit(row);
    setCanvasNotice({ type: 'success', message: `${label} deleted.` });
  }, [gates, inspectMode, numQubits, qubits, removeQubit]);

  useEffect(() => {
    if (!canvasNotice) return undefined;
    const timeout = window.setTimeout(() => setCanvasNotice(null), 2600);
    return () => window.clearTimeout(timeout);
  }, [canvasNotice]);

  const handleCanvasClick = useCallback(() => {
    clearSelection();
    clearInspectSelection();
    clearInspection();
    setContextMenu(null);
  }, [clearInspectSelection, clearInspection, clearSelection]);

  const applyCircuitMutation = useCallback((nextGates) => {
    loadCircuit({
      numQubits,
      numClassical,
      gates: nextGates,
      qubits,
      favoriteGateIds,
      recentGateIds,
      circuitNotes,
      bookmarks,
    });
  }, [bookmarks, circuitNotes, favoriteGateIds, loadCircuit, numClassical, numQubits, qubits, recentGateIds]);

  const handleApplySuggestion = useCallback((suggestion) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
      return;
    }
    const nextCircuit = applySuggestionToCircuit({
      numQubits,
      numClassical,
      gates,
      qubits,
      favoriteGateIds,
      recentGateIds,
      circuitNotes,
      bookmarks,
    }, suggestion);
    loadCircuit(nextCircuit);
    setCanvasNotice({ type: 'success', message: suggestion.label });
  }, [bookmarks, circuitNotes, favoriteGateIds, gates, inspectMode, loadCircuit, numClassical, numQubits, qubits, recentGateIds]);

  const handleCommitQubitLabel = useCallback((index, label) => {
    updateQubit(index, { label: String(label || '').trim() || qubits[index]?.label || `q[${index}]` });
    setEditingQubitIndex(null);
  }, [qubits, updateQubit]);

  const handleAddNote = useCallback(() => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before editing circuit notes.' });
      return;
    }
    const noteId = addCircuitNote(activeColumn, noteDraft);
    if (!noteId) return;
    setNoteDraft('');
    setCanvasNotice({ type: 'success', message: `Added note on column ${activeColumn}.` });
  }, [activeColumn, addCircuitNote, inspectMode, noteDraft]);

  const handleToggleBookmark = useCallback((col) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before editing bookmarks.' });
      return;
    }
    const existing = bookmarks.find((bookmark) => bookmark.col === col);
    if (existing) {
      removeBookmark(existing.id);
      return;
    }
    addBookmark(col, `Step ${col}`);
  }, [addBookmark, bookmarks, inspectMode, removeBookmark]);

  const handlePreviewMatrix = useCallback((gate) => {
    setPreviewCard(getGateMatrixPreview(gate.gateId, gate.params));
  }, []);

  const handlePreviewBloch = useCallback((gate) => {
    setShowBottomPanels(true);
    setBottomPanelTab('sphere');
    setActiveViz('bloch');
    setPreviewCard({ title: `${gate.gateId} state effect`, lines: [describeBlochEffect(gate)] });
  }, [setActiveViz, setBottomPanelTab, setShowBottomPanels]);

  const handleConvertControlled = useCallback((gate) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
      return;
    }
    const result = getControlledVariant(gate, numQubits);
    if (!result.ok) {
      setCanvasNotice({ type: 'error', message: result.error });
      return;
    }
    const nextGates = gates.map((entry) => (
      entry.id === gate.id
        ? { ...entry, gateId: result.gateId, row: result.qubits[0], qubits: result.qubits, params: result.params }
        : entry
    ));
    applyCircuitMutation(nextGates);
    setCanvasNotice({ type: 'success', message: `${gate.gateId} converted to ${result.gateId}.` });
  }, [applyCircuitMutation, gates, inspectMode, numQubits]);

  const handleDecompose = useCallback((gate) => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
      return;
    }
    const result = decomposeGate(gate);
    if (!result.ok) {
      setCanvasNotice({ type: 'error', message: result.error });
      return;
    }

    const remaining = gates.filter((entry) => entry.id !== gate.id);
    const additions = result.gates.map((entry) => ({
      gateId: entry.gateId,
      row: entry.row,
      col: gate.col + entry.colOffset,
      qubits: entry.qubits,
      params: entry.params || {},
    }));
    applyCircuitMutation([...remaining, ...additions]);
    setCanvasNotice({ type: 'success', message: result.label });
  }, [applyCircuitMutation, gates, inspectMode]);

  const handleGroupSelected = useCallback(() => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before creating custom operations.' });
      return;
    }
    const result = groupSelectedGates();
    if (!result.ok) {
      setCanvasNotice({ type: 'error', message: result.error });
      return;
    }
    setCanvasNotice({ type: 'success', message: `Created ${result.customOperation.name}.` });
  }, [groupSelectedGates, inspectMode]);

  const handleUngroupSelected = useCallback(() => {
    if (inspectMode) {
      setCanvasNotice({ type: 'error', message: 'Turn off Inspect mode before ungrouping operations.' });
      return;
    }
    if (selectedGateIds.length !== 1) {
      setCanvasNotice({ type: 'error', message: 'Select exactly one custom operation to ungroup.' });
      return;
    }
    const result = ungroupGate(selectedGateIds[0]);
    if (!result.ok) {
      setCanvasNotice({ type: 'error', message: result.error });
      return;
    }
    setCanvasNotice({ type: 'success', message: 'Ungrouped operation into constituent gates.' });
  }, [inspectMode, selectedGateIds, ungroupGate]);

  const handleGridMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    const rect = circuitGridRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x0 = e.clientX - rect.left;
    const y0 = e.clientY - rect.top;
    setLasso({ x0, y0, x1: x0, y1: y0 });
  }, []);

  const handleGridMouseMove = useCallback((e) => {
    if (!lasso) return;
    const rect = circuitGridRef.current?.getBoundingClientRect();
    if (!rect) return;
    setLasso((current) => (current ? {
      ...current,
      x1: e.clientX - rect.left,
      y1: e.clientY - rect.top,
    } : null));
  }, [lasso]);

  const handleGridMouseUp = useCallback(() => {
    if (!lasso) return;
    const { x0, y0, x1, y1 } = lasso;
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const dragDist = Math.abs(x1 - x0) + Math.abs(y1 - y0);

    if (dragDist > 8) {
      const cellW = getLayoutCssValue('--cell-w', 40);
      const cellH = getLayoutCssValue('--cell-h', 40);
      const labelW = getLayoutCssValue('--wire-label-w', 124);
      const rulerH = getLayoutCssValue('--ruler-h', 30);
      const selectedIds = gates
        .filter((gate) => {
          const visibleCol = alignmentMode === 'freeform'
            ? gate.col
            : (sourceToVisible.get(gate.col) ?? gate.col);
          const gx = labelW + visibleCol * cellW + cellW / 2;
          const gy = rulerH + gate.row * cellH + cellH / 2;
          return gx >= minX && gx <= maxX && gy >= minY && gy <= maxY;
        })
        .map((gate) => gate.id);

      useCircuitStore.getState().setSelectedGateIds(selectedIds);
    }

    setLasso(null);
  }, [alignmentMode, gates, lasso, sourceToVisible]);

  // Keyboard shortcuts & navigation
  useEffect(() => {
    const LETTER_GATE_MAP = {
      h: 'H', x: 'X', y: 'Y', z: 'Z', t: 'T', s: 'S', m: 'M', b: 'Barrier',
    };
    const handler = (e) => {
      // Don't intercept when an input/select/textarea is focused
      const tag = document.activeElement?.tagName?.toUpperCase();
      const editActive = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag);

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!editActive && selectedGateIds.length > 0 && !inspectMode) {
          e.preventDefault();
          deleteSelected();
          return;
        }
      }
      if (e.key === 'Escape') {
        setKeyboardFocus(null);
        setLasso(null);
      }
      if (e.ctrlKey && e.key === 'z') { e.preventDefault(); undo(); return; }
      if (e.ctrlKey && e.key === 'y') { e.preventDefault(); redo(); return; }
      if (e.ctrlKey && e.key.toLowerCase() === 'a') {
        e.preventDefault(); selectAllGates(); return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        if (selectedGateIds.length > 0) { e.preventDefault(); copySelected(); }
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'v') {
        if (inspectMode) return;
        e.preventDefault(); paste(1); return;
      }

      // Arrow key navigation (only when not editing text)
      if (!editActive && keyboardFocus) {
        const { numQubits: nq } = useCircuitStore.getState();
        const totalC = Math.max(visibleToSource.length + 2, 8);
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setKeyboardFocus(f => ({ ...f, col: Math.min(f.col + 1, totalC - 1) }));
          return;
        }
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setKeyboardFocus(f => ({ ...f, col: Math.max(f.col - 1, 0) }));
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setKeyboardFocus(f => ({ ...f, row: Math.min(f.row + 1, nq - 1) }));
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setKeyboardFocus(f => ({ ...f, row: Math.max(f.row - 1, 0) }));
          return;
        }
        if (e.key === 'Enter') {
          const sourceCol = alignmentMode === 'freeform'
            ? keyboardFocus.col
            : (visibleToSource[keyboardFocus.col] ?? keyboardFocus.col);
          const g = useCircuitStore.getState().gates.find((gx) => (
            gx.col === sourceCol && (gx.qubits || [gx.row]).includes(keyboardFocus.row)
          ));
          if (g && canEditGate(g)) { setEditingGate(g); }
          return;
        }
        // Letter shortcuts to place gates at focused cell
        const gId = LETTER_GATE_MAP[e.key.toLowerCase()];
        if (gId && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (inspectMode) return;
          e.preventDefault();
          const sourceCol = alignmentMode === 'freeform' ? keyboardFocus.col : (visibleToSource[keyboardFocus.col] ?? keyboardFocus.col);
          addGate(gId, keyboardFocus.row, sourceCol);
          setKeyboardFocus(f => ({ ...f, col: Math.min(f.col + 1, Math.max(visibleToSource.length + 2, 8) - 1) }));
          return;
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [addGate, alignmentMode, copySelected, deleteSelected, inspectMode, keyboardFocus, paste, redo, selectAllGates, selectedGateIds, undo, visibleToSource]);

  const totalCols = Math.max(visibleToSource.length + 2, 8);

  // Collect multi-qubit connections for rendering
  const connections = [];
  gates.forEach(gate => {
    if (gate.qubits && gate.qubits.length > 1) {
      const minQ = Math.min(...gate.qubits);
      const maxQ = Math.max(...gate.qubits);
      const visibleCol = sourceToVisible.get(gate.col) ?? gate.col;
      connections.push({ col: visibleCol, fromRow: minQ, toRow: maxQ });
    }
  });

  return (
    <section className="circuit-panel" onClick={handleCanvasClick}>
      <div className="circuit-toolbar">
        {!showGatePanel && (
          <button
            type="button"
            className="circuit-restore-btn"
            onClick={() => togglePanel('showGatePanel')}
            title="Show operations panel (Alt+1)"
            aria-label="Show operations panel"
          >
            Operations
          </button>
        )}
        <button className="circuit-tool-btn" onClick={undo} title="Undo (Ctrl+Z)"><Icon name="undo" size={15} /></button>
        <button className="circuit-tool-btn" onClick={redo} title="Redo (Ctrl+Y)"><Icon name="redo" size={15} /></button>
        <div className="circuit-tool-sep" />
        <button className="circuit-tool-btn" onClick={deleteSelected} title="Delete selected" disabled={inspectMode}><Icon name="trash" size={15} /></button>
        <button className="circuit-tool-btn" onClick={handleGroupSelected} title="Group selected operations" disabled={inspectMode || selectedGateIds.length < 2}><Icon name="branch" size={14} /></button>
        <button className="circuit-tool-btn" onClick={handleUngroupSelected} title="Ungroup selected custom operation" disabled={inspectMode || selectedGateIds.length !== 1}><Icon name="panelExpand" size={14} /></button>
        <div className="spacer" />
        <div className="canvas-note-row">
          <button type="button" className="circuit-tool-btn" onClick={() => handleToggleBookmark(activeColumn)} title="Toggle bookmark on selected column">
            <Icon name="bookmark" size={14} />
          </button>
          <input
            className="canvas-note-input"
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder={`Add note at column ${activeColumn}`}
          />
          <button type="button" className="circuit-tool-btn" onClick={handleAddNote} disabled={!noteDraft.trim()} title="Add circuit note">
            <Icon name="note" size={14} />
          </button>
        </div>
        <div className="alignment-select-wrap">
          <select
            className="alignment-select"
            value={alignmentMode}
            onChange={(e) => setAlignmentMode(e.target.value)}
          >
            <option value="freeform">Freeform alignment</option>
            <option value="left">Left alignment</option>
            <option value="layers">Layers alignment</option>
          </select>
        </div>
        <button
          className={`inspect-toggle ${showPhaseDisks ? 'active' : ''}`}
          onClick={toggleShowPhaseDisks}
          title="Toggle phase disks"
        >
          <div className="toggle-track"><div className="toggle-thumb" /></div>
          <span>Phase disks</span>
        </button>
        <button
          className={`inspect-toggle ${inspectMode ? 'active' : ''}`}
          onClick={() => {
            toggleInspectMode();
            if (inspectMode) clearInspectSelection();
          }}
          title="Inspect mode"
        >
          <div className="toggle-track"><div className="toggle-thumb" /></div>
          <span>Inspect</span>
        </button>
        {!showAIPanel && (
          <button
            type="button"
            className="circuit-restore-btn"
            onClick={() => togglePanel('showAIPanel')}
            title="Show AI assistant panel (Alt+3)"
            aria-label="Show AI assistant panel"
          >
            AI Assistant
          </button>
        )}
      </div>

      {analysis.suggestions.length > 0 && (
        <div className="circuit-smart-strip">
          {analysis.suggestions.slice(0, 3).map((suggestion) => (
            <button key={suggestion.id} type="button" className="circuit-suggestion-chip" onClick={() => handleApplySuggestion(suggestion)}>
              {suggestion.label}
            </button>
          ))}
        </div>
      )}

      <CircuitStatsBar metrics={analysis.metrics} redundantPairs={redundantPairCount} />

      {canvasNotice && (
        <div className={`circuit-inline-message ${canvasNotice.type}`}>
          {canvasNotice.message}
        </div>
      )}

      {showPhaseDisks && numQubits > 15 && (
        <div className="circuit-inline-message error">
          Phase disk timeline supports up to 15 qubits. Current circuit has {numQubits} qubits.
        </div>
      )}

      {previewCard && (
        <div className="circuit-preview-card">
          <div className="circuit-preview-header">
            <strong>{previewCard.title}</strong>
            <button type="button" className="panel-icon-btn" onClick={() => setPreviewCard(null)}>
              <Icon name="panelMin" size={12} />
            </button>
          </div>
          <div className="circuit-preview-body">
            {previewCard.lines.map((line, index) => (
              <div key={`${previewCard.title}-${index}`} className="circuit-preview-line">{line}</div>
            ))}
          </div>
        </div>
      )}

      <div
        className="circuit-area"
        style={{ transform: `scale(${circuitZoom})`, transformOrigin: 'top left' }}
        tabIndex={0}
      >
        <div
          className="circuit-grid"
          style={{ position: 'relative' }}
          ref={circuitGridRef}
          onMouseDown={handleGridMouseDown}
          onMouseMove={handleGridMouseMove}
          onMouseUp={handleGridMouseUp}
          onMouseLeave={handleGridMouseUp}
        >
          <div className="circuit-ruler-row">
            <div className="wire-label ruler-label">Step</div>
            <div className="wire-cells circuit-ruler-cells">
              {Array.from({ length: totalCols }, (_, col) => {
                const sourceCol = alignmentMode === 'freeform' ? col : (visibleToSource[col] ?? col);
                const hasBookmark = bookmarks.some((bookmark) => bookmark.col === sourceCol);
                const notes = circuitNotes.filter((note) => note.col === sourceCol);
                return (
                  <button
                    key={`ruler-${col}`}
                    type="button"
                    className={`circuit-ruler-cell ${activeColumn === sourceCol ? 'active' : ''} ${hasBookmark ? 'bookmarked' : ''} ${alignmentMode === 'layers' ? 'layered' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setActiveColumn(sourceCol);
                    }}
                    title={notes[0]?.text || `Column ${sourceCol}`}
                  >
                    <span>{sourceCol}</span>
                    {hasBookmark && <Icon name="bookmark" size={10} />}
                    {notes.length > 0 && <span className="ruler-note-dot" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Connection lines for multi-qubit gates */}
          {connections.map((c, i) => (
            <ConnectionLine key={i} fromRow={c.fromRow} toRow={c.toRow} col={c.col} />
          ))}

          {Array.from({ length: numQubits }, (_, row) => (
            <div key={row} className={`circuit-row ${wireDropIndex === row && draggedWireIndex !== null && draggedWireIndex !== row ? 'wire-drop-target' : ''}`}>
              <div
                className={`wire-label role-${qubits[row]?.role || 'data'}`}
                title={qubits[row]?.label}
                style={{ '--wire-accent': qubits[row]?.color || undefined }}
                onDragOver={(event) => handleWireDragOver(row, event)}
                onDrop={(event) => handleWireDrop(row, event)}
              >
                <WireLabelEditor
                  qubit={qubits[row]}
                  totalQubits={numQubits}
                  readOnly={inspectMode}
                  isEditing={editingQubitIndex === row}
                  onStartEditing={setEditingQubitIndex}
                  onCommitLabel={handleCommitQubitLabel}
                  onUpdateRole={(index, patch) => updateQubit(index, patch)}
                  onToggleLock={(index) => updateQubit(index, { locked: !qubits[index].locked })}
                  onMove={(index, delta) => moveQubit(index, Math.max(0, Math.min(numQubits - 1, index + delta)))}
                  onDragStart={handleWireDragStart}
                  onDragEnd={handleWireDragEnd}
                />
              </div>
              <div className="wire-cells">
                {Array.from({ length: totalCols }, (_, col) => {
                  const gate = cellGateMap[`${row}-${col}`];
                  const sourceCol = alignmentMode === 'freeform' ? col : (visibleToSource[col] ?? col);
                  const showPhaseDiskOnCell = showPhaseDisks && numQubits <= 15 && sourceCol === activeColumn;
                  return (
                    <WireCell
                      key={col}
                      row={row}
                      col={col}
                      gate={gate}
                      selected={gate && (selectedGateIds.includes(gate.id) || (inspectMode && inspectSelectionGateIds.includes(gate.id)))}
                      redundant={Boolean(gate && redundantGateIds.has(gate.id))}
                      keyboardFocused={Boolean(keyboardFocus && keyboardFocus.row === row && keyboardFocus.col === col)}
                      onClick={handleGateClick}
                      onContextMenu={handleGateContextMenu}
                      onDoubleClick={handleGateDoubleClick}
                      onDrop={handleDrop}
                    >
                      {showPhaseDiskOnCell && phaseDiskMetricsByQubit.get(row) && (
                        <PhaseDiskNode metrics={phaseDiskMetricsByQubit.get(row)} />
                      )}
                    </WireCell>
                  );
                })}
              </div>
              <button
                type="button"
                className="wire-end-circle"
                title={`Delete ${qubits[row]?.label || `q[${row}]`} line`}
                aria-label={`Delete ${qubits[row]?.label || `q[${row}]`} line`}
                onClick={(event) => {
                  event.stopPropagation();
                  handleDeleteQubitLine(row);
                }}
              />
            </div>
          ))}

          <div className="circuit-row classical-row">
            <div className="wire-label">c{numClassical}</div>
            <div className="wire-cells">
              {Array.from({ length: totalCols }, (_, col) => (
                <div key={`classical-${col}`} className="wire-cell classical-cell">
                  <span className="wire-line classical" />
                </div>
              ))}
            </div>
          </div>

          <div className="add-qubit-row">
            <button className="add-qubit-btn" onClick={addQubit} disabled={inspectMode}>
              + Add qubit
            </button>
            {circuitNotes.length > 0 && (
              <div className="circuit-note-summary">
                {circuitNotes.slice(0, 3).map((note) => (
                  <button key={note.id} type="button" className="circuit-note-chip" onClick={() => setActiveColumn(note.col)} title={note.text}>
                    c{note.col}: {note.text}
                  </button>
                ))}
              </div>
            )}
          </div>

          {lasso && (
            <div
              className="lasso-overlay"
              style={{
                left: Math.min(lasso.x0, lasso.x1),
                top: Math.min(lasso.y0, lasso.y1),
                width: Math.abs(lasso.x1 - lasso.x0),
                height: Math.abs(lasso.y1 - lasso.y0),
              }}
            />
          )}
        </div>
      </div>

      {editingGate && (
        <ParamEditor
          gate={editingGate}
          numQubits={numQubits}
          onSave={handleParamSave}
          onClose={() => setEditingGate(null)}
        />
      )}

      {contextMenu && (
        <ContextMenuItemGroup
          x={contextMenu.x}
          y={contextMenu.y}
          gate={contextMenu.gate}
          onClose={() => setContextMenu(null)}
          onDelete={() => {
            if (inspectMode) {
              setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
              setContextMenu(null);
              return;
            }
            removeGate(contextMenu.gate.id);
            setContextMenu(null);
          }}
          onDuplicate={() => {
            if (inspectMode) {
              setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
              setContextMenu(null);
              return;
            }
            addGate(
              contextMenu.gate.gateId,
              contextMenu.gate.row,
              contextMenu.gate.col + 1,
              contextMenu.gate.params,
              contextMenu.gate.qubits.slice(1),
            );
            setContextMenu(null);
          }}
          onEditParams={() => {
            if (inspectMode) {
              setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
              setContextMenu(null);
              return;
            }
            if (!canEditGate(contextMenu.gate)) {
              setCanvasNotice({ type: 'error', message: `${contextMenu.gate.gateId} has no editable parameters in this build.` });
              setContextMenu(null);
              return;
            }
            setEditingGate(contextMenu.gate);
            setContextMenu(null);
          }}
          onPreviewMatrix={() => { handlePreviewMatrix(contextMenu.gate); setContextMenu(null); }}
          onPreviewBloch={() => { handlePreviewBloch(contextMenu.gate); setContextMenu(null); }}
          onConvertControlled={() => { handleConvertControlled(contextMenu.gate); setContextMenu(null); }}
          onDecompose={() => { handleDecompose(contextMenu.gate); setContextMenu(null); }}
          onUngroup={() => {
            if (inspectMode) {
              setCanvasNotice({ type: 'error', message: 'Inspect mode is read-only.' });
              setContextMenu(null);
              return;
            }
            const result = ungroupGate(contextMenu.gate.id);
            if (!result.ok) {
              setCanvasNotice({ type: 'error', message: result.error });
            }
            setContextMenu(null);
          }}
        />
      )}
    </section>
  );
}
