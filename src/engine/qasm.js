/**
 * OpenQASM 2.0 parser and generator.
 * Bi-directional: circuit state ↔ QASM string.
 */

// ── Generator: circuit state → QASM string ──────────────────────────

export function circuitToQASM(numQubits, numClassical, gates) {
  const lines = [
    'OPENQASM 2.0;',
    'include "qelib1.inc";',
    '',
    `qreg q[${numQubits}];`,
    `creg c[${numClassical || numQubits}];`,
    '',
  ]

  // Group gates by column (time step)
  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  const sortedCols = Object.keys(byCol).map(Number).sort((a, b) => a - b)

  for (const col of sortedCols) {
    for (const g of byCol[col]) {
      const line = gateToQASMLine(g)
      if (line) lines.push(line)
    }
  }

  return lines.join('\n')
}

function gateToQASMLine(g) {
  const qubits = g.qubits || [g.row]
  const id = g.gateId.toLowerCase()

  // Measurement
  if (g.gateId === 'M' || g.gateId === 'measure') {
    return `measure q[${qubits[0]}] -> c[${qubits[0]}];`
  }

  // Barrier
  if (g.gateId === 'Barrier') {
    return `barrier q[${qubits.join('], q[')}];`
  }

  // Reset
  if (g.gateId === 'Reset') {
    return `reset q[${qubits[0]}];`
  }

  // Single-qubit gates
  const simpleGates = ['h', 'x', 'y', 'z', 's', 'sdg', 't', 'tdg', 'i', 'id']
  if (simpleGates.includes(id)) {
    return `${id === 'i' ? 'id' : id} q[${qubits[0]}];`
  }

  // Parameterized single-qubit
  if (['rx', 'ry', 'rz'].includes(id)) {
    const theta = g.params?.theta ?? 0
    return `${id}(${formatAngle(theta)}) q[${qubits[0]}];`
  }

  if (id === 'p') {
    const lambda = g.params?.lambda ?? 0
    return `p(${formatAngle(lambda)}) q[${qubits[0]}];`
  }

  if (id === 'u' || id === 'u3') {
    const { theta = 0, phi = 0, lambda: lam = 0 } = g.params || {}
    return `u3(${formatAngle(theta)},${formatAngle(phi)},${formatAngle(lam)}) q[${qubits[0]}];`
  }

  // Two-qubit gates
  if (id === 'cx' || id === 'cnot') {
    return `cx q[${qubits[0]}], q[${qubits[1]}];`
  }
  if (id === 'cy') return `cy q[${qubits[0]}], q[${qubits[1]}];`
  if (id === 'cz') return `cz q[${qubits[0]}], q[${qubits[1]}];`
  if (id === 'ch') return `ch q[${qubits[0]}], q[${qubits[1]}];`
  if (id === 'swap') return `swap q[${qubits[0]}], q[${qubits[1]}];`

  // Three-qubit
  if (id === 'ccx' || id === 'toffoli') {
    return `ccx q[${qubits[0]}], q[${qubits[1]}], q[${qubits[2]}];`
  }

  // Parameterized two-qubit
  if (['crx', 'cry', 'crz', 'rxx', 'rzz'].includes(id)) {
    const theta = g.params?.theta ?? 0
    return `${id}(${formatAngle(theta)}) q[${qubits[0]}], q[${qubits[1]}];`
  }

  return `// unknown gate: ${g.gateId}`
}

function formatAngle(val) {
  // Detect common multiples of pi
  const ratio = val / Math.PI
  if (Math.abs(ratio) < 1e-10) return '0'
  if (Math.abs(ratio - 1) < 1e-10) return 'pi'
  if (Math.abs(ratio + 1) < 1e-10) return '-pi'
  if (Math.abs(ratio - 0.5) < 1e-10) return 'pi/2'
  if (Math.abs(ratio + 0.5) < 1e-10) return '-pi/2'
  if (Math.abs(ratio - 0.25) < 1e-10) return 'pi/4'
  if (Math.abs(ratio + 0.25) < 1e-10) return '-pi/4'
  return val.toFixed(6)
}

// ── Parser: QASM string → circuit state ─────────────────────────────

