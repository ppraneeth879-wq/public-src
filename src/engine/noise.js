/**
 * Noise channel models for quantum simulation.
 * Operates on density matrices or applies Kraus operators to state vectors.
 */

const C = (re, im = 0) => [re, im]

/**
 * Depolarizing channel: with probability p, replaces qubit with maximally mixed state.
 * Kraus operators: √(1-p)·I, √(p/3)·X, √(p/3)·Y, √(p/3)·Z
 */
export function depolarizingKraus(p) {
  const s0 = Math.sqrt(1 - p)
  const s1 = Math.sqrt(p / 3)
  return [
    { label: 'I', prob: 1 - p, matrix: [C(s0), C(0), C(0), C(s0)] },
    { label: 'X', prob: p / 3, matrix: [C(0), C(s1), C(s1), C(0)] },
    { label: 'Y', prob: p / 3, matrix: [C(0), C(0, -s1), C(0, s1), C(0)] },
    { label: 'Z', prob: p / 3, matrix: [C(s1), C(0), C(0), C(-s1)] },
  ]
}

/**
 * Amplitude damping channel (T1 decay).
 * K0 = [[1, 0], [0, √(1-γ)]], K1 = [[0, √γ], [0, 0]]
 */
export function amplitudeDampingKraus(gamma) {
  const sg = Math.sqrt(gamma)
  const s1g = Math.sqrt(1 - gamma)
  return [
    { label: 'K0', matrix: [C(1), C(0), C(0), C(s1g)] },
    { label: 'K1', matrix: [C(0), C(sg), C(0), C(0)] },
  ]
}

/**
 * Phase damping channel (T2 dephasing without energy loss).
 * K0 = [[1, 0], [0, √(1-λ)]], K1 = [[0, 0], [0, √λ]]
 */
export function phaseDampingKraus(lambda) {
  const sl = Math.sqrt(lambda)
  const s1l = Math.sqrt(1 - lambda)
  return [
    { label: 'K0', matrix: [C(1), C(0), C(0), C(s1l)] },
    { label: 'K1', matrix: [C(0), C(0), C(0), C(sl)] },
  ]
}

/**
 * Bit flip channel: flips |0⟩↔|1⟩ with probability p.
 */
export function bitFlipKraus(p) {
  return [
    { label: 'I', prob: 1 - p, matrix: [C(Math.sqrt(1 - p)), C(0), C(0), C(Math.sqrt(1 - p))] },
    { label: 'X', prob: p, matrix: [C(0), C(Math.sqrt(p)), C(Math.sqrt(p)), C(0)] },
  ]
}

/**
 * Phase flip channel: applies Z with probability p.
 */
export function phaseFlipKraus(p) {
  return [
    { label: 'I', prob: 1 - p, matrix: [C(Math.sqrt(1 - p)), C(0), C(0), C(Math.sqrt(1 - p))] },
    { label: 'Z', prob: p, matrix: [C(Math.sqrt(p)), C(0), C(0), C(-Math.sqrt(p))] },
  ]
}

/**
 * Thermal relaxation (combined T1 and T2).
 * gamma1 = 1 - exp(-t/T1), gamma2 = 1 - exp(-t/T2)
 */
export function thermalRelaxationParams(t, t1, t2) {
  const gamma1 = 1 - Math.exp(-t / t1)
  const gamma2 = 1 - Math.exp(-t / t2)
  // Pure dephasing rate
  const gammaPhase = Math.max(0, gamma2 - gamma1 / 2)
  return { gamma1, gammaPhase }
}

/**
 * Readout error: probability of misreading 0 as 1 (p01) and 1 as 0 (p10).
 * Applied post-measurement to modify the classical result.
 */
export function readoutError(result, p01 = 0.01, p10 = 0.01) {
  if (result === 0 && Math.random() < p01) return 1
  if (result === 1 && Math.random() < p10) return 0
  return result
}

/**
 * Apply a noise channel (Kraus operators) stochastically to a state vector.
 * Randomly selects one Kraus operator based on probability.
 * NOTE: applySingleQubitGate is passed in to avoid circular imports.
 */
export function applyNoiseChannel(stateVector, numQubits, qubit, kraus, applySingleQubitGateFn) {
  const r = Math.random()
  let cumulative = 0

  for (const k of kraus) {
    const prob = k.prob ?? (1 / kraus.length)
    cumulative += prob
    if (r < cumulative) {
      return applySingleQubitGateFn(stateVector, numQubits, qubit, k.matrix)
    }
  }

  return applySingleQubitGateFn(stateVector, numQubits, qubit, kraus[kraus.length - 1].matrix)
}

// ── Noise model presets (hardware digital twins) ────────────────────

export const NOISE_PRESETS = {
  ideal: {
    name: 'Ideal (no noise)',
    depolarizing: 0,
    amplitudeDamping: 0,
    phaseDamping: 0,
    readoutError: 0,
  },
  light: {
    name: 'Light noise',
    depolarizing: 0.001,
    amplitudeDamping: 0.002,
    phaseDamping: 0.002,
    readoutError: 0.01,
  },
  moderate: {
    name: 'Moderate noise',
    depolarizing: 0.005,
    amplitudeDamping: 0.01,
    phaseDamping: 0.01,
    readoutError: 0.02,
  },
  heavy: {
    name: 'Heavy noise',
    depolarizing: 0.02,
    amplitudeDamping: 0.05,
    phaseDamping: 0.05,
    readoutError: 0.05,
  },
  ibm_brisbane: {
    name: 'IBM Brisbane (Eagle r3)',
    depolarizing: 0.003,
    amplitudeDamping: 0.008,
    phaseDamping: 0.012,
    readoutError: 0.015,
    t1: 150e-6,
    t2: 100e-6,
    gateTime1q: 35e-9,
    gateTime2q: 300e-9,
    topology: 'heavy-hex',
    qubits: 127,
  },
  ionq_aria: {
    name: 'IonQ Aria (Trapped Ion)',
    depolarizing: 0.001,
    amplitudeDamping: 0.0001,
    phaseDamping: 0.001,
    readoutError: 0.005,
    t1: 10,
    t2: 1,
    gateTime1q: 10e-6,
    gateTime2q: 200e-6,
    topology: 'all-to-all',
    qubits: 25,
  },
  rigetti_ankaa: {
    name: 'Rigetti Ankaa',
    depolarizing: 0.005,
    amplitudeDamping: 0.01,
    phaseDamping: 0.015,
    readoutError: 0.03,
    t1: 30e-6,
    t2: 20e-6,
    gateTime1q: 40e-9,
    gateTime2q: 200e-9,
    topology: 'grid',
    qubits: 84,
  },
  quantinuum_h1: {
    name: 'Quantinuum H1-1',
    depolarizing: 0.0003,
    amplitudeDamping: 0.00005,
    phaseDamping: 0.0005,
    readoutError: 0.003,
    topology: 'all-to-all',
    qubits: 20,
  },
}
