/**
 * Circuit state store — manages qubits, gates, undo/redo history.
 */
import { create } from 'zustand'
import { v4 as uuid } from 'uuid'

const MAX_HISTORY = 1000

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function createSnapshot(state) {
  return {
    gates: clone(state.gates),
    numQubits: state.numQubits,
    numClassical: state.numClassical,
    qubits: clone(state.qubits),
    numCols: state.numCols,
    favoriteGateIds: [...state.favoriteGateIds],
    recentGateIds: [...state.recentGateIds],
    circuitNotes: clone(state.circuitNotes),
    bookmarks: clone(state.bookmarks),
    customOperations: clone(state.customOperations),
  }
}

function normalizeCustomOperationName(name, fallbackIndex) {
  const base = String(name || '').trim()
  if (base) return base
  return `Custom Operation ${fallbackIndex}`
}

function buildCustomOperationDefinition(gates = [], customOperations = []) {
  if (!gates.length) return null
  const sorted = [...gates].sort((a, b) => a.col - b.col || a.row - b.row)
  const minCol = Math.min(...sorted.map((gate) => gate.col))
  const minQubit = Math.min(...sorted.flatMap((gate) => gate.qubits || [gate.row]))
  const maxQubit = Math.max(...sorted.flatMap((gate) => gate.qubits || [gate.row]))
  const templateGates = sorted.map((gate) => {
    const qubits = (gate.qubits || [gate.row]).map((qubit) => qubit - minQubit)
    return {
      gateId: gate.gateId,
      colOffset: gate.col - minCol,
      qubits,
      params: clone(gate.params || {}),
      customOpId: gate.customOpId || null,
    }
  })

  return {
    minCol,
    minQubit,
    maxQubit,
    qubitSpan: maxQubit - minQubit + 1,
    width: Math.max(...templateGates.map((gate) => gate.colOffset), 0) + 1,
    templateGates,
    nextNameIndex: customOperations.length + 1,
  }
}

function createCustomGateInstance(definition, row, col) {
  const span = Math.max(1, definition.qubitSpan || 1)
  const qubits = Array.from({ length: span }, (_, index) => row + index)
  return {
    id: uuid(),
    gateId: definition.name,
    row,
    col,
    qubits,
    params: {},
    customOpId: definition.id,
    isCustomOperation: true,
  }
}

function placeGateWithoutCollision(existingGates, candidate) {
  let nextCol = candidate.col
  while (
    existingGates.some((gate) => (
      gate.col === nextCol &&
      (gate.qubits || [gate.row]).some((qubit) => (candidate.qubits || [candidate.row]).includes(qubit))
    ))
  ) {
    nextCol += 1
  }
  return { ...candidate, col: nextCol }
}

function expandGateForSimulation(gate, customMap, depth = 0) {
  if (!gate?.customOpId) {
    return [{ gateId: gate.gateId, qubits: gate.qubits, params: gate.params || {}, col: gate.col, row: gate.row, sourceGateId: gate.sourceGateId || gate.id || null }]
  }

  if (depth > 6) {
    return [{ gateId: gate.gateId, qubits: gate.qubits, params: gate.params || {}, col: gate.col, row: gate.row, sourceGateId: gate.sourceGateId || gate.id || null }]
  }

  const definition = customMap.get(gate.customOpId)
  if (!definition?.templateGates?.length) {
    return [{ gateId: gate.gateId, qubits: gate.qubits, params: gate.params || {}, col: gate.col, row: gate.row, sourceGateId: gate.sourceGateId || gate.id || null }]
  }

  const baseRow = Math.min(...(gate.qubits || [gate.row]))
  const expanded = []
  definition.templateGates.forEach((templateGate) => {
    const mappedQubits = templateGate.qubits.map((qubit) => baseRow + qubit)
    const mappedGate = {
      gateId: templateGate.gateId,
      qubits: mappedQubits,
      row: mappedQubits[0],
      col: gate.col + templateGate.colOffset,
      params: clone(templateGate.params || {}),
      customOpId: templateGate.customOpId || null,
      sourceGateId: gate.sourceGateId || gate.id || null,
    }
    expanded.push(...expandGateForSimulation(mappedGate, customMap, depth + 1))
  })
  return expanded
}