export function qasmToCircuit(qasmStr) {
  const lines = qasmStr.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//'))
  let numQubits = 0
  let numClassical = 0
  const gates = []
  let col = 0
  const colByQubit = {}

  for (const line of lines) {
    // Skip header
    if (line.startsWith('OPENQASM') || line.startsWith('include')) continue

    // Parse qreg
    const qregMatch = line.match(/^qreg\s+\w+\[(\d+)\];/)
    if (qregMatch) {
      numQubits = Math.max(numQubits, parseInt(qregMatch[1]))
      continue
    }

    // Parse creg
    const cregMatch = line.match(/^creg\s+\w+\[(\d+)\];/)
    if (cregMatch) {
      numClassical = Math.max(numClassical, parseInt(cregMatch[1]))
      continue
    }

    // Parse gate operations
    const gateInfo = parseGateLine(line)
    if (gateInfo) {
      // Determine column based on qubit availability
      let maxCol = 0
      for (const q of gateInfo.qubits) {
        maxCol = Math.max(maxCol, colByQubit[q] || 0)
      }
      gateInfo.col = maxCol
      for (const q of gateInfo.qubits) {
        colByQubit[q] = maxCol + 1
      }
      gates.push(gateInfo)
    }
  }

  return { numQubits, numClassical, gates }
}

export function qiskitToCircuit(source) {
  const lines = source
    .split('\n')
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter(Boolean)

  let numQubits = 0
  let numClassical = 0
  const gates = []
  const colByQubit = {}

  const allocMatch = source.match(/QuantumCircuit\(([^)]*)\)/)
  if (allocMatch) {
    const parts = allocMatch[1].split(',').map((part) => part.trim())
    numQubits = Number(parts[0]) || 0
    numClassical = Number(parts[1]) || numQubits
  }

  for (const line of lines) {
    if (!line.startsWith('qc.')) continue

    const callMatch = line.match(/^qc\.(\w+)\((.*)\)$/)
    if (!callMatch) continue

    const method = callMatch[1].toLowerCase()
    const args = splitArgs(callMatch[2])

    const gateInfo = parseQiskitCall(method, args)
    if (!gateInfo) continue

    let col = 0
    for (const q of gateInfo.qubits) {
      col = Math.max(col, colByQubit[q] || 0)
    }
    gateInfo.col = col
    for (const q of gateInfo.qubits) {
      colByQubit[q] = col + 1
      numQubits = Math.max(numQubits, q + 1)
    }
    gates.push(gateInfo)
  }

  return {
    numQubits: Math.max(numQubits, 1),
    numClassical: Math.max(numClassical, numQubits || 1),
    gates,
  }
}

export function cirqToCircuit(source) {
  const lines = source
    .split('\n')
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter(Boolean)

  let numQubits = 0
  const gates = []
  const colByQubit = {}

  const allocMatch = source.match(/LineQubit\.range\((\d+)\)/)
  if (allocMatch) {
    numQubits = Number(allocMatch[1]) || 0
  }

  const enqueueGate = (gateInfo) => {
    if (!gateInfo) return
    let col = 0
    for (const q of gateInfo.qubits) {
      col = Math.max(col, colByQubit[q] || 0)
    }
    gateInfo.col = col
    for (const q of gateInfo.qubits) {
      colByQubit[q] = col + 1
      numQubits = Math.max(numQubits, q + 1)
    }
    gates.push(gateInfo)
  }

  for (const line of lines) {
    if (!line.includes('cirq.')) continue

    const appendMatch = line.match(/circuit\.append\(\[(.*)\]\)$/)
    if (appendMatch) {
      const entries = splitArgs(appendMatch[1])
      for (const entry of entries) {
        enqueueGate(parseCirqOperation(entry.trim()))
      }
      continue
    }

    enqueueGate(parseCirqOperation(line))
  }

  return {
    numQubits: Math.max(numQubits, 1),
    numClassical: Math.max(numQubits, 1),
    gates,
  }
}

