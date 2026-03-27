/**
 * ParameterSweepPanel — sweep a gate parameter angle and plot the metric.
 *
 * Lets users pick a parameterized gate, sweep its angle, and see how
 * a chosen output metric (probability of a state, entropy) changes.
 */
import { useState, useMemo, useCallback } from 'react'
import { useCircuitStore } from '../stores/circuitStore'
import { simulateCircuit, getProbabilities } from '../engine/simulator'

const PARAM_IDS = new Set(['Rx','Ry','Rz','RX','RY','RZ','P','U','CRx','CRy','CRz'])
const STEPS = 40

function shannonEntropy(probs) {
  return -probs.reduce((s, p) => s + (p > 1e-12 ? p * Math.log2(p) : 0), 0)
}

export default function ParameterSweepPanel() {
  const gates = useCircuitStore(s => s.gates)
  const numQubits = useCircuitStore(s => s.numQubits)
  const getSimulationOps = useCircuitStore(s => s.getSimulationOps)

  const paramGates = useMemo(() => {
    return gates.filter(g => PARAM_IDS.has(g.gateId))
  }, [gates])

  const [selectedGateId, setSelectedGateId] = useState('')
  const [paramKey, setParamKey] = useState('theta')
  const [metric, setMetric] = useState('entropy')
  const [targetState, setTargetState] = useState(0)
  const [sweepData, setSweepData] = useState(null)
  const [running, setRunning] = useState(false)

  const selectedGate = useMemo(
    () => paramGates.find(g => g.id === selectedGateId),
    [paramGates, selectedGateId]
  )

  const availableParams = useMemo(() => {
    if (!selectedGate) return ['theta']
    return Object.keys(selectedGate.params || { theta: 0 })
  }, [selectedGate])

  const runSweep = useCallback(() => {
    if (!selectedGate) return
    setRunning(true)

    const angles = Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) * 2 * Math.PI)
    const results = []

    for (const angle of angles) {
      // Build ops with the swept gate's param overridden
      const ops = getSimulationOps().map(op => {
        if (op.sourceGateId === selectedGate.id || op.id === selectedGate.id) {
          return { ...op, params: { ...op.params, [paramKey]: angle } }
        }
        return op
      })

      try {
        const { stateVector } = simulateCircuit(ops, numQubits)
        const probs = getProbabilities(stateVector)
        const value = metric === 'entropy'
          ? shannonEntropy(probs)
          : (probs[targetState] ?? 0)
        results.push({ angle, value })
      } catch {
        results.push({ angle, value: 0 })
      }
    }

    setSweepData(results)
    setRunning(false)
  }, [selectedGate, paramKey, metric, targetState, numQubits, getSimulationOps])

  // Chart dimensions
  const W = 340, H = 140, PAD = { t: 10, r: 10, b: 28, l: 38 }
  const chartW = W - PAD.l - PAD.r
  const chartH = H - PAD.t - PAD.b

  const chartPath = useMemo(() => {
    if (!sweepData?.length) return ''
    const maxVal = Math.max(...sweepData.map(d => d.value), 0.001)
    return sweepData.map((d, i) => {
      const x = PAD.l + (i / (sweepData.length - 1)) * chartW
      const y = PAD.t + chartH - (d.value / maxVal) * chartH
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    }).join(' ')
  }, [sweepData, chartW, chartH])

  const maxVal = sweepData ? Math.max(...sweepData.map(d => d.value), 0.001) : 1

  const stateOptions = Array.from({ length: 1 << Math.min(numQubits, 4) }, (_, i) => i)

  return (
    <div className="psp-root">
      <div className="psp-header">
        <span className="psp-title">Parameter Sweep</span>
      </div>

      {paramGates.length === 0 ? (
        <div className="psp-empty">
          Add a parameterized gate (Rx, Ry, Rz, P…) to the circuit to use this panel.
        </div>
      ) : (
        <>
          <div className="psp-fields">
            <label className="psp-field">
              <span>Gate</span>
              <select value={selectedGateId} onChange={e => setSelectedGateId(e.target.value)}>
                <option value="">— select —</option>
                {paramGates.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.gateId} (q{g.row}, col {g.col})
                  </option>
                ))}
              </select>
            </label>

            <label className="psp-field">
              <span>Parameter</span>
              <select value={paramKey} onChange={e => setParamKey(e.target.value)}>
                {availableParams.map(k => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
            </label>

            <label className="psp-field">
              <span>Metric</span>
              <select value={metric} onChange={e => setMetric(e.target.value)}>
                <option value="entropy">Shannon Entropy</option>
                <option value="prob">State Probability</option>
              </select>
            </label>

            {metric === 'prob' && (
              <label className="psp-field">
                <span>Target |state⟩</span>
                <select value={targetState} onChange={e => setTargetState(Number(e.target.value))}>
                  {stateOptions.map(i => (
                    <option key={i} value={i}>|{i.toString(2).padStart(numQubits, '0')}⟩</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <button
            className="psp-run-btn"
            onClick={runSweep}
            disabled={!selectedGateId || running}
          >
            {running ? 'Running…' : 'Run Sweep'}
          </button>

          {sweepData && (
            <div className="psp-chart-wrap">
              <svg width={W} height={H} className="psp-svg">
                {/* Grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map(t => {
                  const y = PAD.t + chartH - t * chartH
                  return (
                    <g key={t}>
                      <line x1={PAD.l} y1={y} x2={PAD.l + chartW} y2={y}
                        stroke="var(--border)" strokeWidth="1" strokeDasharray="3,3" />
                      <text x={PAD.l - 4} y={y + 4} textAnchor="end"
                        fontSize="9" fill="var(--text-muted)">
                        {(t * maxVal).toFixed(2)}
                      </text>
                    </g>
                  )
                })}

                {/* X axis labels */}
                {[0, 0.5, 1].map(t => {
                  const x = PAD.l + t * chartW
                  const label = t === 0 ? '0' : t === 0.5 ? 'π' : '2π'
                  return (
                    <text key={t} x={x} y={H - 6} textAnchor="middle"
                      fontSize="9" fill="var(--text-muted)">{label}</text>
                  )
                })}

                {/* Axes */}
                <line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + chartH}
                  stroke="var(--border)" strokeWidth="1" />
                <line x1={PAD.l} y1={PAD.t + chartH} x2={PAD.l + chartW} y2={PAD.t + chartH}
                  stroke="var(--border)" strokeWidth="1" />

                {/* Area fill */}
                {chartPath && (
                  <path
                    d={`${chartPath} L${(PAD.l + chartW).toFixed(1)},${(PAD.t + chartH).toFixed(1)} L${PAD.l},${(PAD.t + chartH).toFixed(1)} Z`}
                    fill="var(--accent-soft)"
                  />
                )}

                {/* Line */}
                {chartPath && (
                  <path d={chartPath} fill="none" stroke="var(--accent)" strokeWidth="2"
                    strokeLinejoin="round" strokeLinecap="round" />
                )}
              </svg>

              <div className="psp-chart-meta">
                <span>{metric === 'entropy' ? 'Shannon Entropy' : `P(|${targetState.toString(2).padStart(numQubits, '0')}⟩)`}</span>
                <span>θ ∈ [0, 2π] · {STEPS + 1} steps</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
