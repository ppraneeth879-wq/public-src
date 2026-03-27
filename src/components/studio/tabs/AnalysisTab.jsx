/**
 * AnalysisTab — live circuit analysis: metrics, warnings, patterns, verification.
 * Uses the analyzeCircuit engine directly.
 */
import { useMemo } from 'react';
import { useCircuitStore } from '../../../stores/circuitStore';
import { analyzeCircuit } from '../../../engine/analysis';

const SEV_COLOR = { high: '#f87171', medium: '#f59e0b', low: '#60a5fa' };
const CHECK_COLOR = { pass: '#22c55e', warn: '#f59e0b', fail: '#f87171' };

function MetricPill({ label, value, accent }) {
  return (
    <div className="sa-metric-pill" style={accent ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : {}}>
      <span className="sa-metric-val">{value}</span>
      <span className="sa-metric-label">{label}</span>
    </div>
  );
}

function SectionTitle({ children }) {
  return <div className="sa-section-title">{children}</div>;
}

export default function AnalysisTab() {
  const numQubits = useCircuitStore(s => s.numQubits);
  const qubits    = useCircuitStore(s => s.qubits);
  const gates     = useCircuitStore(s => s.gates);

  const analysis = useMemo(
    () => analyzeCircuit({ numQubits, qubits, gates }),
    [numQubits, qubits, gates],
  );

  const { metrics, warnings, patterns, suggestions, verification } = analysis;

  return (
    <div className="studio-tab-panel sa-panel">
      <div className="studio-panel-toolbar">
        <span className="studio-panel-label">Circuit Analysis</span>
        <span className="sa-live-badge">Live</span>
      </div>

      <div className="sa-body">
        {/* ── Metrics grid ── */}
        <SectionTitle>Metrics</SectionTitle>
        <div className="sa-metrics-grid">
          <MetricPill label="Depth"      value={metrics.depth} accent />
          <MetricPill label="Gates"      value={metrics.totalGates} />
          <MetricPill label="1Q"         value={metrics.singleQubit} />
          <MetricPill label="2Q"         value={metrics.twoQubit} />
          <MetricPill label="T-gates"    value={metrics.tGateCount} />
          <MetricPill label="Qubits"     value={metrics.numQubits} />
          <MetricPill label="Measured"   value={metrics.measurements} />
          <MetricPill label="Entangling" value={`${(metrics.entanglingRatio * 100).toFixed(0)}%`} />
        </div>

        {/* ── Verification ── */}
        <SectionTitle>Verification</SectionTitle>
        <div className="sa-checks">
          {verification.map(c => (
            <div key={c.id} className="sa-check-row">
              <span className="sa-check-dot" style={{ background: CHECK_COLOR[c.status] }} />
              <div className="sa-check-body">
                <span className="sa-check-label">{c.label}</span>
                <span className="sa-check-detail">{c.detail}</span>
              </div>
              <span className="sa-check-status" style={{ color: CHECK_COLOR[c.status] }}>
                {c.status.toUpperCase()}
              </span>
            </div>
          ))}
        </div>

        {/* ── Patterns ── */}
        {patterns.length > 0 && (
          <>
            <SectionTitle>Detected Patterns</SectionTitle>
            <div className="sa-patterns">
              {patterns.map(p => (
                <div key={p.id} className="sa-pattern-chip">
                  <span className="sa-pattern-icon">◈</span>
                  <span className="sa-pattern-label">{p.label}</span>
                  <span className="sa-pattern-conf">{Math.round(p.confidence * 100)}%</span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── Warnings ── */}
        {warnings.length > 0 && (
          <>
            <SectionTitle>Warnings ({warnings.length})</SectionTitle>
            {warnings.map(w => (
              <div key={w.id} className="sa-warning-row">
                <span className="sa-warning-sev" style={{ background: SEV_COLOR[w.severity] + '22', color: SEV_COLOR[w.severity] }}>
                  {w.severity}
                </span>
                <div className="sa-warning-body">
                  <span className="sa-warning-title">{w.title}</span>
                  <span className="sa-warning-detail">{w.detail}</span>
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── Suggestions ── */}
        {suggestions.length > 0 && (
          <>
            <SectionTitle>Suggestions ({suggestions.length})</SectionTitle>
            {suggestions.map(s => (
              <div key={s.id} className="sa-suggestion-row">
                <span className="sa-suggestion-icon">💡</span>
                <div className="sa-suggestion-body">
                  <span className="sa-suggestion-label">{s.label}</span>
                  <span className="sa-suggestion-detail">{s.detail}</span>
                </div>
              </div>
            ))}
          </>
        )}

        {warnings.length === 0 && suggestions.length === 0 && gates.length > 0 && (
          <div className="sa-all-clear">
            <span>✓</span> No issues detected
          </div>
        )}

        {gates.length === 0 && (
          <div className="studio-panel-empty" style={{ marginTop: 24 }}>
            <span>Add gates to see analysis</span>
          </div>
        )}
      </div>
    </div>
  );
}