export function braketToCircuit(source) {
  const lines = source
    .split('\n')
    .map((line) => line.replace(/#.*$/, '').trim())
    .filter(Boolean)

  let numQubits = 0
  const gates = []
  const colByQubit = {}

  const addGate = (gateInfo) => {
    if (!gateInfo) return
    let col = 0
    for (const q of gateInfo.qubits) {
      col = Math.max(col, colByQubit[q] || 0)
    }
    gateInfo.col = col
    for (const q of gateInfo.qubits) {
      colByQubit[q] = col + 1
      numQubits = Math.max(numQubits, q + 1)
    }
    gates.push(gateInfo)
  }

  for (const line of lines) {
    const callMatch = line.match(/^circuit\.(\w+)\((.*)\)$/)
    if (!callMatch) continue

    const method = callMatch[1].toLowerCase()
    const args = splitArgs(callMatch[2])
    const q0 = parseQubitArg(args[0])
    const q1 = parseQubitArg(args[1])

    if (method === 'h' && q0 !== null) addGate({ gateId: 'H', qubits: [q0], params: {} })
    if (method === 'x' && q0 !== null) addGate({ gateId: 'X', qubits: [q0], params: {} })
    if (method === 'y' && q0 !== null) addGate({ gateId: 'Y', qubits: [q0], params: {} })
    if (method === 'z' && q0 !== null) addGate({ gateId: 'Z', qubits: [q0], params: {} })
    if (method === 'cnot' && q0 !== null && q1 !== null) addGate({ gateId: 'CX', qubits: [q0, q1], params: {} })
    if (method === 'cz' && q0 !== null && q1 !== null) addGate({ gateId: 'CZ', qubits: [q0, q1], params: {} })
    if (method === 'swap' && q0 !== null && q1 !== null) addGate({ gateId: 'Swap', qubits: [q0, q1], params: {} })
    if (method === 'rx' && q0 !== null) addGate({ gateId: 'Rx', qubits: [q0], params: { theta: parseAngle(args[1] || '0') } })
    if (method === 'ry' && q0 !== null) addGate({ gateId: 'Ry', qubits: [q0], params: { theta: parseAngle(args[1] || '0') } })
    if (method === 'rz' && q0 !== null) addGate({ gateId: 'Rz', qubits: [q0], params: { theta: parseAngle(args[1] || '0') } })
  }

  return {
    numQubits: Math.max(numQubits, 1),
    numClassical: Math.max(numQubits, 1),
    gates,
  }
}

function splitArgs(value) {
  const result = []
  let current = ''
  let depth = 0
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i]
    if (char === '(') depth += 1
    if (char === ')') depth -= 1
    if (char === ',' && depth === 0) {
      result.push(current.trim())
      current = ''
      continue
    }
    current += char
  }
  if (current.trim()) result.push(current.trim())
  return result
}

function parseQubitArg(raw) {
  const direct = Number(raw)
  if (Number.isInteger(direct)) return direct
  const match = String(raw).match(/\[(\d+)\]/)
  if (match) return Number(match[1])
  return null
}

function parseQiskitCall(method, args) {
  const simpleMap = {
    h: 'H',
    x: 'X',
    y: 'Y',
    z: 'Z',
    s: 'S',
    sdg: 'Sdg',
    t: 'T',
    tdg: 'Tdg',
    id: 'I',
  }

  if (simpleMap[method]) {
    const q = parseQubitArg(args[0])
    if (q === null) return null
    return { gateId: simpleMap[method], qubits: [q], params: {} }
  }

  if (method === 'measure') {
    const q = parseQubitArg(args[0])
    if (q === null) return null
    return { gateId: 'M', qubits: [q], params: {} }
  }

  if (method === 'reset') {
    const q = parseQubitArg(args[0])
    if (q === null) return null
    return { gateId: 'Reset', qubits: [q], params: {} }
  }

  if (method === 'barrier') {
    const qubits = args.map(parseQubitArg).filter((q) => q !== null)
    if (qubits.length === 0) return null
    return { gateId: 'Barrier', qubits, params: {} }
  }

  const twoQubitMap = {
    cx: 'CX',
    cy: 'CY',
    cz: 'CZ',
    ch: 'CH',
    swap: 'Swap',
  }
  if (twoQubitMap[method]) {
    const q0 = parseQubitArg(args[0])
    const q1 = parseQubitArg(args[1])
    if (q0 === null || q1 === null) return null
    return { gateId: twoQubitMap[method], qubits: [q0, q1], params: {} }
  }

  if (method === 'ccx') {
    const q0 = parseQubitArg(args[0])
    const q1 = parseQubitArg(args[1])
    const q2 = parseQubitArg(args[2])
    if (q0 === null || q1 === null || q2 === null) return null
    return { gateId: 'CCX', qubits: [q0, q1, q2], params: {} }
  }

  if (method === 'p') {
    const theta = parseAngle(args[0] || '0')
    const q = parseQubitArg(args[1])
    if (q === null) return null
    return { gateId: 'P', qubits: [q], params: { lambda: theta } }
  }

  if (['rx', 'ry', 'rz'].includes(method)) {
    const theta = parseAngle(args[0] || '0')
    const q = parseQubitArg(args[1])
    if (q === null) return null
    return { gateId: normalizeGateName(method), qubits: [q], params: { theta } }
  }

  if (method === 'u') {
    const theta = parseAngle(args[0] || '0')
    const phi = parseAngle(args[1] || '0')
    const lambda = parseAngle(args[2] || '0')
    const q = parseQubitArg(args[3])
    if (q === null) return null
    return { gateId: 'U', qubits: [q], params: { theta, phi, lambda } }
  }

  return null
}

