/**
 * UI state store — panels, theme, active tabs, modals.
 */
import { create } from 'zustand'

export const useUIStore = create((set, get) => ({
  // Theme
  theme: 'light',
  workspaceTitle: 'Untitled circuit',

  // Panel visibility
  showGatePanel: true,
  showCodeEditor: true,
  showVisualizations: true,
  showDebugger: false,
  showTemplates: false,
  showHardwareMap: false,
  showQEC: false,
  showPhysicsLab: false,
  showQML: false,
  showPulseEditor: false,
  showBottomPanels: true,
  showAIPanel: true,
  activeSessionId: null,
  sessionAutosaveEnabled: true,

  // Active tab in right panel
  rightPanelTab: 'code', // 'code' | 'control' | 'debugger'
  bottomPanelTab: 'probabilities', // 'probabilities' | 'sphere' | 'code' | 'control' | 'debugger' | 'insights'
  activeViz: 'probabilities', // 'probabilities' | 'qsphere' | 'bloch' | 'statevector' | 'density' | 'entanglement'

  // Code editor language
  codeLanguage: 'qasm', // 'qasm' | 'qiskit' | 'cirq' | 'pennylane' | 'braket' | 'qsharp'

  // Circuit display
  circuitZoom: 1,
  showGrid: true,
  alignmentMode: 'left', // 'freeform' | 'left' | 'layers'
  leftAlignment: true,
  inspectMode: false,
  inspectSelectionGateIds: [],
  showPhaseDisks: true,
  codePaneExpanded: false,
  gatePanelWidth: 258,
  codePanelWidth: 300,
  bottomPanelHeight: 320,
  aiPanelWidth: 320,
  bottomSplitRatio: 0.5,

  // Modals
  activeModal: null, // 'templates' | 'export' | 'import' | 'settings' | 'hardware' | 'qec' | 'physics' | 'qml' | 'pulse' | null
  modalData: null,

  // Inspector
  inspectedGate: null,

  // ── Actions ─────────────────────────────────────────────────────
  toggleTheme() {
    set({ theme: get().theme === 'dark' ? 'light' : 'dark' })
  },

  setTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light'
    set({ theme: next })
  },

  setWorkspaceTitle(title) {
    const nextTitle = typeof title === 'string' ? title.trim() : ''
    set({ workspaceTitle: nextTitle || 'Untitled circuit' })
  },

  setRightPanelTab(tab) { set({ rightPanelTab: tab }) },
  setBottomPanelTab(tab) { set({ bottomPanelTab: tab }) },
  setActiveSessionId(sessionId) { set({ activeSessionId: sessionId || null }) },
  setSessionAutosaveEnabled(v) { set({ sessionAutosaveEnabled: !!v }) },
  toggleSessionAutosave() { set({ sessionAutosaveEnabled: !get().sessionAutosaveEnabled }) },
  setActiveViz(viz) { set({ activeViz: viz }) },
  setCodeLanguage(lang) { set({ codeLanguage: lang }) },
  setCodePaneExpanded(v) { set({ codePaneExpanded: !!v }) },
  toggleCodePaneExpanded() { set({ codePaneExpanded: !get().codePaneExpanded }) },
  setShowBottomPanels(v) { set({ showBottomPanels: !!v }) },
  setShowAIPanel(v) { set({ showAIPanel: !!v }) },
  toggleBottomPanels() { set({ showBottomPanels: !get().showBottomPanels }) },
  setGatePanelWidth(width) {
    const clamped = Math.max(200, Math.min(width, 420))
    set({ gatePanelWidth: clamped })
  },
  setAIPanelWidth(width) {
    const clamped = Math.max(280, Math.min(width, 460))
    set({ aiPanelWidth: clamped })
  },
  setCodePanelWidth(width) {
    const clamped = Math.max(260, Math.min(width, 620))
    set({ codePanelWidth: clamped, codePaneExpanded: clamped >= 380 })
  },
  setBottomPanelHeight(height) {
    const clamped = Math.max(180, Math.min(height, 520))
    set({ bottomPanelHeight: clamped })
  },
  setBottomSplitRatio(ratio) {
    const clamped = Math.max(0.25, Math.min(ratio, 0.75))
    set({ bottomSplitRatio: clamped })
  },
  adjustGatePanelWidth(delta) {
    get().setGatePanelWidth(get().gatePanelWidth + delta)
  },
  adjustCodePanelWidth(delta) {
    get().setCodePanelWidth(get().codePanelWidth + delta)
  },
  adjustBottomPanelHeight(delta) {
    get().setBottomPanelHeight(get().bottomPanelHeight + delta)
  },
  adjustAIPanelWidth(delta) {
    get().setAIPanelWidth(get().aiPanelWidth + delta)
  },
  resetLayoutSizing() {
    set({
      gatePanelWidth: 258,
      codePanelWidth: 300,
      bottomPanelHeight: 320,
      aiPanelWidth: 320,
      bottomSplitRatio: 0.5,
      codePaneExpanded: false,
    })
  },

  togglePanel(panel) {
    set({ [panel]: !get()[panel] })
  },

  setCircuitZoom(z) { set({ circuitZoom: z }) },
  setAlignmentMode(mode) {
    const next = ['freeform', 'left', 'layers'].includes(mode) ? mode : 'left'
    set({ alignmentMode: next, leftAlignment: next !== 'freeform' })
  },
  setLeftAlignment(v) {
    const next = !!v ? 'left' : 'freeform'
    set({ leftAlignment: !!v, alignmentMode: next })
  },
  toggleInspectMode() {
    const next = !get().inspectMode
    set({ inspectMode: next, inspectSelectionGateIds: next ? get().inspectSelectionGateIds : [] })
  },
  setInspectSelectionGateIds(ids = []) {
    set({ inspectSelectionGateIds: Array.from(new Set((ids || []).filter(Boolean))) })
  },
  clearInspectSelection() { set({ inspectSelectionGateIds: [] }) },
  toggleInspectSelectionGateId(gateId) {
    const current = get().inspectSelectionGateIds
    if (current.includes(gateId)) {
      set({ inspectSelectionGateIds: current.filter((id) => id !== gateId) })
      return
    }
    set({ inspectSelectionGateIds: [...current, gateId] })
  },
  setShowPhaseDisks(v) { set({ showPhaseDisks: !!v }) },
  toggleShowPhaseDisks() { set({ showPhaseDisks: !get().showPhaseDisks }) },

  openModal(modal, data = null) { set({ activeModal: modal, modalData: data }) },
  closeModal() { set({ activeModal: null, modalData: null }) },

  inspectGate(gate) { set({ inspectedGate: gate }) },
  clearInspection() { set({ inspectedGate: null }) },
}))

export default useUIStore
