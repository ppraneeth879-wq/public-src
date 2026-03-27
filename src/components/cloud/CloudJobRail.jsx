function statusLabel(status) {
    if (status === 'success') return 'Completed';
    if (status === 'failed') return 'Failed';
    if (status === 'running') return 'Running';
    return 'Queued';
}

export default function CloudJobRail({
    templates,
    jobs,
    selectedJobId,
    onSelectJob,
    onLoadTemplate,
    onCreateBlank,
}) {
    return (
        <aside className="cloud-rail">
            <section className="cloud-rail-section">
                <div className="cloud-rail-heading">
                    <div>
                        <p className="cloud-eyebrow">Templates</p>
                        <h2>Starter workloads</h2>
                    </div>
                    <button type="button" className="cloud-mini-button" onClick={onCreateBlank}>
                        Blank
                    </button>
                </div>
                <div className="cloud-template-list">
                    {templates.map((template) => (
                        <button
                            key={template.id}
                            type="button"
                            className="cloud-template-card"
                            onClick={() => onLoadTemplate(template.id)}
                        >
                            <div className="cloud-template-topline">
                                <span>{template.category}</span>
                                <strong>{template.runtime}</strong>
                            </div>
                            <div className="cloud-template-title">{template.name}</div>
                            <p>{template.summary}</p>
                            <div className="cloud-template-tags">
                                {template.tags.map((tag) => (
                                    <span key={tag}>{tag}</span>
                                ))}
                            </div>
                        </button>
                    ))}
                </div>
            </section>

            <section className="cloud-rail-section">
                <div className="cloud-rail-heading compact">
                    <div>
                        <p className="cloud-eyebrow">Jobs</p>
                        <h2>Recent runs</h2>
                    </div>
                </div>
                <div className="cloud-job-list">
                    {jobs.length === 0 ? (
                        <div className="cloud-empty-state">No jobs yet. Submit a simulation to populate the run history.</div>
                    ) : jobs.map((job) => (
                        <button
                            key={job.jobId}
                            type="button"
                            className={`cloud-job-card ${selectedJobId === job.jobId ? 'active' : ''}`}
                            onClick={() => onSelectJob(job.jobId)}
                        >
                            <div className="cloud-job-card-topline">
                                <span className={`cloud-status-pill ${job.statusTone}`}>{statusLabel(job.status)}</span>
                                <span>{new Date(job.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className="cloud-job-title">{job.title}</div>
                            <div className="cloud-job-meta">
                                <span>{job.requestSummary.target}</span>
                                <span>{job.requestSummary.shots.toLocaleString()} shots</span>
                            </div>
                            <div className="cloud-job-progress-track" aria-hidden="true">
                                <span style={{ width: `${job.progress}%` }} />
                            </div>
                        </button>
                    ))}
                </div>
            </section>
        </aside>
    );
}