function parseCirqOperation(operation) {
  const simple = operation.match(/^cirq\.(H|X|Y|Z|I)\((.+)\)$/)
  if (simple) {
    const q = parseQubitArg(simple[2])
    if (q === null) return null
    return { gateId: simple[1], qubits: [q], params: {} }
  }

  const twoQubit = operation.match(/^cirq\.(CNOT|CZ|SWAP)\((.+),\s*(.+)\)$/)
  if (twoQubit) {
    const q0 = parseQubitArg(twoQubit[2])
    const q1 = parseQubitArg(twoQubit[3])
    if (q0 === null || q1 === null) return null
    const map = { CNOT: 'CX', CZ: 'CZ', SWAP: 'Swap' }
    return { gateId: map[twoQubit[1]], qubits: [q0, q1], params: {} }
  }

  const threeQubit = operation.match(/^cirq\.CCX\((.+),\s*(.+),\s*(.+)\)$/)
  if (threeQubit) {
    const q0 = parseQubitArg(threeQubit[1])
    const q1 = parseQubitArg(threeQubit[2])
    const q2 = parseQubitArg(threeQubit[3])
    if (q0 === null || q1 === null || q2 === null) return null
    return { gateId: 'CCX', qubits: [q0, q1, q2], params: {} }
  }

  const measure = operation.match(/^cirq\.measure\((.+)\)$/)
  if (measure) {
    const q = parseQubitArg(measure[1])
    if (q === null) return null
    return { gateId: 'M', qubits: [q], params: {} }
  }

  const rotation = operation.match(/^cirq\.(rx|ry|rz)\(([^)]+)\)\((.+)\)$/i)
  if (rotation) {
    const q = parseQubitArg(rotation[3])
    if (q === null) return null
    const gateId = normalizeGateName(rotation[1])
    return { gateId, qubits: [q], params: { theta: parseAngle(rotation[2]) } }
  }

  return null
}

