/**
 * Quantum gate definitions — matrix representations and metadata.
 * All matrices are stored as flat arrays of [re, im] pairs in row-major order.
 * For an n-qubit gate the matrix is 2^n × 2^n.
 */

const S2 = Math.SQRT1_2 // 1/√2

// Helper: build a 2×2 matrix from four complex numbers
const m2 = (a, b, c, d) => [a, b, c, d] // each entry is [re, im]

// Complex number helpers
const C = (re, im = 0) => [re, im]
const ZERO = C(0)
const ONE = C(1)
const MI = C(0, -1) // -i
const PI = C(0, 1)  // +i

// ── Single-qubit gates ──────────────────────────────────────────────

export const GATE_MATRICES = {
  // Identity
  I: { matrix: [ONE, ZERO, ZERO, ONE], qubits: 1, label: 'I' },

  // Pauli gates
  X: { matrix: [ZERO, ONE, ONE, ZERO], qubits: 1, label: 'X' },
  Y: { matrix: [ZERO, MI, PI, ZERO], qubits: 1, label: 'Y' },
  Z: { matrix: [ONE, ZERO, ZERO, C(-1)], qubits: 1, label: 'Z' },

  // Hadamard
  H: { matrix: [C(S2), C(S2), C(S2), C(-S2)], qubits: 1, label: 'H' },

  // Phase gates
  S: { matrix: [ONE, ZERO, ZERO, PI], qubits: 1, label: 'S' },
  Sdg: { matrix: [ONE, ZERO, ZERO, MI], qubits: 1, label: 'S†' },
  T: {
    matrix: [ONE, ZERO, ZERO, C(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4))],
    qubits: 1,
    label: 'T',
  },
  Tdg: {
    matrix: [ONE, ZERO, ZERO, C(Math.cos(Math.PI / 4), -Math.sin(Math.PI / 4))],
    qubits: 1,
    label: 'T†',
  },

  // Measurement (not a unitary — handled separately by simulator)
  M: { matrix: null, qubits: 1, label: 'M', isMeasurement: true },

  // Barrier (no operation)
  Barrier: { matrix: null, qubits: 1, label: '│', isBarrier: true },

  // Reset
  Reset: { matrix: null, qubits: 1, label: 'Reset', isReset: true },
}

// ── Parameterized single-qubit gates (factory functions) ────────────

export function Rx(theta) {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return {
    matrix: [C(c), C(0, -s), C(0, -s), C(c)],
    qubits: 1,
    label: 'Rx',
    params: { theta },
  }
}

export function Ry(theta) {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return {
    matrix: [C(c), C(-s), C(s), C(c)],
    qubits: 1,
    label: 'Ry',
    params: { theta },
  }
}

export function Rz(theta) {
  return {
    matrix: [
      C(Math.cos(theta / 2), -Math.sin(theta / 2)),
      ZERO,
      ZERO,
      C(Math.cos(theta / 2), Math.sin(theta / 2)),
    ],
    qubits: 1,
    label: 'Rz',
    params: { theta },
  }
}

export function P(lambda) {
  return {
    matrix: [ONE, ZERO, ZERO, C(Math.cos(lambda), Math.sin(lambda))],
    qubits: 1,
    label: 'P',
    params: { lambda },
  }
}

export function U(theta, phi, lambda) {
  const ct = Math.cos(theta / 2)
  const st = Math.sin(theta / 2)
  return {
    matrix: [
      C(ct),
      C(-st * Math.cos(lambda), -st * Math.sin(lambda)),
      C(st * Math.cos(phi), st * Math.sin(phi)),
      C(ct * Math.cos(phi + lambda), ct * Math.sin(phi + lambda)),
    ],
    qubits: 1,
    label: 'U',
    params: { theta, phi, lambda },
  }
}

// ── Two-qubit gates ─────────────────────────────────────────────────

// CNOT (CX)  — control=qubit0, target=qubit1
// |00⟩→|00⟩, |01⟩→|01⟩, |10⟩→|11⟩, |11⟩→|10⟩
export const CX_MATRIX = {
  matrix: [
    ONE, ZERO, ZERO, ZERO,
    ZERO, ONE, ZERO, ZERO,
    ZERO, ZERO, ZERO, ONE,
    ZERO, ZERO, ONE, ZERO,
  ],
  qubits: 2,
  label: 'CX',
  isControlled: true,
}

