/**
 * Simulation results store.
 */
import { create } from 'zustand'
import { simulateCircuit, sampleMeasurements, getBlochVectors, getProbabilities, cabs, cphase } from '../engine/simulator.js'

function clampStep(step, totalSteps) {
  if (totalSteps <= 0) return -1
  const rounded = Number.isFinite(step) ? Math.round(step) : 0
  return Math.max(0, Math.min(rounded, totalSteps - 1))
}

export const useSimulationStore = create((set, get) => ({
  // Current simulation results
  stateVector: null,
  probabilities: null,
  counts: null,
  blochVectors: null,
  stateHistory: null,
  measurements: null,

  // Debugger state
  debugStep: -1,       // -1 = show final; 0..n = step index
  isPlaying: false,
  playSpeed: 1,
  breakpoints: [],     // { step, condition }
  branches: [],        // [{ label, stateHistory }]
  watchVariables: [],  // [{ id, label, expression }]

  // Noise settings
  noiseEnabled: false,
  noiseModel: 'ideal',
  noiseStrength: 1.0,

  // Simulation settings
  shots: 1024,
  backend: 'statevector',

  // Status
  isRunning: false,
  error: null,

  // ── Actions ─────────────────────────────────────────────────────
  runSimulation(numQubits, ops) {
    set({ isRunning: true, error: null })
    try {
      const { noiseEnabled, noiseModel, noiseStrength } = get()
      const result = simulateCircuit(ops, numQubits, { noiseEnabled, noiseModel, noiseStrength })
      const counts = sampleMeasurements(result.stateVector, numQubits, get().shots)

      // Build formatted state data
      const stateData = result.stateVector.map((amp, i) => ({
        index: i,
        label: i.toString(2).padStart(numQubits, '0'),
        amplitude: amp,
        magnitude: cabs(amp),
        phase: cphase(amp),
        probability: amp[0] * amp[0] + amp[1] * amp[1],
      }))

      const maxStep = Math.max(result.stateHistory.length - 1, 0)
      const nextBreakpoints = get().breakpoints
        .filter((entry) => entry.step <= maxStep)
        .sort((a, b) => a.step - b.step)

      set({
        stateVector: result.stateVector,
        probabilities: stateData,
        counts,
        blochVectors: result.blochVectors,
        stateHistory: result.stateHistory,
        measurements: result.measurements,
        breakpoints: nextBreakpoints,
        debugStep: -1,
        isRunning: false,
      })
    } catch (err) {
      set({ error: err.message, isRunning: false })
    }
  },

  // ── Debugger controls ───────────────────────────────────────────
  setDebugStep(step) {
    const { stateHistory } = get()
    if (!stateHistory) return
    const clamped = Math.max(-1, Math.min(Math.round(step), stateHistory.length - 1))
    set({ debugStep: clamped })
  },

  snapDebugStep(step) {
    const { stateHistory } = get()
    if (!stateHistory || stateHistory.length === 0) return
    set({ debugStep: clampStep(step, stateHistory.length) })
  },

  stepForward() {
    const { debugStep, stateHistory } = get()
    if (!stateHistory) return
    const current = debugStep < 0 ? stateHistory.length - 1 : debugStep
    get().setDebugStep(Math.min(current + 1, stateHistory.length - 1))
  },

  stepBackward() {
    const { debugStep, stateHistory } = get()
    if (!stateHistory) return
    const current = debugStep < 0 ? stateHistory.length - 1 : debugStep
    get().setDebugStep(Math.max(current - 1, 0))
  },

  stepToStart() { set({ debugStep: 0 }) },

  stepToEnd() {
    const { stateHistory } = get()
    if (!stateHistory) return
    set({ debugStep: stateHistory.length - 1 })
  },

  togglePlay() {
    const { stateHistory, isPlaying, debugStep } = get()
    if (!stateHistory || stateHistory.length === 0) return
    const current = debugStep < 0 ? stateHistory.length - 1 : debugStep
    if (!isPlaying && current >= stateHistory.length - 1) {
      set({ debugStep: 0, isPlaying: true })
      return
    }
    set({ isPlaying: !isPlaying })
  },

  setPlaySpeed(speed) { set({ playSpeed: speed }) },

  addBreakpoint(step, condition = '') {
    const { stateHistory, breakpoints } = get()
    if (!stateHistory || stateHistory.length === 0) return
    const snapped = clampStep(step, stateHistory.length)
    if (breakpoints.some((entry) => entry.step === snapped)) return
    set({
      breakpoints: [...breakpoints, { step: snapped, condition: condition.trim() }]
        .sort((a, b) => a.step - b.step),
    })
  },

  removeBreakpoint(step) {
    set({ breakpoints: get().breakpoints.filter((b) => b.step !== step) })
  },

  toggleBreakpoint(step, condition = '') {
    const { breakpoints } = get()
    const rounded = Math.round(step)
    if (breakpoints.some((entry) => entry.step === rounded)) {
      get().removeBreakpoint(rounded)
      return
    }
    get().addBreakpoint(rounded, condition)
  },

  setBreakpointCondition(step, condition) {
    const normalized = (condition || '').trim()
    set({
      breakpoints: get().breakpoints.map((entry) =>
        entry.step === step ? { ...entry, condition: normalized } : entry,
      ),
    })
  },

  clearBreakpoints() {
    set({ breakpoints: [] })
  },

  // Branch at current debug step
  createBranch(label) {
    const { stateHistory, debugStep } = get()
    if (!stateHistory || debugStep < 0) return
    const branchHistory = stateHistory.slice(0, debugStep + 1)
    set({ branches: [...get().branches, { label, stateHistory: branchHistory }] })
  },

  clearBranches() { set({ branches: [] }) },

  // Watch variables
  addWatch(expression, label = '') {
    const trimmedExpression = (expression || '').trim()
    if (!trimmedExpression) return
    const trimmedLabel = (label || '').trim()
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    set({
      watchVariables: [...get().watchVariables, {
        id,
        label: trimmedLabel || trimmedExpression,
        expression: trimmedExpression,
      }],
    })
  },

  updateWatch(id, next) {
    set({
      watchVariables: get().watchVariables.map((watch) => {
        if (watch.id !== id) return watch
        const nextLabel = next?.label ?? watch.label
        const nextExpression = next?.expression ?? watch.expression
        return {
          ...watch,
          label: (nextLabel || '').trim() || watch.label,
          expression: (nextExpression || '').trim() || watch.expression,
        }
      }),
    })
  },

  removeWatch(id) {
    set({ watchVariables: get().watchVariables.filter((watch) => watch.id !== id) })
  },

  clearWatches() {
    set({ watchVariables: [] })
  },

  stopSimulation() {
    set({ isRunning: false, error: null })
  },

  // ── Settings ────────────────────────────────────────────────────
  setShots(n) { set({ shots: n }) },
  setBackend(b) { set({ backend: b }) },
  setNoiseEnabled(v) { set({ noiseEnabled: !!v }) },
  toggleNoise() { set({ noiseEnabled: !get().noiseEnabled }) },
  setNoiseModel(m) { set({ noiseModel: m }) },
  setNoiseStrength(s) { set({ noiseStrength: s }) },

  // Get the state vector at the current debug step
  getCurrentState() {
    const { stateHistory, debugStep, stateVector } = get()
    if (!stateHistory || debugStep < 0) return stateVector
    if (debugStep >= stateHistory.length) return stateVector
    return stateHistory[debugStep]?.stateVector ?? stateVector
  },

  reset() {
    set({
      stateVector: null,
      probabilities: null,
      counts: null,
      blochVectors: null,
      stateHistory: null,
      measurements: null,
      debugStep: -1,
      isPlaying: false,
      breakpoints: [],
      branches: [],
      watchVariables: [],
      error: null,
    })
  },
}))