function parseGateLine(line) {
  // Remove trailing semicolon
  let l = line.replace(/;$/, '').trim()

  // Measurement: measure q[0] -> c[0]
  const measMatch = l.match(/^measure\s+q\[(\d+)\]\s*->\s*c\[(\d+)\]/)
  if (measMatch) {
    return { gateId: 'M', qubits: [parseInt(measMatch[1])], params: {} }
  }

  // Barrier
  const barMatch = l.match(/^barrier\s+(.+)/)
  if (barMatch) {
    const qubits = [...barMatch[1].matchAll(/q\[(\d+)\]/g)].map((m) => parseInt(m[1]))
    return { gateId: 'Barrier', qubits, params: {} }
  }

  // Reset
  const resetMatch = l.match(/^reset\s+q\[(\d+)\]/)
  if (resetMatch) {
    return { gateId: 'Reset', qubits: [parseInt(resetMatch[1])], params: {} }
  }

  // Gate with parameters: rx(pi/2) q[0]
  const paramGateMatch = l.match(/^(\w+)\(([^)]*)\)\s+(.+)/)
  if (paramGateMatch) {
    const name = paramGateMatch[1]
    const paramStr = paramGateMatch[2]
    const qubitStr = paramGateMatch[3]
    const qubits = [...qubitStr.matchAll(/q\[(\d+)\]/g)].map((m) => parseInt(m[1]))
    const paramValues = paramStr.split(',').map((p) => parseAngle(p.trim()))

    const gateId = normalizeGateName(name)
    let params = {}
    if (['rx', 'ry', 'rz', 'crx', 'cry', 'crz', 'rxx', 'rzz'].includes(name.toLowerCase())) {
      params = { theta: paramValues[0] }
    } else if (name.toLowerCase() === 'p') {
      params = { lambda: paramValues[0] }
    } else if (['u3', 'u'].includes(name.toLowerCase())) {
      params = { theta: paramValues[0], phi: paramValues[1] || 0, lambda: paramValues[2] || 0 }
    }

    return { gateId, qubits, params }
  }

  // Simple gate: h q[0], cx q[0], q[1]
  const simpleMatch = l.match(/^(\w+)\s+(.+)/)
  if (simpleMatch) {
    const name = simpleMatch[1]
    const qubitStr = simpleMatch[2]
    const qubits = [...qubitStr.matchAll(/q\[(\d+)\]/g)].map((m) => parseInt(m[1]))
    const gateId = normalizeGateName(name)
    return { gateId, qubits, params: {} }
  }

  return null
}

function normalizeGateName(name) {
  const map = {
    h: 'H', x: 'X', y: 'Y', z: 'Z',
    s: 'S', sdg: 'Sdg', t: 'T', tdg: 'Tdg',
    id: 'I', i: 'I',
    cx: 'CX', cnot: 'CX', cy: 'CY', cz: 'CZ', ch: 'CH',
    swap: 'Swap', ccx: 'CCX', toffoli: 'CCX',
    rx: 'Rx', ry: 'Ry', rz: 'Rz',
    p: 'P', u: 'U', u3: 'U',
    crx: 'CRx', cry: 'CRy', crz: 'CRz',
    rxx: 'RXX', rzz: 'RZZ',
    rccx: 'RCCX', rc3x: 'RC3X',
    measure: 'M', barrier: 'Barrier', reset: 'Reset',
  }
  return map[name.toLowerCase()] || name
}

function parseAngle(str) {
  let s = str.trim().replace(/np\.pi/g, 'pi').replace(/math\.pi/g, 'pi')
  let sign = 1
  if (s.startsWith('-')) { sign = -1; s = s.slice(1).trim() }

  if (s === 'pi') return sign * Math.PI
  if (s.match(/^pi\s*\/\s*(\d+)$/)) {
    const d = parseInt(s.match(/^pi\s*\/\s*(\d+)$/)[1])
    return sign * Math.PI / d
  }
  if (s.match(/^(\d+)\s*\*?\s*pi$/)) {
    const n = parseInt(s.match(/^(\d+)\s*\*?\s*pi$/)[1])
    return sign * n * Math.PI
  }

  const num = parseFloat(s)
  return isNaN(num) ? 0 : sign * num
}

// ── Multi-framework transpilation ───────────────────────────────────

export function circuitToQiskit(numQubits, numClassical, gates) {
  const lines = [
    'from qiskit import QuantumCircuit',
    '',
    `qc = QuantumCircuit(${numQubits}, ${numClassical || numQubits})`,
    '',
  ]

  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  for (const col of Object.keys(byCol).map(Number).sort((a, b) => a - b)) {
    for (const g of byCol[col]) {
      const line = gateToQiskitLine(g)
      if (line) lines.push(line)
    }
  }

  return lines.join('\n')
}

