import { useMemo } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useUIStore } from '../stores/uiStore';
import { analyzeCircuit, applySuggestionToCircuit, formatQubitLabel } from '../engine/analysis';
import { Icon } from './icons';

function MetricCard({ label, value, hint }) {
  return (
    <div className="insight-metric-card">
      <span className="insight-metric-label">{label}</span>
      <strong className="insight-metric-value">{value}</strong>
      {hint && <span className="insight-metric-hint">{hint}</span>}
    </div>
  );
}

function StatusPill({ status }) {
  return <span className={`verification-pill ${status}`}>{status}</span>;
}

export default function InsightsPanel() {
  const numQubits = useCircuitStore((state) => state.numQubits);
  const numClassical = useCircuitStore((state) => state.numClassical);
  const qubits = useCircuitStore((state) => state.qubits);
  const gates = useCircuitStore((state) => state.gates);
  const favoriteGateIds = useCircuitStore((state) => state.favoriteGateIds);
  const recentGateIds = useCircuitStore((state) => state.recentGateIds);
  const circuitNotes = useCircuitStore((state) => state.circuitNotes);
  const bookmarks = useCircuitStore((state) => state.bookmarks);
  const loadCircuit = useCircuitStore((state) => state.loadCircuit);
  const setBottomPanelTab = useUIStore((state) => state.setBottomPanelTab);

  const analysis = useMemo(() => analyzeCircuit({ numQubits, qubits, gates }), [gates, numQubits, qubits]);

  const applySuggestion = (suggestion) => {
    const nextCircuit = applySuggestionToCircuit({
      numQubits,
      numClassical,
      gates,
      qubits,
      favoriteGateIds,
      recentGateIds,
      circuitNotes,
      bookmarks,
    }, suggestion);
    loadCircuit(nextCircuit);
  };

  return (
    <section className="insights-panel">
      <div className="insights-scroll">
        <section className="control-section insights-summary-section">
          <div className="control-title-wrap">
            <Icon name="insights" size={15} />
            <h3>Profiler and verification</h3>
          </div>
          <div className="insight-metric-grid">
            <MetricCard label="Depth" value={analysis.metrics.depth} hint={`${analysis.metrics.occupiedColumns} occupied columns`} />
            <MetricCard label="Total gates" value={analysis.metrics.totalGates} hint={`${analysis.metrics.singleQubit} single-qubit`} />
            <MetricCard label="Entangling" value={analysis.metrics.twoQubit} hint={`${Math.round(analysis.metrics.entanglingRatio * 100)}% of all ops`} />
            <MetricCard label="Busiest wire" value={formatQubitLabel(analysis.metrics.busiestQubit.qubit)} hint={`${analysis.metrics.busiestQubit.load} touches`} />
          </div>
        </section>

        <section className="control-section">
          <h4>Detected patterns</h4>
          {analysis.patterns.length > 0 ? (
            <div className="insight-chip-row">
              {analysis.patterns.map((pattern) => (
                <div key={pattern.id} className="control-chip on">
                  {pattern.label} <span className="control-note">{Math.round(pattern.confidence * 100)}%</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="control-note">No strong named pattern detected yet. Keep building and the recognizer will update.</div>
          )}
        </section>

        <section className="control-section">
          <div className="insight-section-header">
            <h4>Suggestions</h4>
            <button type="button" className="control-link-btn" onClick={() => setBottomPanelTab('code')}>
              Open code view
            </button>
          </div>
          {analysis.suggestions.length > 0 ? (
            <div className="insight-list">
              {analysis.suggestions.map((suggestion) => (
                <div key={suggestion.id} className="insight-list-item">
                  <div>
                    <div className="insight-item-title">{suggestion.label}</div>
                    <div className="control-note">{suggestion.detail}</div>
                  </div>
                  <button type="button" className="control-chip on" onClick={() => applySuggestion(suggestion)}>
                    Apply
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="control-note">No safe automatic suggestions available at the moment.</div>
          )}
        </section>

        <section className="control-section">
          <h4>Warnings</h4>
          {analysis.warnings.length > 0 ? (
            <div className="insight-list">
              {analysis.warnings.map((warning) => (
                <div key={warning.id} className={`insight-list-item severity-${warning.severity}`}>
                  <div>
                    <div className="insight-item-title">{warning.title}</div>
                    <div className="control-note">{warning.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="control-note">No structural issues detected by the current rule set.</div>
          )}
        </section>

        <section className="control-section">
          <h4>Verification shell</h4>
          <div className="insight-list verification-list">
            {analysis.verification.map((check) => (
              <div key={check.id} className="insight-list-item verification-item">
                <div>
                  <div className="insight-item-title">{check.label}</div>
                  <div className="control-note">{check.detail}</div>
                </div>
                <StatusPill status={check.status} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}