export const CY_MATRIX = {
  matrix: [
    ONE, ZERO, ZERO, ZERO,
    ZERO, ONE, ZERO, ZERO,
    ZERO, ZERO, ZERO, MI,
    ZERO, ZERO, PI, ZERO,
  ],
  qubits: 2,
  label: 'CY',
  isControlled: true,
}

export const CZ_MATRIX = {
  matrix: [
    ONE, ZERO, ZERO, ZERO,
    ZERO, ONE, ZERO, ZERO,
    ZERO, ZERO, ONE, ZERO,
    ZERO, ZERO, ZERO, C(-1),
  ],
  qubits: 2,
  label: 'CZ',
  isControlled: true,
}

export const CH_MATRIX = {
  matrix: [
    ONE, ZERO, ZERO, ZERO,
    ZERO, ONE, ZERO, ZERO,
    ZERO, ZERO, C(S2), C(S2),
    ZERO, ZERO, C(S2), C(-S2),
  ],
  qubits: 2,
  label: 'CH',
  isControlled: true,
}

export const SWAP_MATRIX = {
  matrix: [
    ONE, ZERO, ZERO, ZERO,
    ZERO, ZERO, ONE, ZERO,
    ZERO, ONE, ZERO, ZERO,
    ZERO, ZERO, ZERO, ONE,
  ],
  qubits: 2,
  label: 'Swap',
}

// ── Three-qubit gates ───────────────────────────────────────────────

// Toffoli (CCX) — 8×8 identity except last 2×2 block is X
const I8 = () => {
  const m = Array(64).fill(ZERO)
  for (let i = 0; i < 8; i++) m[i * 8 + i] = ONE
  return m
}
const tof = I8()
tof[6 * 8 + 6] = ZERO
tof[7 * 8 + 7] = ZERO
tof[6 * 8 + 7] = ONE
tof[7 * 8 + 6] = ONE

export const CCX_MATRIX = {
  matrix: tof,
  qubits: 3,
  label: 'CCX',
  isControlled: true,
}

// ── Controlled rotation factories ───────────────────────────────────

export function CRx(theta) {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return {
    matrix: [
      ONE, ZERO, ZERO, ZERO,
      ZERO, ONE, ZERO, ZERO,
      ZERO, ZERO, C(c), C(0, -s),
      ZERO, ZERO, C(0, -s), C(c),
    ],
    qubits: 2,
    label: 'CRx',
    isControlled: true,
    params: { theta },
  }
}

export function CRy(theta) {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return {
    matrix: [
      ONE, ZERO, ZERO, ZERO,
      ZERO, ONE, ZERO, ZERO,
      ZERO, ZERO, C(c), C(-s),
      ZERO, ZERO, C(s), C(c),
    ],
    qubits: 2,
    label: 'CRy',
    isControlled: true,
    params: { theta },
  }
}

export function CRz(theta) {
  return {
    matrix: [
      ONE, ZERO, ZERO, ZERO,
      ZERO, ONE, ZERO, ZERO,
      ZERO, ZERO, C(Math.cos(theta / 2), -Math.sin(theta / 2)), ZERO,
      ZERO, ZERO, ZERO, C(Math.cos(theta / 2), Math.sin(theta / 2)),
    ],
    qubits: 2,
    label: 'CRz',
    isControlled: true,
    params: { theta },
  }
}

// ── XX / RXX interaction gate ───────────────────────────────────────

export function RXX(theta) {
  const c = Math.cos(theta / 2)
  const s = Math.sin(theta / 2)
  return {
    matrix: [
      C(c), ZERO, ZERO, C(0, -s),
      ZERO, C(c), C(0, -s), ZERO,
      ZERO, C(0, -s), C(c), ZERO,
      C(0, -s), ZERO, ZERO, C(c),
    ],
    qubits: 2,
    label: 'RXX',
    params: { theta },
  }
}

export function RZZ(theta) {
  return {
    matrix: [
      C(Math.cos(theta / 2), -Math.sin(theta / 2)), ZERO, ZERO, ZERO,
      ZERO, C(Math.cos(theta / 2), Math.sin(theta / 2)), ZERO, ZERO,
      ZERO, ZERO, C(Math.cos(theta / 2), Math.sin(theta / 2)), ZERO,
      ZERO, ZERO, ZERO, C(Math.cos(theta / 2), -Math.sin(theta / 2)),
    ],
    qubits: 2,
    label: 'RZZ',
    params: { theta },
  }
}