function gateToQiskitLine(g) {
  const q = g.qubits || [g.row]
  const id = g.gateId

  if (id === 'M') return `qc.measure(${q[0]}, ${q[0]})`
  if (id === 'Barrier') return `qc.barrier(${q.join(', ')})`
  if (id === 'Reset') return `qc.reset(${q[0]})`

  const simple = { H: 'h', X: 'x', Y: 'y', Z: 'z', S: 's', Sdg: 'sdg', T: 't', Tdg: 'tdg', I: 'id' }
  if (simple[id]) return `qc.${simple[id]}(${q[0]})`

  if (id === 'CX') return `qc.cx(${q[0]}, ${q[1]})`
  if (id === 'CY') return `qc.cy(${q[0]}, ${q[1]})`
  if (id === 'CZ') return `qc.cz(${q[0]}, ${q[1]})`
  if (id === 'CH') return `qc.ch(${q[0]}, ${q[1]})`
  if (id === 'Swap') return `qc.swap(${q[0]}, ${q[1]})`
  if (id === 'CCX') return `qc.ccx(${q[0]}, ${q[1]}, ${q[2]})`

  if (['Rx', 'Ry', 'Rz'].includes(id)) {
    return `qc.${id.toLowerCase()}(${g.params?.theta ?? 0}, ${q[0]})`
  }
  if (id === 'P') return `qc.p(${g.params?.lambda ?? 0}, ${q[0]})`
  if (id === 'U') return `qc.u(${g.params?.theta ?? 0}, ${g.params?.phi ?? 0}, ${g.params?.lambda ?? 0}, ${q[0]})`

  return `# ${id} — not directly supported`
}

export function circuitToCirq(numQubits, gates) {
  const lines = [
    'import cirq',
    '',
    `qubits = cirq.LineQubit.range(${numQubits})`,
    'circuit = cirq.Circuit()',
    '',
  ]

  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  for (const col of Object.keys(byCol).map(Number).sort((a, b) => a - b)) {
    const moment = []
    for (const g of byCol[col]) {
      const entry = gateToCirq(g)
      if (entry) moment.push(entry)
    }
    if (moment.length) {
      lines.push(`circuit.append([${moment.join(', ')}])`)
    }
  }

  return lines.join('\n')
}

function gateToCirq(g) {
  const q = (g.qubits || [g.row]).map((i) => `qubits[${i}]`)
  const id = g.gateId
  const map = { H: 'H', X: 'X', Y: 'Y', Z: 'Z', S: 'S', T: 'T', I: 'I' }
  if (map[id]) return `cirq.${map[id]}(${q[0]})`
  if (id === 'CX') return `cirq.CNOT(${q[0]}, ${q[1]})`
  if (id === 'CZ') return `cirq.CZ(${q[0]}, ${q[1]})`
  if (id === 'Swap') return `cirq.SWAP(${q[0]}, ${q[1]})`
  if (id === 'CCX') return `cirq.CCX(${q[0]}, ${q[1]}, ${q[2]})`
  if (id === 'M') return `cirq.measure(${q[0]})`
  if (id === 'Rx') return `cirq.rx(${g.params?.theta ?? 0})(${q[0]})`
  if (id === 'Ry') return `cirq.ry(${g.params?.theta ?? 0})(${q[0]})`
  if (id === 'Rz') return `cirq.rz(${g.params?.theta ?? 0})(${q[0]})`
  return `# ${id}`
}

export function circuitToPennyLane(numQubits, gates) {
  const lines = [
    'import pennylane as qml',
    '',
    `dev = qml.device("default.qubit", wires=${numQubits})`,
    '',
    '@qml.qnode(dev)',
    `def circuit():`,
  ]

  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  for (const col of Object.keys(byCol).map(Number).sort((a, b) => a - b)) {
    for (const g of byCol[col]) {
      const line = gateToPennyLane(g)
      if (line) lines.push('    ' + line)
    }
  }

  lines.push(`    return qml.probs(wires=range(${numQubits}))`)
  return lines.join('\n')
}

