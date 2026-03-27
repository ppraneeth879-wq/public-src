import { useMemo, useState } from 'react';

const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'logs', label: 'Logs' },
    { id: 'artifacts', label: 'Artifacts' },
];

function formatPercent(value) {
    return `${Math.round(value * 100)}%`;
}

export default function CloudResultsPanel({ job, onHydrateDraftFromJob }) {
    const [activeTab, setActiveTab] = useState('overview');

    const chartData = useMemo(() => job?.metrics?.counts || [], [job]);

    if (!job) {
        return (
            <section className="cloud-results-shell empty">
                <div className="cloud-empty-state large">Select a job or submit a new one to inspect results, logs, and artifacts.</div>
            </section>
        );
    }

    return (
        <section className="cloud-results-shell">
            <div className="cloud-results-header">
                <div>
                    <p className="cloud-eyebrow">Results</p>
                    <h2>{job.title}</h2>
                    <p className="cloud-results-summary">{job.summary}</p>
                </div>
                <div className="cloud-results-actions">
                    <span className={`cloud-status-pill ${job.statusTone}`}>{job.stageLabel}</span>
                    <button type="button" className="cloud-secondary-button" onClick={() => onHydrateDraftFromJob(job)}>
                        Load into editor
                    </button>
                </div>
            </div>

            <div className="cloud-results-metrics">
                <div>
                    <span>Target</span>
                    <strong>{job.requestSummary.target}</strong>
                </div>
                <div>
                    <span>Shots</span>
                    <strong>{job.requestSummary.shots.toLocaleString()}</strong>
                </div>
                <div>
                    <span>Fidelity estimate</span>
                    <strong>{job.metrics ? formatPercent(job.metrics.fidelityEstimate) : 'Pending'}</strong>
                </div>
                <div>
                    <span>Estimated cost</span>
                    <strong>{job.metrics ? `$${job.metrics.estimatedCostUsd.toFixed(2)}` : 'Pending'}</strong>
                </div>
            </div>

            <div className="cloud-results-tabs">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        className={activeTab === tab.id ? 'active' : ''}
                        onClick={() => setActiveTab(tab.id)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {activeTab === 'overview' && (
                <div className="cloud-results-grid">
                    <article className="cloud-viz-card">
                        <div className="cloud-card-header compact">
                            <div>
                                <p className="cloud-eyebrow">Visualization</p>
                                <h3>Outcome distribution</h3>
                            </div>
                        </div>
                        {chartData.length === 0 ? (
                            <div className="cloud-empty-state">Counts will appear when the job finishes.</div>
                        ) : (
                            <div className="cloud-bar-chart">
                                {chartData.map((entry) => (
                                    <div key={entry.state} className="cloud-bar-row">
                                        <div className="cloud-bar-label">|{entry.state}&gt;</div>
                                        <div className="cloud-bar-track">
                                            <span style={{ width: `${Math.max(4, entry.probability * 100)}%` }} />
                                        </div>
                                        <div className="cloud-bar-value">{formatPercent(entry.probability)}</div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </article>

                    <article className="cloud-viz-card">
                        <div className="cloud-card-header compact">
                            <div>
                                <p className="cloud-eyebrow">Insights</p>
                                <h3>Run profile</h3>
                            </div>
                        </div>
                        <div className="cloud-insight-list">
                            <div>
                                <span>Dominant state</span>
                                <strong>{job.metrics?.dominantState ? `|${job.metrics.dominantState}>` : 'Pending'}</strong>
                            </div>
                            <div>
                                <span>Depth estimate</span>
                                <strong>{job.metrics ? job.metrics.depthEstimate : 'Pending'}</strong>
                            </div>
                            <div>
                                <span>Qubits touched</span>
                                <strong>{job.metrics ? job.metrics.qubitsTouched : 'Pending'}</strong>
                            </div>
                            <div>
                                <span>Runtime</span>
                                <strong>{job.metrics ? `${(job.metrics.executionTimeMs / 1000).toFixed(1)}s` : 'Pending'}</strong>
                            </div>
                        </div>
                    </article>
                </div>
            )}

            {activeTab === 'logs' && (
                <div className="cloud-log-panel">
                    {job.logs.map((line, index) => (
                        <div key={`${job.jobId}-log-${index}`} className="cloud-log-line">
                            <span>{String(index + 1).padStart(2, '0')}</span>
                            <code>{line}</code>
                        </div>
                    ))}
                </div>
            )}

            {activeTab === 'artifacts' && (
                <div className="cloud-artifact-list">
                    {job.artifacts.length === 0 ? (
                        <div className="cloud-empty-state">Artifacts will appear after the job completes.</div>
                    ) : job.artifacts.map((artifact) => (
                        <div key={artifact.path} className="cloud-artifact-card">
                            <div>
                                <strong>{artifact.label}</strong>
                                <span>{artifact.kind.toUpperCase()}</span>
                            </div>
                            <code>{artifact.path}</code>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}