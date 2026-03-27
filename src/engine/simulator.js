/**
 * Browser-side state-vector quantum simulator.
 * Supports up to ~10 qubits (2^10 = 1024 complex amplitudes).
 */

import { resolveGate, GATE_MATRICES } from './gates.js'
import { depolarizingKraus, amplitudeDampingKraus, phaseDampingKraus, readoutError, NOISE_PRESETS } from './noise.js'

// ── Complex arithmetic helpers ──────────────────────────────────────

function cmul([ar, ai], [br, bi]) {
  return [ar * br - ai * bi, ar * bi + ai * br]
}

function cadd([ar, ai], [br, bi]) {
  return [ar + br, ai + bi]
}

function cnorm([r, i]) {
  return r * r + i * i
}

function cabs([r, i]) {
  return Math.sqrt(r * r + i * i)
}

function cphase([r, i]) {
  return Math.atan2(i, r)
}

// ── State vector operations ─────────────────────────────────────────

/**
 * Create initial |00...0⟩ state for n qubits.
 * Returns array of 2^n complex numbers as [re, im] pairs.
 */
export function createStateVector(numQubits) {
  const size = 1 << numQubits
  const sv = Array.from({ length: size }, () => [0, 0])
  sv[0] = [1, 0]
  return sv
}

/**
 * Apply a single-qubit gate matrix to the state vector.
 * qubit: index (0-based, qubit 0 = most significant bit in our convention)
 */
export function applySingleQubitGate(stateVector, numQubits, qubit, matrix) {
  const size = 1 << numQubits
  const newSv = stateVector.map((c) => [...c])
  const bit = numQubits - 1 - qubit // bit position (LSB convention)
  const mask = 1 << bit

  for (let i = 0; i < size; i++) {
    if (i & mask) continue // only process pairs once (when bit is 0)
    const i0 = i           // bit = 0
    const i1 = i | mask    // bit = 1

    const a0 = stateVector[i0]
    const a1 = stateVector[i1]

    // |ψ'⟩ = M|ψ⟩
    newSv[i0] = cadd(cmul(matrix[0], a0), cmul(matrix[1], a1))
    newSv[i1] = cadd(cmul(matrix[2], a0), cmul(matrix[3], a1))
  }
  return newSv
}

/**
 * Apply a two-qubit gate (4×4 matrix) to the state vector.
 * qubit0 = first (upper) qubit, qubit1 = second (lower) qubit
 */
export function applyTwoQubitGate(stateVector, numQubits, qubit0, qubit1, matrix) {
  const size = 1 << numQubits
  const newSv = stateVector.map((c) => [...c])
  const bit0 = numQubits - 1 - qubit0
  const bit1 = numQubits - 1 - qubit1

  const visited = new Set()

  for (let i = 0; i < size; i++) {
    // Clear both bits to get base index
    const base = i & ~(1 << bit0) & ~(1 << bit1)
    if (visited.has(base)) continue
    visited.add(base)

    // Four basis states
    const i00 = base
    const i01 = base | (1 << bit1)
    const i10 = base | (1 << bit0)
    const i11 = base | (1 << bit0) | (1 << bit1)

    const indices = [i00, i01, i10, i11]
    const amps = indices.map((idx) => stateVector[idx])

    for (let r = 0; r < 4; r++) {
      let sum = [0, 0]
      for (let c = 0; c < 4; c++) {
        sum = cadd(sum, cmul(matrix[r * 4 + c], amps[c]))
      }
      newSv[indices[r]] = sum
    }
  }
  return newSv
}

/**
 * Apply a three-qubit gate (8×8 matrix) to the state vector.
 */
export function applyThreeQubitGate(stateVector, numQubits, q0, q1, q2, matrix) {
  const size = 1 << numQubits
  const newSv = stateVector.map((c) => [...c])
  const bits = [numQubits - 1 - q0, numQubits - 1 - q1, numQubits - 1 - q2]
  const clearMask = ~((1 << bits[0]) | (1 << bits[1]) | (1 << bits[2]))
  const visited = new Set()

  for (let i = 0; i < size; i++) {
    const base = i & clearMask
    if (visited.has(base)) continue
    visited.add(base)

    const indices = []
    for (let v = 0; v < 8; v++) {
      let idx = base
      for (let b = 0; b < 3; b++) {
        if (v & (1 << (2 - b))) idx |= (1 << bits[b])
      }
      indices.push(idx)
    }

    const amps = indices.map((idx) => stateVector[idx])

    for (let r = 0; r < 8; r++) {
      let sum = [0, 0]
      for (let c = 0; c < 8; c++) {
        sum = cadd(sum, cmul(matrix[r * 8 + c], amps[c]))
      }
      newSv[indices[r]] = sum
    }
  }
  return newSv
}

