function SeverityBadge({ value }) {
    return <span className={`hub-severity ${value || 'low'}`}>{value || 'low'}</span>;
}

export default function HubSignalsPanel({
    mode,
    token,
    setToken,
    pullRequests,
    issues,
    metadata,
    preview,
    selectedFile,
    metadataError,
    loadingSignals,
}) {
    const breakdownEntries = Object.entries(metadata?.gateBreakdown || {});

    return (
        <aside className="hub-signals" aria-label="Hub signals and insights">
            <section className="hub-rail-card">
                <div className="hub-eyebrow">Auth mode</div>
                <h2>Bearer token</h2>
                <p>
                    {mode === 'live'
                        ? 'Live mode forwards this token through the Authorization header for /api/hub requests.'
                        : 'Mock mode keeps the same token shape as live API calls so frontend auth wiring stays consistent.'}
                </p>
                <label className="hub-field" htmlFor="hub-token-input">
                    <span>Token</span>
                    <input
                        id="hub-token-input"
                        value={token}
                        onChange={(event) => setToken(event.target.value)}
                        placeholder={mode === 'live' ? 'Paste JWT or bearer token' : 'qauliumhub-dev-token'}
                    />
                </label>
            </section>

            <section className="hub-signal-card">
                <div className="hub-signal-header">
                    <h3>Pull requests</h3>
                    <span>{pullRequests.length}</span>
                </div>
                <div className="hub-item-list">
                    {loadingSignals && <div className="hub-empty">Loading pull requests...</div>}
                    {!loadingSignals && pullRequests.length === 0 && <div className="hub-empty">No pull requests.</div>}
                    {!loadingSignals && pullRequests.map((item) => (
                        <article key={item.id} className="hub-item-row">
                            <div>
                                <strong>{item.title}</strong>
                                <span>{item.author}</span>
                            </div>
                            <div>
                                <span className={`hub-state ${item.state}`}>{item.state}</span>
                                <span>{item.comments} comments</span>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="hub-signal-card">
                <div className="hub-signal-header">
                    <h3>Issues</h3>
                    <span>{issues.length}</span>
                </div>
                <div className="hub-item-list">
                    {loadingSignals && <div className="hub-empty">Loading issues...</div>}
                    {!loadingSignals && issues.length === 0 && <div className="hub-empty">No issues.</div>}
                    {!loadingSignals && issues.map((item) => (
                        <article key={item.id} className="hub-item-row">
                            <div>
                                <strong>{item.title}</strong>
                                <span>{item.author}</span>
                            </div>
                            <div>
                                <SeverityBadge value={item.severity} />
                                <span className={`hub-state ${item.status}`}>{item.status}</span>
                            </div>
                        </article>
                    ))}
                </div>
            </section>

            <section className="hub-signal-card">
                <div className="hub-signal-header">
                    <h3>Quantum metadata</h3>
                    <span>{selectedFile ? 'active' : 'idle'}</span>
                </div>
                {!selectedFile && <div className="hub-empty">Select a .qasm or .qasm3 file.</div>}
                {selectedFile && metadataError && <div className="hub-empty">{metadataError}</div>}
                {selectedFile && metadata && (
                    <>
                        <div className="hub-metrics-grid">
                            <div><strong>{metadata.qubits}</strong><span>Qubits</span></div>
                            <div><strong>{metadata.depth}</strong><span>Depth</span></div>
                            <div><strong>{metadata.gates}</strong><span>Gates</span></div>
                            <div><strong>{metadata.twoQubitGates}</strong><span>2-qubit</span></div>
                        </div>
                        <div className="hub-breakdown">
                            {breakdownEntries.map(([gate, count]) => (
                                <div key={gate}>
                                    <span>{gate}</span>
                                    <strong>{count}</strong>
                                </div>
                            ))}
                        </div>
                    </>
                )}
                {preview?.url && (
                    <figure className="hub-preview">
                        <img src={preview.url} alt="Circuit preview" loading="lazy" />
                        <figcaption>Preview expires at {new Date(preview.expiresAt).toLocaleTimeString()}</figcaption>
                    </figure>
                )}
            </section>
        </aside>
    );
}
