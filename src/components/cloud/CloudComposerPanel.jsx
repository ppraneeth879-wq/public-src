export default function CloudComposerPanel({
    draft,
    activeJob,
    busy,
    onChangeDraft,
    onUploadFiles,
    onRemoveAttachment,
    onSubmit,
    onRerunLatest,
}) {
    const handleConfigChange = (field, value) => {
        onChangeDraft({
            config: {
                ...draft.config,
                [field]: field === 'shots' || field === 'maxQubits' ? Number(value) : value,
            },
        });
    };

    return (
        <section className="cloud-main-stack">
            <div className="cloud-hero-card">
                <div>
                    <p className="cloud-eyebrow">Qaulium Cloud</p>
                    <h1>Quantum workloads with a Spaces-style cloud interface.</h1>
                    <p className="cloud-hero-copy">
                        Paste circuit code, attach supporting inputs, choose a simulator profile, and run jobs through a believable cloud flow that is ready for real APIs later.
                    </p>
                </div>
                <div className="cloud-hero-metrics">
                    <div>
                        <span>Current target</span>
                        <strong>{draft.config.target}</strong>
                    </div>
                    <div>
                        <span>Queue policy</span>
                        <strong>{draft.config.queue}</strong>
                    </div>
                    <div>
                        <span>Latest state</span>
                        <strong>{activeJob ? activeJob.stageLabel : 'Idle'}</strong>
                    </div>
                </div>
            </div>

            <div className="cloud-workspace-grid">
                <article className="cloud-editor-card">
                    <div className="cloud-card-header">
                        <div>
                            <p className="cloud-eyebrow">Code</p>
                            <h2>Quantum entrypoint</h2>
                        </div>
                        <div className="cloud-card-actions">
                            <label className="cloud-file-button">
                                Add files
                                <input type="file" multiple onChange={onUploadFiles} />
                            </label>
                            <button type="button" className="cloud-secondary-button" onClick={onRerunLatest} disabled={!activeJob}>
                                Re-run latest
                            </button>
                        </div>
                    </div>

                    <label className="cloud-inline-field">
                        <span>Run title</span>
                        <input
                            type="text"
                            value={draft.title}
                            onChange={(event) => onChangeDraft({ title: event.target.value })}
                            placeholder="Name this workload"
                        />
                    </label>

                    <textarea
                        className="cloud-code-editor"
                        spellCheck={false}
                        value={draft.code}
                        onChange={(event) => onChangeDraft({ code: event.target.value })}
                        placeholder="Paste OpenQASM, Qiskit, PennyLane, or related workflow code"
                    />

                    <div className="cloud-attachment-strip">
                        {draft.attachments.length === 0 ? (
                            <div className="cloud-attachment-empty">Optional data files, calibration bundles, or experiment notes can be attached here.</div>
                        ) : draft.attachments.map((attachment) => (
                            <div key={attachment.id} className="cloud-attachment-pill">
                                <div>
                                    <strong>{attachment.name}</strong>
                                    <span>{attachment.sizeLabel}</span>
                                </div>
                                <button type="button" onClick={() => onRemoveAttachment(attachment.id)}>Remove</button>
                            </div>
                        ))}
                    </div>
                </article>

                <article className="cloud-config-card">
                    <div className="cloud-card-header">
                        <div>
                            <p className="cloud-eyebrow">Config</p>
                            <h2>Execution options</h2>
                        </div>
                    </div>

                    <div className="cloud-form-grid">
                        <label>
                            <span>Simulator</span>
                            <select value={draft.config.simulator} onChange={(event) => handleConfigChange('simulator', event.target.value)}>
                                <option value="statevector">Statevector</option>
                                <option value="density-matrix">Density matrix</option>
                                <option value="tensor-network">Tensor network</option>
                            </select>
                        </label>

                        <label>
                            <span>Queue</span>
                            <select value={draft.config.queue} onChange={(event) => handleConfigChange('queue', event.target.value)}>
                                <option value="interactive">Interactive</option>
                                <option value="priority">Priority</option>
                                <option value="research">Research batch</option>
                            </select>
                        </label>

                        <label>
                            <span>Target</span>
                            <select value={draft.config.target} onChange={(event) => handleConfigChange('target', event.target.value)}>
                                <option value="aws-sv1-compatible">AWS SV1 compatible</option>
                                <option value="aws-tn1-compatible">AWS TN1 compatible</option>
                                <option value="aws-dm1-compatible">AWS DM1 compatible</option>
                                <option value="provider-hardware-proxy">Provider hardware proxy</option>
                            </select>
                        </label>

                        <label>
                            <span>Noise profile</span>
                            <select value={draft.config.noiseModel} onChange={(event) => handleConfigChange('noiseModel', event.target.value)}>
                                <option value="ideal">Ideal</option>
                                <option value="light-decoherence">Light decoherence</option>
                                <option value="device-profiled">Device profiled</option>
                            </select>
                        </label>

                        <label>
                            <span>Shots</span>
                            <input type="number" min="128" step="128" value={draft.config.shots} onChange={(event) => handleConfigChange('shots', event.target.value)} />
                        </label>

                        <label>
                            <span>Max qubits</span>
                            <input type="number" min="2" max="64" value={draft.config.maxQubits} onChange={(event) => handleConfigChange('maxQubits', event.target.value)} />
                        </label>

                        <label className="cloud-field-span">
                            <span>Output mode</span>
                            <select value={draft.config.outputMode} onChange={(event) => handleConfigChange('outputMode', event.target.value)}>
                                <option value="counts">Counts</option>
                                <option value="optimizer-report">Optimizer report</option>
                                <option value="state-and-energy">State and energy</option>
                            </select>
                        </label>
                    </div>

                    <label className="cloud-inline-field cloud-notes-field">
                        <span>Run notes</span>
                        <textarea
                            value={draft.notes}
                            onChange={(event) => onChangeDraft({ notes: event.target.value })}
                            placeholder="Describe what this job should verify or optimize"
                        />
                    </label>

                    <button type="button" className="cloud-primary-button" onClick={onSubmit} disabled={busy || !draft.code.trim()}>
                        {busy ? 'Submitting...' : 'Submit job'}
                    </button>
                </article>
            </div>
        </section>
    );
}