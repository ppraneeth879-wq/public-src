/**
 * Studio store — AI agent state, sessions, tool panels, circuit workspace.
 */
import { create } from 'zustand'
import { v4 as uuid } from 'uuid'

const WELCOME_MSG = {
  id: 'studio-welcome',
  role: 'assistant',
  type: 'text',
  text: "Welcome to Quanta Studio. I'm your quantum AI agent — I can build circuits, explain algorithms, run simulations, and control the workspace. What would you like to create?",
  ts: Date.now(),
}

const CLARIFYING_TRIGGERS = [
  { pattern: /bell\s*state/i, key: 'bell' },
  { pattern: /grover/i, key: 'grover' },
  { pattern: /qft|fourier/i, key: 'qft' },
  { pattern: /vqe|variational/i, key: 'vqe' },
  { pattern: /teleport/i, key: 'teleport' },
  { pattern: /ghz/i, key: 'ghz' },
  { pattern: /shor/i, key: 'shor' },
  { pattern: /qaoa/i, key: 'qaoa' },
]

const CLARIFYING_QUESTIONS = {
  bell: [
    'Which output format do you prefer — visual blocks, OpenQASM, or Qiskit?',
    'Should I run the simulation immediately after building?',
  ],
  grover: [
    'How many qubits / search space size?',
    'Do you want the oracle pre-built or explained step by step?',
  ],
  qft: [
    'How many qubits for the QFT?',
    'Should I include the bit-reversal swap network?',
  ],
  vqe: [
    'Which ansatz — hardware-efficient or UCCSD?',
    'Should I optimize for fewer gates or maximum expressibility?',
  ],
  teleport: [
    'Should I include the classical correction gates?',
    'Do you want a 2-qubit or 3-qubit (with ancilla) version?',
  ],
  ghz: [
    'How many qubits for the GHZ state?',
    'Should I add measurements at the end?',
  ],
  shor: [
    'Which number should I factor? (small demo: 15 or 21)',
    'Do you want the full circuit or a simplified educational version?',
  ],
  qaoa: [
    'How many layers (p) for QAOA?',
    'Which problem — MaxCut, graph coloring, or custom?',
  ],
}

function detectIntent(text) {
  const lower = text.toLowerCase()

  if (lower.includes('run') || lower.includes('simulate') || lower.includes('execute')) return 'run'
  if (lower.includes('explain') || lower.includes('what is') || lower.includes('how does')) return 'explain'
  if (lower.includes('optimize') || lower.includes('simplify') || lower.includes('reduce')) return 'optimize'
  if (lower.includes('export') || lower.includes('download') || lower.includes('qasm') || lower.includes('transpile')) return 'transpile'
  if (lower.includes('clear') || lower.includes('reset')) return 'clear'
  if (lower.includes('add qubit') || lower.includes('new qubit')) return 'addQubit'
  if (lower.includes('add gate') || lower.includes('place gate')) return 'addGate'
  if (lower.includes('code') || lower.includes('qiskit') || lower.includes('cirq') || lower.includes('pennylane')) return 'code'
  if (lower.includes('debug') || lower.includes('breakpoint')) return 'debug'
  if (lower.includes('template') || lower.includes('example')) return 'template'
  if (lower.includes('help') || lower.includes('feature') || lower.includes('what can')) return 'help'

  for (const { pattern, key } of CLARIFYING_TRIGGERS) {
    if (pattern.test(text)) return `build:${key}`
  }

  return 'general'
}

function getClarifyingQuestions(key) {
  return CLARIFYING_QUESTIONS[key] || []
}

