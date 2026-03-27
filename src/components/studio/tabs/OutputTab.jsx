/**
 * OutputTab — simulation results: probabilities, counts, entropy, entanglement.
 */
import { useMemo } from 'react';
import { Icon } from '../../icons';
import { useSimulationStore } from '../../../stores/simulationStore';
import { useCircuitStore } from '../../../stores/circuitStore';

// Shannon entropy from probability distribution
function shannonEntropy(probs) {
  return probs.reduce((h, p) => {
    const prob = p.probability;
    return prob > 1e-12 ? h - prob * Math.log2(prob) : h;
  }, 0);
}

// Max entanglement = log2(dim/2) for a bipartite split
function maxEntanglement(numQubits) {
  return Math.min(numQubits / 2, numQubits - numQubits / 2);
}

function ProbRow({ label, value, pct, color }) {
  return (
    <div className="studio-prob-row">
      <span className="studio-prob-label">|{label}⟩</span>
      <div className="studio-prob-bar-wrap">
        <div
          className="studio-prob-bar"
          style={{ width: `${Math.max(pct, 0.5).toFixed(1)}%`, background: color || 'var(--accent)' }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      <span className="studio-prob-val">{value}</span>
    </div>
  );
}

function StatCard({ label, value, sub }) {
  return (
    <div className="so-stat-card">
      <span className="so-stat-val">{value}</span>
      <span className="so-stat-label">{label}</span>
      {sub && <span className="so-stat-sub">{sub}</span>}
    </div>
  );
}

function downloadCSV(probabilities, counts) {
  const lines = ['state,probability,count'];
  probabilities.forEach(p => {
    const count = counts?.[p.label] ?? 0;
    lines.push(`${p.label},${p.probability.toFixed(6)},${count}`);
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'simulation_results.csv';
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

export default function OutputTab({ probabilities, counts, isRunning }) {
  const shots    = useSimulationStore(s => s.shots);
  const numQubits = useCircuitStore(s => s.numQubits);

  const stats = useMemo(() => {
    if (!probabilities || probabilities.length === 0) return null;
    const entropy = shannonEntropy(probabilities);
    const maxH = Math.log2(probabilities.length);
    const uniformity = maxH > 0 ? entropy / maxH : 0;
    const dominant = [...probabilities].sort((a, b) => b.probability - a.probability)[0];
    const nonZero = probabilities.filter(p => p.probability > 1e-6).length;
    return { entropy, uniformity, dominant, nonZero };
  }, [probabilities]);

  if (isRunning) {
    return (
      <div className="studio-tab-panel studio-output">
        <div className="studio-panel-toolbar">
          <span className="studio-panel-label">Output</span>
          <div className="studio-spinner" aria-label="Running simulation" />
        </div>
        <div className="studio-output-body">
          <div className="studio-panel-empty">
            <div className="studio-spinner" />
            <span>Running simulation…</span>
          </div>
        </div>
      </div>
    );
  }

  if (!probabilities || probabilities.length === 0) {
    return (
      <div className="studio-tab-panel studio-output">
        <div className="studio-panel-toolbar">
          <span className="studio-panel-label">Output</span>
        </div>
        <div className="studio-output-body">
          <div className="studio-panel-empty">
            <Icon name="play" size={22} />
            <span>Run the circuit to see results.</span>
          </div>
        </div>
      </div>
    );
  }

  const top = [...probabilities]
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 14);

  return (
    <div className="studio-tab-panel studio-output">
      <div className="studio-panel-toolbar">
        <span className="studio-panel-label">Simulation Results</span>
        <div className="studio-panel-spacer" />
        <button
          type="button"
          className="studio-panel-btn"
          onClick={() => downloadCSV(probabilities, counts)}
          title="Download results as CSV"
        >
          ↓ CSV
        </button>
      </div>

      <div className="studio-output-body">
        {/* ── Summary cards ── */}
        {stats && (
          <div className="so-stats-row">
            <StatCard
              label="Entropy"
              value={stats.entropy.toFixed(3)}
              sub={`${(stats.uniformity * 100).toFixed(0)}% uniform`}
            />
            <StatCard
              label="Dominant"
              value={`|${stats.dominant.label}⟩`}
              sub={`${(stats.dominant.probability * 100).toFixed(1)}%`}
            />
            <StatCard
              label="States"
              value={stats.nonZero}
              sub={`of ${probabilities.length}`}
            />
            <StatCard
              label="Shots"
              value={shots.toLocaleString()}
              sub={`${numQubits}q`}
            />
          </div>
        )}

        {/* ── Probabilities ── */}
        <div className="studio-output-section">
          <div className="studio-output-section-title">State Probabilities</div>
          {top.map(s => (
            <ProbRow
              key={s.label}
              label={s.label}
              value={`${(s.probability * 100).toFixed(1)}%`}
              pct={s.probability * 100}
            />
          ))}
        </div>

        {/* ── Counts ── */}
        {counts && Object.keys(counts).length > 0 && (
          <div className="studio-output-section">
            <div className="studio-output-section-title">Measurement Counts ({shots.toLocaleString()} shots)</div>
            {Object.entries(counts)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10)
              .map(([state, count]) => (
                <ProbRow
                  key={state}
                  label={state}
                  value={String(count)}
                  pct={(count / shots) * 100}
                  color="var(--brand-mint)"
                />
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