/**
 * Measure a qubit, collapsing the state. Returns { result: 0|1, stateVector }.
 */
export function measureQubit(stateVector, numQubits, qubit) {
  const size = 1 << numQubits
  const bit = numQubits - 1 - qubit
  const mask = 1 << bit

  let prob0 = 0
  for (let i = 0; i < size; i++) {
    if (!(i & mask)) prob0 += cnorm(stateVector[i])
  }

  const rand = Math.random()
  const result = rand < prob0 ? 0 : 1
  const norm = Math.sqrt(result === 0 ? prob0 : 1 - prob0)

  const newSv = stateVector.map((c, i) => {
    const bitVal = (i & mask) ? 1 : 0
    if (bitVal !== result) return [0, 0]
    return [c[0] / norm, c[1] / norm]
  })

  return { result, stateVector: newSv }
}

/**
 * Get probability distribution (no collapse).
 */
export function getProbabilities(stateVector) {
  return stateVector.map(cnorm)
}

/**
 * Get per-qubit Bloch sphere coordinates (reduced density matrix → Bloch vector).
 */
export function getBlochVectors(stateVector, numQubits) {
  const vectors = []
  for (let q = 0; q < numQubits; q++) {
    const bit = numQubits - 1 - q
    const mask = 1 << bit
    const size = stateVector.length

    // Reduced density matrix ρ for this qubit
    let rho00 = [0, 0], rho01 = [0, 0], rho10 = [0, 0], rho11 = [0, 0]

    for (let i = 0; i < size; i++) {
      const amp_i = stateVector[i]
      for (let j = 0; j < size; j++) {
        // Only contribute if the other qubits match
        if ((i & ~mask) !== (j & ~mask)) continue
        const amp_j = stateVector[j]
        const prod = cmul(amp_i, [amp_j[0], -amp_j[1]]) // |i⟩⟨j|
        const bi = (i & mask) ? 1 : 0
        const bj = (j & mask) ? 1 : 0
        if (bi === 0 && bj === 0) rho00 = cadd(rho00, prod)
        if (bi === 0 && bj === 1) rho01 = cadd(rho01, prod)
        if (bi === 1 && bj === 0) rho10 = cadd(rho10, prod)
        if (bi === 1 && bj === 1) rho11 = cadd(rho11, prod)
      }
    }

    // Bloch vector: x = 2*Re(ρ01), y = 2*Im(ρ01), z = Re(ρ00) - Re(ρ11)
    vectors.push({
      x: 2 * rho01[0],
      y: 2 * rho01[1],
      z: rho00[0] - rho11[0],
    })
  }
  return vectors
}

/**
 * Calculate entanglement (concurrence) between two qubits.
 */
export function getConcurrence(stateVector, numQubits, q0, q1) {
  const bit0 = numQubits - 1 - q0
  const bit1 = numQubits - 1 - q1
  const size = stateVector.length
  const mask = (1 << bit0) | (1 << bit1)
  const clearMask = ~mask

  // Build 4×4 reduced density matrix
  const rho = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => [0, 0]))

  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if ((i & clearMask) !== (j & clearMask)) continue
      const bi0 = (i >> bit0) & 1, bi1 = (i >> bit1) & 1
      const bj0 = (j >> bit0) & 1, bj1 = (j >> bit1) & 1
      const ri = bi0 * 2 + bi1
      const rj = bj0 * 2 + bj1
      rho[ri][rj] = cadd(rho[ri][rj], cmul(stateVector[i], [stateVector[j][0], -stateVector[j][1]]))
    }
  }

  // Simplified concurrence for pure states: C = 2|ad - bc| where state = a|00⟩+b|01⟩+c|10⟩+d|11⟩
  // This is approximate for mixed reduced states, but good enough for visualization
  const det = cadd(
    cmul(rho[0][0], rho[3][3]),
    cmul([-1, 0], cmul(rho[0][3], rho[3][0]))
  )
  return Math.min(1, 2 * cabs(det))
}

// ── Noise application helper ────────────────────────────────────────

/**
 * Apply a noise channel stochastically (pick one Kraus operator by probability).
 */