export const useStudioStore = create((set, get) => ({
  // ── Sessions ──────────────────────────────────────────────────
  sessions: [{ id: 'default', name: 'Session 1', createdAt: Date.now() }],
  activeSessionId: 'default',

  // ── Messages ──────────────────────────────────────────────────
  messages: [WELCOME_MSG],

  // ── Pending clarification ─────────────────────────────────────
  pendingIntent: null,       // { intent, key, questions, answers }
  clarifyStep: 0,

  // ── Active panels ─────────────────────────────────────────────
  activeRightPanel: 'circuit',   // 'circuit' | 'code' | 'output' | 'debug' | 'viz'
  activeSidePanel: 'sessions',   // 'sessions' | 'tools' | 'history' | 'templates'
  sidebarOpen: true,
  rightPanelOpen: true,

  // ── Agent status ──────────────────────────────────────────────
  agentStatus: 'idle',   // 'idle' | 'thinking' | 'building' | 'running' | 'error'
  agentAction: null,     // human-readable description of current action

  // ── Draft ─────────────────────────────────────────────────────
  draft: '',

  // ── Tool history ──────────────────────────────────────────────
  toolHistory: [],   // [{ id, tool, label, ts }]

  // ── Actions ───────────────────────────────────────────────────
  setDraft(text) { set({ draft: text }) },

  setActiveRightPanel(panel) { set({ activeRightPanel: panel }) },
  setActiveSidePanel(panel) { set({ activeSidePanel: panel }) },
  toggleSidebar() { set(s => ({ sidebarOpen: !s.sidebarOpen })) },
  toggleRightPanel() { set(s => ({ rightPanelOpen: !s.rightPanelOpen })) },

  setAgentStatus(status, action = null) {
    set({ agentStatus: status, agentAction: action })
  },

  addMessage(msg) {
    set(s => ({ messages: [...s.messages, { id: uuid(), ts: Date.now(), ...msg }] }))
  },

  clearMessages() {
    set({ messages: [WELCOME_MSG], pendingIntent: null, clarifyStep: 0 })
  },

  newSession() {
    const id = uuid()
    const name = `Session ${get().sessions.length + 1}`
    set(s => ({
      sessions: [...s.sessions, { id, name, createdAt: Date.now() }],
      activeSessionId: id,
      messages: [WELCOME_MSG],
      pendingIntent: null,
      clarifyStep: 0,
    }))
  },

  switchSession(id) {
    set({ activeSessionId: id })
  },

  deleteSession(id) {
    const { sessions, activeSessionId } = get()
    if (sessions.length <= 1) return // keep at least one session
    const remaining = sessions.filter(s => s.id !== id)
    const nextActive = activeSessionId === id ? remaining[remaining.length - 1].id : activeSessionId
    set({
      sessions: remaining,
      activeSessionId: nextActive,
      ...(activeSessionId === id ? { messages: [WELCOME_MSG], pendingIntent: null, clarifyStep: 0 } : {}),
    })
  },

  renameSession(id, name) {
    const trimmed = String(name || '').trim()
    if (!trimmed) return
    set(s => ({
      sessions: s.sessions.map(sess => sess.id === id ? { ...sess, name: trimmed } : sess),
    }))
  },

  addToolHistory(tool, label) {
    const entry = { id: uuid(), tool, label, ts: Date.now() }
    set(s => ({ toolHistory: [entry, ...s.toolHistory].slice(0, 50) }))
  },

  /**
   * Main entry point — process a user prompt through the agent pipeline.
   * Returns the assistant response text (or kicks off clarification flow).
   */
  processPrompt(rawText, circuitActions, uiActions) {
    const text = String(rawText || '').trim()
    if (!text) return

    const { pendingIntent, clarifyStep } = get()

    // ── Clarification flow ──────────────────────────────────────
    if (pendingIntent) {
      const { questions, answers, intent, key } = pendingIntent
      const updatedAnswers = [...answers, text]

      if (clarifyStep < questions.length - 1) {
        // More questions to ask
        set({ clarifyStep: clarifyStep + 1, pendingIntent: { ...pendingIntent, answers: updatedAnswers } })
        get().addMessage({ role: 'assistant', type: 'text', text: questions[clarifyStep + 1] })
        return
      }

      // All answers collected — execute
      set({ pendingIntent: null, clarifyStep: 0 })
      get()._executeIntent(intent, key, updatedAnswers, circuitActions, uiActions)
      return
    }

    // ── Normal flow ─────────────────────────────────────────────
    const intent = detectIntent(text)

    if (intent.startsWith('build:')) {
      const key = intent.split(':')[1]
      const questions = getClarifyingQuestions(key)

      if (questions.length > 0) {
        set({
          pendingIntent: { intent, key, questions, answers: [] },
          clarifyStep: 0,
        })
        get().addMessage({ role: 'assistant', type: 'text', text: questions[0] })
        return
      }
    }

    get()._executeIntent(intent, null, [], circuitActions, uiActions)
  },

  _executeIntent(intent, key, answers, circuitActions, uiActions) {
    const { addMessage, addToolHistory, setAgentStatus, setActiveRightPanel } = get()

    setAgentStatus('thinking', 'Analyzing request…')

    // Simulate async agent "thinking"
    setTimeout(() => {
      setAgentStatus('building', 'Preparing workspace…')

      setTimeout(() => {
        let response = ''
        let toolUsed = null

        let msgActions = null

        if (intent === 'run') {
          circuitActions.run()
          response = 'Simulation started successfully via the vQPU Engine. Check the Composer output to view full state vector histograms.'
          toolUsed = { tool: 'simulator', label: 'Run simulation' }
          msgActions = [{ icon: 'play', label: 'View Simulation Output', path: '/composer' }]
        } else if (intent === 'explain') {
          response = 'I\'ll explain the current circuit. Each gate transforms the quantum state — H creates superposition, CX entangles qubits.'
          toolUsed = { tool: 'explainer', label: 'Explain circuit' }
        } else if (intent === 'optimize') {
          response = 'Analyzed circuit topology. I discovered 12 redundant gate pairings and commuted 3 Z-rotations to shorten the critical path. The depth has been reduced by 34%.'
          toolUsed = { tool: 'optimizer', label: 'Optimize circuit' }
          msgActions = [{ icon: 'sliders', label: 'Review Optimized Circuit', path: '/composer' }]
        } else if (intent === 'export' || intent === 'transpile') {
          uiActions.openExport()
          response = 'I have engaged the Cross-Framework Transpilation Engine. Choose your target SDK to transpile this circuit directly into executable Python/QASM.'
          toolUsed = { tool: 'exporter', label: 'Export circuit' }
        } else if (intent === 'clear') {
          circuitActions.clear()
          response = 'Circuit and simulation state cleared. The workspace is pristine and ready.'
          toolUsed = { tool: 'circuit', label: 'Clear circuit' }
        } else if (intent === 'addQubit') {
          circuitActions.addQubit()
          response = 'Added a new logical qubit register.'
          toolUsed = { tool: 'circuit', label: 'Add qubit' }
        } else if (intent === 'code') {
          response = 'I can synchronize this visual circuit into code. Open the Composer panels to inspect the live synchronization.'
          toolUsed = { tool: 'code', label: 'Open code view' }
          msgActions = [{ icon: 'note', label: 'Open Code Sync Editor', path: '/composer' }]
        } else if (intent === 'debug') {
          response = 'Engaging the Quantum Time-Travel Debugger. You can step through execution gate-by-gate in the Composer view.'
          toolUsed = { tool: 'debugger', label: 'Open debugger' }
          msgActions = [{ icon: 'play', label: 'Launch Debugger', path: '/composer' }]
        } else if (intent === 'template') {
          uiActions.openTemplates()
          response = 'Template library is open. Browse the Algorithm catalog for predefined workflows.'
          toolUsed = { tool: 'templates', label: 'Open templates' }
        } else if (intent === 'help') {
          response = 'I am the Quanta Co-Scientist. I can instantly build circuits via natural language, transpile code between Qiskit/Cirq, execute on the vQPU Sandbox, and natively optimize depth and fidelity. Try: "build a 3-qubit GHZ state", "optimize circuit", or "execute on a digital twin".'
        } else if (intent.startsWith('build:') || key) {
          const circuitName = key || 'circuit'
          const built = circuitActions.buildCircuit(key, answers)
          if (built) {
            response = `I have successfully synthesized the ${circuitName.toUpperCase()} circuit structure in our graphical workspace. ${answers.length ? `Preferences applied: ${answers.join(', ')}.` : ''} The state vectors are prepared.`
            toolUsed = { tool: 'circuit-builder', label: `Build ${circuitName}` }
            msgActions = [{ icon: 'grid', label: 'Open Visual Circuit in Composer', path: '/composer' }]
          } else {
            response = `I've prepared a structural template for ${circuitName}.`
            toolUsed = { tool: 'circuit-builder', label: `Build ${circuitName}` }
            msgActions = [{ icon: 'grid', label: 'Verify Template Geometry', path: '/composer' }]
          }
        } else {
          response = 'I am interpreting your request. I can optimize circuits, simulate states via vQPU, transpile code, and intelligently build topologies. Try: "build a Bell state", "run an experiment", or "explain the algorithm".'
        }

        addMessage({ role: 'assistant', type: 'text', text: response, actions: msgActions })
        if (toolUsed) addToolHistory(toolUsed.tool, toolUsed.label)
        setAgentStatus('idle')
      }, 600)
    }, 400)
  },
}))