export function circuitToBraket(numQubits, gates) {
  const lines = [
    'from braket.circuits import Circuit',
    '',
    'circuit = Circuit()',
    '',
  ]

  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  for (const col of Object.keys(byCol).map(Number).sort((a, b) => a - b)) {
    for (const g of byCol[col]) {
      const q = g.qubits || [g.row]
      const id = g.gateId
      if (id === 'H') lines.push(`circuit.h(${q[0]})`)
      if (id === 'X') lines.push(`circuit.x(${q[0]})`)
      if (id === 'Y') lines.push(`circuit.y(${q[0]})`)
      if (id === 'Z') lines.push(`circuit.z(${q[0]})`)
      if (id === 'CX') lines.push(`circuit.cnot(${q[0]}, ${q[1]})`)
      if (id === 'CZ') lines.push(`circuit.cz(${q[0]}, ${q[1]})`)
      if (id === 'Swap') lines.push(`circuit.swap(${q[0]}, ${q[1]})`)
      if (id === 'Rx') lines.push(`circuit.rx(${q[0]}, ${g.params?.theta ?? 0})`)
      if (id === 'Ry') lines.push(`circuit.ry(${q[0]}, ${g.params?.theta ?? 0})`)
      if (id === 'Rz') lines.push(`circuit.rz(${q[0]}, ${g.params?.theta ?? 0})`)
    }
  }

  lines.push('')
  lines.push(`# Qubits: ${numQubits}`)
  return lines.join('\n')
}

export function circuitToQSharp(numQubits, gates) {
  const lines = [
    'namespace QuantumWorkspace {',
    '    open Microsoft.Quantum.Canon;',
    '    open Microsoft.Quantum.Intrinsic;',
    '',
    '    operation RunCircuit() : Result[] {',
    `        use q = Qubit[${numQubits}];`,
    '',
  ]

  const byCol = {}
  for (const g of gates) {
    const col = g.col ?? 0
    if (!byCol[col]) byCol[col] = []
    byCol[col].push(g)
  }

  for (const col of Object.keys(byCol).map(Number).sort((a, b) => a - b)) {
    for (const g of byCol[col]) {
      const q = g.qubits || [g.row]
      const id = g.gateId
      if (id === 'H') lines.push(`        H(q[${q[0]}]);`)
      if (id === 'X') lines.push(`        X(q[${q[0]}]);`)
      if (id === 'Y') lines.push(`        Y(q[${q[0]}]);`)
      if (id === 'Z') lines.push(`        Z(q[${q[0]}]);`)
      if (id === 'S') lines.push(`        S(q[${q[0]}]);`)
      if (id === 'T') lines.push(`        T(q[${q[0]}]);`)
      if (id === 'CX') lines.push(`        CNOT(q[${q[0]}], q[${q[1]}]);`)
      if (id === 'CZ') lines.push(`        Controlled Z([q[${q[0]}]], q[${q[1]}]);`)
      if (id === 'Swap') lines.push(`        SWAP(q[${q[0]}], q[${q[1]}]);`)
      if (id === 'Rx') lines.push(`        Rx(${g.params?.theta ?? 0}, q[${q[0]}]);`)
      if (id === 'Ry') lines.push(`        Ry(${g.params?.theta ?? 0}, q[${q[0]}]);`)
      if (id === 'Rz') lines.push(`        Rz(${g.params?.theta ?? 0}, q[${q[0]}]);`)
      if (id === 'M') lines.push(`        let _ = M(q[${q[0]}]);`)
    }
  }

  lines.push('')
  lines.push('        return ForEach(MResetZ, q);')
  lines.push('    }')
  lines.push('}')
  return lines.join('\n')
}

function gateToPennyLane(g) {
  const q = g.qubits || [g.row]
  const id = g.gateId
  const simple = { H: 'Hadamard', X: 'PauliX', Y: 'PauliY', Z: 'PauliZ', S: 'S', T: 'T', I: 'Identity' }
  if (simple[id]) return `qml.${simple[id]}(wires=${q[0]})`
  if (id === 'CX') return `qml.CNOT(wires=[${q[0]}, ${q[1]}])`
  if (id === 'CZ') return `qml.CZ(wires=[${q[0]}, ${q[1]}])`
  if (id === 'Swap') return `qml.SWAP(wires=[${q[0]}, ${q[1]}])`
  if (id === 'CCX') return `qml.Toffoli(wires=[${q[0]}, ${q[1]}, ${q[2]}])`
  if (id === 'Rx') return `qml.RX(${g.params?.theta ?? 0}, wires=${q[0]})`
  if (id === 'Ry') return `qml.RY(${g.params?.theta ?? 0}, wires=${q[0]})`
  if (id === 'Rz') return `qml.RZ(${g.params?.theta ?? 0}, wires=${q[0]})`
  return `# ${id}`
}