function createInitialState() {
  return {
    numQubits: 3,
    numClassical: 3,
    qubits: [
      { id: 'q0', label: 'q[0]', color: '#4589ff', role: 'data', locked: false },
      { id: 'q1', label: 'q[1]', color: '#4589ff', role: 'data', locked: false },
      { id: 'q2', label: 'q[2]', color: '#4589ff', role: 'data', locked: false },
    ],
    gates: [], // { id, gateId, row (qubit index), col (time step), qubits: [row, ...], params: {} }
    numCols: 10,
    selectedGateIds: [],
    clipboard: [],
    favoriteGateIds: [],
    recentGateIds: [],
    circuitNotes: [],
    bookmarks: [],
    customOperations: [],
    history: [],
    future: [],
  }
}

export const useCircuitStore = create((set, get) => ({
  ...createInitialState(),

  // ── Undo / Redo ─────────────────────────────────────────────────
  _pushHistory() {
    const state = get()
    const { history } = state
    const snapshot = createSnapshot(state)
    const newHistory = [...history, snapshot]
    if (newHistory.length > MAX_HISTORY) newHistory.shift()
    set({ history: newHistory, future: [] })
  },

  undo() {
    const state = get()
    const { history } = state
    if (!history.length) return
    const prev = history[history.length - 1]
    const currentSnapshot = createSnapshot(state)
    set({
      ...prev,
      history: history.slice(0, -1),
      future: [currentSnapshot, ...get().future],
    })
  },

  redo() {
    const state = get()
    const { future } = state
    if (!future.length) return
    const next = future[0]
    const currentSnapshot = createSnapshot(state)
    set({
      ...next,
      future: future.slice(1),
      history: [...get().history, currentSnapshot],
    })
  },

  // ── Gate operations ─────────────────────────────────────────────
  addGate(gateId, row, col, params = {}, extraQubits = []) {
    const customOperation = get().customOperations.find((operation) => operation.id === gateId)
    const expectedQubits = customOperation
      ? Array.from({ length: Math.max(1, customOperation.qubitSpan || 1) }, (_, index) => row + index)
      : [row, ...extraQubits]

    const lockedQubits = get().qubits
      .map((qubit, index) => ({ qubit, index }))
      .filter(({ qubit }) => qubit.locked)
      .map(({ index }) => index)
    if (expectedQubits.some((qubit) => lockedQubits.includes(qubit))) return null

    get()._pushHistory()
    const qubits = expectedQubits
    let placementCol = col
    const gates = get().gates

    const hasCollision = (targetCol) =>
      gates.some((existing) => {
        if (existing.col !== targetCol) return false
        return existing.qubits.some((q) => qubits.includes(q))
      })

    while (hasCollision(placementCol)) {
      placementCol += 1
    }

    const gate = customOperation
      ? {
        id: uuid(),
        gateId: customOperation.name,
        row,
        col: placementCol,
        qubits,
        params: {},
        customOpId: customOperation.id,
        isCustomOperation: true,
      }
      : { id: uuid(), gateId, row, col: placementCol, qubits, params }
    const nextGates = [...gates, gate]
    // Expand columns if needed
    const numCols = Math.max(get().numCols, placementCol + 2)
    const usageId = customOperation ? customOperation.id : gateId
    const recentGateIds = [usageId, ...get().recentGateIds.filter((value) => value !== usageId)].slice(0, 8)
    set({ gates: nextGates, numCols, recentGateIds })
    return gate.id
  },

  removeGate(gateId) {
    get()._pushHistory()
    set({ gates: get().gates.filter((g) => g.id !== gateId) })
  },

  moveGate(gateId, newRow, newCol) {
    const movedGate = get().gates.find((gate) => gate.id === gateId)
    if (!movedGate) return
    if (get().qubits[newRow]?.locked) return
    get()._pushHistory()
    set({
      gates: get().gates.map((g) => {
        if (g.id !== gateId) return g
        const delta = newRow - g.row
        return { ...g, row: newRow, col: newCol, qubits: g.qubits.map((q) => q + delta) }
      }),
    })
  },

  updateGateParams(gateId, params) {
    get()._pushHistory()
    set({
      gates: get().gates.map((g) =>
        g.id === gateId ? { ...g, params: { ...g.params, ...params } } : g
      ),
    })
  },

  clearCircuit() {
    get()._pushHistory()
    set({ gates: [], numCols: 10 })
  },

  // ── Qubit operations ────────────────────────────────────────────
  addQubit() {
    get()._pushHistory()
    const n = get().numQubits
    set({
      numQubits: n + 1,
      numClassical: n + 1,
      qubits: [...get().qubits, { id: `q${n}`, label: `q[${n}]`, color: '#4589ff', role: 'data', locked: false }],
    })
  },

  removeQubit(index) {
    if (get().numQubits <= 1) return
    get()._pushHistory()
    const n = get().numQubits - 1
    const nextGates = get().gates
      .filter((g) => !g.qubits.includes(index))
      .map((g) => ({
        ...g,
        row: g.row > index ? g.row - 1 : g.row,
        qubits: g.qubits.map((q) => (q > index ? q - 1 : q)),
      }))
    set({
      numQubits: n,
      numClassical: n,
      qubits: get().qubits.filter((_, i) => i !== index),
      gates: nextGates,
      selectedGateIds: get().selectedGateIds.filter((id) => nextGates.some((gate) => gate.id === id)),
    })
  },

  updateGateConfiguration(gateId, update = {}) {
    const { gates, numQubits } = get()
    const gate = gates.find((g) => g.id === gateId)
    if (!gate) {
      return { ok: false, error: 'Gate no longer exists.' }
    }

    const nextQubits = Array.isArray(update.qubits) && update.qubits.length
      ? update.qubits.map((q) => Number(q))
      : gate.qubits

    if (nextQubits.some((q) => !Number.isInteger(q) || q < 0 || q >= numQubits)) {
      return { ok: false, error: 'One or more selected qubits are out of range.' }
    }

    if (new Set(nextQubits).size !== nextQubits.length) {
      return { ok: false, error: 'Control and target qubits must be unique.' }
    }

    const hasCollision = gates.some((other) => {
      if (other.id === gateId || other.col !== gate.col) return false
      return other.qubits.some((q) => nextQubits.includes(q))
    })

    if (hasCollision) {
      return { ok: false, error: 'Another gate already occupies one of those qubit lines at this step.' }
    }

    get()._pushHistory()
    set({
      gates: gates.map((g) => {
        if (g.id !== gateId) return g
        return {
          ...g,
          row: nextQubits[0],
          qubits: nextQubits,
          params: update.params ? { ...g.params, ...update.params } : g.params,
        }
      }),
    })

    return { ok: true }
  },

  renameQubit(index, label) {
    get()._pushHistory()
    set({
      qubits: get().qubits.map((q, i) => (i === index ? { ...q, label } : q)),
    })
  },

  updateQubit(index, patch = {}) {
    get()._pushHistory()
    set({
      qubits: get().qubits.map((q, i) => (i === index ? { ...q, ...patch } : q)),
    })
  },

  moveQubit(fromIndex, toIndex) {
    const { qubits, numQubits, gates } = get()
    if (fromIndex === toIndex) return
    if (fromIndex < 0 || fromIndex >= numQubits || toIndex < 0 || toIndex >= numQubits) return

    get()._pushHistory()

    const ordered = [...qubits]
    const [moved] = ordered.splice(fromIndex, 1)
    ordered.splice(toIndex, 0, moved)

    const mapping = new Map()
    ordered.forEach((_, newIndex) => {
      const original = qubits.findIndex((entry) => entry.id === ordered[newIndex].id)
      mapping.set(original, newIndex)
    })

    const nextGates = gates.map((gate) => {
      const nextQubits = get().qubits.length ? gate.qubits.map((qubit) => mapping.get(qubit)) : gate.qubits
      return {
        ...gate,
        row: mapping.get(gate.row),
        qubits: nextQubits,
      }
    })

    set({
      qubits: ordered,
      gates: nextGates,
    })
  },

  toggleFavoriteGate(gateId) {
    const favorites = get().favoriteGateIds
    const exists = favorites.includes(gateId)
    set({
      favoriteGateIds: exists
        ? favorites.filter((value) => value !== gateId)
        : [...favorites, gateId],
    })
  },

  registerGateUsage(gateId) {
    set({
      recentGateIds: [gateId, ...get().recentGateIds.filter((value) => value !== gateId)].slice(0, 8),
    })
  },

  addCircuitNote(col, text) {
    const value = String(text || '').trim()
    if (!value) return null
    get()._pushHistory()
    const note = { id: uuid(), col, text: value }
    set({ circuitNotes: [...get().circuitNotes, note] })
    return note.id
  },

  updateCircuitNote(noteId, text) {
    const value = String(text || '').trim()
    get()._pushHistory()
    set({
      circuitNotes: get().circuitNotes.map((note) => (
        note.id === noteId ? { ...note, text: value || note.text } : note
      )),
    })
  },

  removeCircuitNote(noteId) {
    get()._pushHistory()
    set({ circuitNotes: get().circuitNotes.filter((note) => note.id !== noteId) })
  },

  addBookmark(col, label = '') {
    const nextLabel = String(label || '').trim() || `Bookmark ${get().bookmarks.length + 1}`
    if (get().bookmarks.some((bookmark) => bookmark.col === col)) return null
    get()._pushHistory()
    const bookmark = { id: uuid(), col, label: nextLabel }
    set({ bookmarks: [...get().bookmarks, bookmark].sort((a, b) => a.col - b.col) })
    return bookmark.id
  },

  removeBookmark(bookmarkId) {
    get()._pushHistory()
    set({ bookmarks: get().bookmarks.filter((bookmark) => bookmark.id !== bookmarkId) })
  },

  // ── Selection ───────────────────────────────────────────────────
  selectGate(id, multi = false) {
    if (multi) {
      const alreadySelected = get().selectedGateIds.includes(id)
      set({
        selectedGateIds: alreadySelected
          ? get().selectedGateIds.filter((gateId) => gateId !== id)
          : [...get().selectedGateIds, id],
      })
    } else {
      set({ selectedGateIds: [id] })
    }
  },

  clearSelection() {
    set({ selectedGateIds: [] })
  },

  selectAllGates() {
    set({ selectedGateIds: get().gates.map((g) => g.id) })
  },

  setSelectedGateIds(ids = []) {
    const valid = new Set(get().gates.map((gate) => gate.id))
    set({ selectedGateIds: (ids || []).filter((id) => valid.has(id)) })
  },

  deleteSelected() {
    const ids = get().selectedGateIds
    if (!ids.length) return
    get()._pushHistory()
    set({ gates: get().gates.filter((g) => !ids.includes(g.id)), selectedGateIds: [] })
  },

  copySelected() {
    const ids = get().selectedGateIds
    set({ clipboard: get().gates.filter((g) => ids.includes(g.id)).map((g) => ({ ...g })) })
  },

  paste(colOffset = 0) {
    const clipboard = get().clipboard
    if (!clipboard.length) return
    get()._pushHistory()
    const newGates = clipboard.map((g) => ({
      ...g,
      id: uuid(),
      col: g.col + colOffset,
    }))
    set({ gates: [...get().gates, ...newGates] })
  },

  groupSelectedGates(name = '') {
    const { gates, selectedGateIds, customOperations } = get()
    const selected = gates.filter((gate) => selectedGateIds.includes(gate.id))
    if (selected.length < 2) {
      return { ok: false, error: 'Select at least two operations to create a custom operation.' }
    }

    const definition = buildCustomOperationDefinition(selected, customOperations)
    if (!definition) {
      return { ok: false, error: 'Unable to group selected operations.' }
    }

    const customOperation = {
      id: `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name: normalizeCustomOperationName(name, definition.nextNameIndex),
      qubitSpan: definition.qubitSpan,
      width: definition.width,
      templateGates: definition.templateGates,
      createdAt: Date.now(),
    }

    const remaining = gates.filter((gate) => !selectedGateIds.includes(gate.id))
    const groupedGate = createCustomGateInstance(customOperation, definition.minQubit, definition.minCol)

    get()._pushHistory()
    set({
      customOperations: [...customOperations, customOperation],
      gates: [...remaining, groupedGate],
      selectedGateIds: [groupedGate.id],
      recentGateIds: [customOperation.id, ...get().recentGateIds.filter((value) => value !== customOperation.id)].slice(0, 8),
      numCols: Math.max(get().numCols, groupedGate.col + customOperation.width + 1),
    })

    return { ok: true, customOperation, groupedGateId: groupedGate.id }
  },

  ungroupGate(gateInstanceId) {
    const { gates, customOperations } = get()
    const gate = gates.find((entry) => entry.id === gateInstanceId)
    if (!gate?.customOpId) {
      return { ok: false, error: 'Only custom operations can be ungrouped.' }
    }

    const definition = customOperations.find((operation) => operation.id === gate.customOpId)
    if (!definition?.templateGates?.length) {
      return { ok: false, error: 'Custom operation definition not found.' }
    }

    const baseRow = Math.min(...(gate.qubits || [gate.row]))
    const remaining = gates.filter((entry) => entry.id !== gate.id)
    const additions = []

    definition.templateGates.forEach((templateGate) => {
      const mappedQubits = templateGate.qubits.map((qubit) => baseRow + qubit)
      const candidate = {
        id: uuid(),
        gateId: templateGate.gateId,
        row: mappedQubits[0],
        col: gate.col + templateGate.colOffset,
        qubits: mappedQubits,
        params: clone(templateGate.params || {}),
        customOpId: templateGate.customOpId || null,
        isCustomOperation: Boolean(templateGate.customOpId),
      }
      additions.push(placeGateWithoutCollision([...remaining, ...additions], candidate))
    })

    get()._pushHistory()
    set({
      gates: [...remaining, ...additions],
      selectedGateIds: additions.map((entry) => entry.id),
      numCols: Math.max(get().numCols, ...additions.map((entry) => entry.col + 2)),
    })

    return { ok: true }
  },

  renameCustomOperation(customOpId, name) {
    const nextName = String(name || '').trim()
    if (!nextName) return { ok: false, error: 'Custom operation name cannot be empty.' }
    const definition = get().customOperations.find((operation) => operation.id === customOpId)
    if (!definition) return { ok: false, error: 'Custom operation not found.' }

    get()._pushHistory()
    set({
      customOperations: get().customOperations.map((operation) => (
        operation.id === customOpId ? { ...operation, name: nextName } : operation
      )),
      gates: get().gates.map((gate) => (
        gate.customOpId === customOpId ? { ...gate, gateId: nextName } : gate
      )),
    })

    return { ok: true }
  },

  deleteCustomOperation(customOpId) {
    const definition = get().customOperations.find((operation) => operation.id === customOpId)
    if (!definition) return { ok: false, error: 'Custom operation not found.' }

    get()._pushHistory()
    set({
      customOperations: get().customOperations.filter((operation) => operation.id !== customOpId),
      gates: get().gates.filter((gate) => gate.customOpId !== customOpId),
      selectedGateIds: get().selectedGateIds.filter((gateId) => {
        const gate = get().gates.find((entry) => entry.id === gateId)
        return gate && gate.customOpId !== customOpId
      }),
      favoriteGateIds: get().favoriteGateIds.filter((value) => value !== customOpId),
      recentGateIds: get().recentGateIds.filter((value) => value !== customOpId),
    })

    return { ok: true, name: definition.name }
  },

  // ── Bulk operations ─────────────────────────────────────────────
  loadCircuit(circuitData) {
    get()._pushHistory()
    const {
      numQubits,
      numClassical,
      gates: rawGates,
      qubits: rawQubits,
      favoriteGateIds = get().favoriteGateIds,
      recentGateIds = get().recentGateIds,
      circuitNotes = [],
      bookmarks = [],
      customOperations = [],
    } = circuitData
    const qubits = Array.from({ length: numQubits }, (_, i) => ({
      id: rawQubits?.[i]?.id || `q${i}`,
      label: rawQubits?.[i]?.label || `q[${i}]`,
      color: rawQubits?.[i]?.color || '#4589ff',
      role: rawQubits?.[i]?.role || 'data',
      locked: !!rawQubits?.[i]?.locked,
    }))
    const gates = rawGates.map((g) => ({
      id: uuid(),
      gateId: g.gateId,
      row: g.qubits[0],
      col: g.col ?? 0,
      qubits: g.qubits,
      params: g.params || {},
      customOpId: g.customOpId || null,
      isCustomOperation: !!g.customOpId,
    }))
    const numCols = Math.max(10, ...gates.map((g) => g.col + 2))
    set({
      numQubits,
      numClassical: numClassical || numQubits,
      qubits,
      gates,
      numCols,
      favoriteGateIds,
      recentGateIds,
      circuitNotes,
      bookmarks,
      customOperations,
      selectedGateIds: [],
      history: get().history,
      future: [],
    })
  },

  // Convert gate list to simulation-ready format (ordered by column)
  getSimulationOps() {
    const customMap = new Map(get().customOperations.map((operation) => [operation.id, operation]))
    const gates = [...get().gates]
    gates.sort((a, b) => a.col - b.col || a.row - b.row)
    const expanded = gates.flatMap((gate) => expandGateForSimulation(gate, customMap))
    return expanded
      .filter((gate) => gate.gateId !== 'Barrier')
      .sort((a, b) => a.col - b.col || a.row - b.row)
      .map((gate) => ({ gateId: gate.gateId, qubits: gate.qubits, params: gate.params }))
  },

  getExpandedOps() {
    const customMap = new Map(get().customOperations.map((operation) => [operation.id, operation]))
    const gates = [...get().gates].sort((a, b) => a.col - b.col || a.row - b.row)
    return gates.flatMap((gate) => expandGateForSimulation(gate, customMap))
  },
}))