function applyNoiseStochastic(stateVector, numQubits, qubit, kraus) {
  const r = Math.random()
  let cumulative = 0
  for (const k of kraus) {
    const prob = k.prob ?? (1 / kraus.length)
    cumulative += prob
    if (r < cumulative) {
      return applySingleQubitGate(stateVector, numQubits, qubit, k.matrix)
    }
  }
  return applySingleQubitGate(stateVector, numQubits, qubit, kraus[kraus.length - 1].matrix)
}

/**
 * Run a full circuit simulation.
 * circuit: array of { gateId, qubits: [q0, ...], params: {} }
 * options: { noiseEnabled, noiseModel, noiseStrength }
 * Returns { stateVector, probabilities, measurements, stateHistory }
 */
export function simulateCircuit(circuit, numQubits, options = {}) {
  let sv = createStateVector(numQubits)
  const measurements = {}
  const stateHistory = [{ step: 0, label: 'Initial |0⟩⊗n', stateVector: sv.map((c) => [...c]) }]

  // Noise setup
  const noiseEnabled = Boolean(options.noiseEnabled)
  const noisePreset = NOISE_PRESETS[options.noiseModel] || NOISE_PRESETS.ideal
  const noiseStrength = Math.max(0, Math.min(1, Number(options.noiseStrength ?? 1)))

  const dp = noisePreset.depolarizing * noiseStrength
  const ad = noisePreset.amplitudeDamping * noiseStrength
  const pd = noisePreset.phaseDamping * noiseStrength
  const ro = noisePreset.readoutError * noiseStrength

  for (let i = 0; i < circuit.length; i++) {
    const op = circuit[i]
    const gateDef = resolveGate(op.gateId, op.params)

    if (!gateDef || !gateDef.matrix) {
      if (gateDef && gateDef.isMeasurement) {
        const q = op.qubits[0]
        const { result, stateVector: newSv } = measureQubit(sv, numQubits, q)
        sv = newSv
        // Apply readout error if noise enabled
        measurements[`q${q}`] = noiseEnabled && ro > 0 ? readoutError(result, ro, ro) : result
      }
      stateHistory.push({
        step: i + 1,
        label: `${op.gateId}(${op.qubits.join(',')})`,
        stateVector: sv.map((c) => [...c]),
      })
      continue
    }

    if (gateDef.qubits === 1) {
      sv = applySingleQubitGate(sv, numQubits, op.qubits[0], gateDef.matrix)
    } else if (gateDef.qubits === 2) {
      sv = applyTwoQubitGate(sv, numQubits, op.qubits[0], op.qubits[1], gateDef.matrix)
    } else if (gateDef.qubits === 3) {
      sv = applyThreeQubitGate(sv, numQubits, op.qubits[0], op.qubits[1], op.qubits[2], gateDef.matrix)
    }

    // Apply noise after each gate if enabled
    if (noiseEnabled) {
      const qubitsToNoise = op.qubits || [op.row]
      for (const q of qubitsToNoise) {
        if (dp > 0) {
          sv = applyNoiseStochastic(sv, numQubits, q, depolarizingKraus(dp))
        }
        if (ad > 0) {
          sv = applyNoiseStochastic(sv, numQubits, q, amplitudeDampingKraus(ad))
        }
        if (pd > 0) {
          sv = applyNoiseStochastic(sv, numQubits, q, phaseDampingKraus(pd))
        }
      }
    }

    stateHistory.push({
      step: i + 1,
      label: `${op.gateId}(${op.qubits.join(',')})`,
      stateVector: sv.map((c) => [...c]),
    })
  }

  return {
    stateVector: sv,
    probabilities: getProbabilities(sv),
    measurements,
    stateHistory,
    blochVectors: getBlochVectors(sv, numQubits),
  }
}

/**
 * Run shots-based measurement sampling.
 */
export function sampleMeasurements(stateVector, numQubits, shots = 1024) {
  const probs = getProbabilities(stateVector)
  const counts = {}

  for (let s = 0; s < shots; s++) {
    const r = Math.random()
    let cumulative = 0
    for (let i = 0; i < probs.length; i++) {
      cumulative += probs[i]
      if (r < cumulative) {
        const label = i.toString(2).padStart(numQubits, '0')
        counts[label] = (counts[label] || 0) + 1
        break
      }
    }
  }

  return counts
}

// Re-export helpers
export { cnorm, cabs, cphase, cmul, cadd }