// RCCX (Simplified Toffoli / Margolus) — just alias CCX for now
export const RCCX_MATRIX = { ...CCX_MATRIX, label: 'RCCX' }

// RC3X — alias (would be 4-qubit, beyond our typical sim, so alias)
export const RC3X_MATRIX = { matrix: null, qubits: 4, label: 'RC3X' }

// ── Gate catalog for the UI palette ─────────────────────────────────

// Monochrome gate palette — grey neumorphic chips, labels only
const G = '#EFF2F9'  // uniform chip colour (overridden by CSS !important anyway)

export const GATE_PALETTE = [
  {
    title: 'Standard',
    gates: [
      { id: 'H', label: 'H', qubits: 1, color: G },
      { id: 'CX', label: 'CX', qubits: 2, color: G, isControlled: true },
      { id: 'CY', label: 'CY', qubits: 2, color: G, isControlled: true },
      { id: 'CZ', label: 'CZ', qubits: 2, color: G, isControlled: true },
      { id: 'X', label: 'X', qubits: 1, color: G },
      { id: 'I', label: 'I', qubits: 1, color: G },
    ],
  },
  {
    title: 'Phase',
    gates: [
      { id: 'T', label: 'T', qubits: 1, color: G },
      { id: 'S', label: 'S', qubits: 1, color: G },
      { id: 'Z', label: 'Z', qubits: 1, color: G },
      { id: 'Tdg', label: 'T†', qubits: 1, color: G },
      { id: 'Sdg', label: 'S†', qubits: 1, color: G },
      { id: 'P', label: 'P', qubits: 1, color: G, hasParam: true },
    ],
  },
  {
    title: 'Operations',
    gates: [
      { id: 'RZ', label: 'RZ', qubits: 1, color: G, hasParam: true },
      { id: 'Rx', label: '√X', qubits: 1, color: G },
      { id: 'Reset', label: '|0⟩', qubits: 1, color: G },
      { id: 'Barrier', label: '╎', qubits: 1, color: G, isBarrier: true },
      { id: 'M', label: 'M', qubits: 1, color: G, isMeasurement: true },
      { id: 'Y', label: 'Y', qubits: 1, color: G },
    ],
  },
  {
    title: 'Rotations',
    gates: [
      { id: 'Rx', label: 'Rx', qubits: 1, color: G },
      { id: 'Ry', label: 'Ry', qubits: 1, color: G },
      { id: 'RX', label: 'RX', qubits: 1, color: G, hasParam: true },
      { id: 'RY', label: 'RY', qubits: 1, color: G, hasParam: true },
      { id: 'RXX', label: 'RXX', qubits: 2, color: G, hasParam: true },
      { id: 'RZZ', label: 'RZZ', qubits: 2, color: G, hasParam: true },
    ],
  },
  {
    title: 'Advanced',
    gates: [
      { id: 'U', label: 'U', qubits: 1, color: G, hasParam: true },
      { id: 'RCCX', label: 'RCCX', qubits: 3, color: G },
      { id: 'RC3X', label: 'RC3X', qubits: 4, color: G },
      { id: 'Swap', label: 'Swap', qubits: 2, color: G },
      { id: 'CCX', label: 'CCX', qubits: 3, color: G },
    ],
  },
]

// Resolve a gate id + params to its matrix definition
export function resolveGate(id, params = {}) {
  // Static gates
  if (GATE_MATRICES[id]) return GATE_MATRICES[id]

  // Multi-qubit static
  const multiMap = { CX: CX_MATRIX, CY: CY_MATRIX, CZ: CZ_MATRIX, CH: CH_MATRIX, Swap: SWAP_MATRIX, CCX: CCX_MATRIX, RCCX: RCCX_MATRIX, RC3X: RC3X_MATRIX }
  if (multiMap[id]) return multiMap[id]

  // Parameterized
  const paramMap = { Rx, Ry, Rz, RZ: Rz, RX: Rx, RY: Ry, P, U, CRx, CRy, CRz, RXX, RZZ }
  if (paramMap[id]) {
    const fn = paramMap[id]
    if (id === 'U') return fn(params.theta ?? 0, params.phi ?? 0, params.lambda ?? 0)
    return fn(params.theta ?? params.lambda ?? 0)
  }

  // Default to identity
  return GATE_MATRICES.I
}
