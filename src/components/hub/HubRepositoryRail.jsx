export default function HubRepositoryRail({
    repos,
    activeRepoKey,
    activeRepo,
    query,
    setQuery,
    sort,
    setSort,
    onSelectRepo,
    createForm,
    setCreateForm,
    onCreateRepo,
    onDeleteRepo,
    actionBusy,
    loading,
}) {
    return (
        <aside className="hub-rail" aria-label="Hub repositories">
            <section className="hub-rail-card">
                <div className="hub-eyebrow">QauliumHub</div>
                <h2>Repository Explorer</h2>
                <p>Forge-native repository access with quantum metadata overlays.</p>
            </section>

            <section className="hub-rail-card">
                <div className="hub-signal-header">
                    <h3>Create repository</h3>
                </div>
                <label className="hub-field" htmlFor="hub-create-owner">
                    <span>Owner</span>
                    <input
                        id="hub-create-owner"
                        value={createForm.owner}
                        onChange={(event) => setCreateForm((state) => ({ ...state, owner: event.target.value }))}
                        placeholder="qaulium-labs"
                    />
                </label>
                <label className="hub-field" htmlFor="hub-create-name">
                    <span>Repository name</span>
                    <input
                        id="hub-create-name"
                        value={createForm.name}
                        onChange={(event) => setCreateForm((state) => ({ ...state, name: event.target.value }))}
                        placeholder="quantum-research-kit"
                    />
                </label>
                <label className="hub-field" htmlFor="hub-create-description">
                    <span>Description</span>
                    <input
                        id="hub-create-description"
                        value={createForm.description}
                        onChange={(event) => setCreateForm((state) => ({ ...state, description: event.target.value }))}
                        placeholder="What this repo is for"
                    />
                </label>
                <label className="hub-field" htmlFor="hub-create-visibility">
                    <span>Visibility</span>
                    <select
                        id="hub-create-visibility"
                        value={createForm.visibility}
                        onChange={(event) => setCreateForm((state) => ({ ...state, visibility: event.target.value }))}
                    >
                        <option value="private">private</option>
                        <option value="internal">internal</option>
                        <option value="public">public</option>
                    </select>
                </label>
                <button
                    type="button"
                    className="hub-button"
                    onClick={onCreateRepo}
                    disabled={actionBusy}
                >
                    {actionBusy ? 'Working...' : 'Create repository'}
                </button>
            </section>

            <section className="hub-rail-card">
                <label className="hub-field" htmlFor="hub-repo-search">
                    <span>Search repositories</span>
                    <input
                        id="hub-repo-search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="owner/repo or description"
                    />
                </label>
                <label className="hub-field" htmlFor="hub-repo-sort">
                    <span>Sort</span>
                    <select
                        id="hub-repo-sort"
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                    >
                        <option value="updated">Recently updated</option>
                        <option value="name">Name</option>
                    </select>
                </label>
                <button
                    type="button"
                    className="hub-button danger"
                    onClick={onDeleteRepo}
                    disabled={!activeRepo || actionBusy}
                    title="Delete selected repository"
                >
                    Delete selected repository
                </button>
            </section>

            <section className="hub-repo-list" aria-live="polite">
                {loading && <div className="hub-empty">Loading repositories...</div>}
                {!loading && repos.length === 0 && <div className="hub-empty">No repositories found.</div>}
                {!loading && repos.map((repo) => {
                    const key = `${repo.owner}/${repo.name}`;
                    const active = key === activeRepoKey;
                    return (
                        <button
                            key={key}
                            type="button"
                            className={`hub-repo-card ${active ? 'active' : ''}`}
                            onClick={() => onSelectRepo(repo)}
                        >
                            <div className="hub-repo-title-row">
                                <strong>{repo.name}</strong>
                                <span className={`hub-visibility ${repo.visibility}`}>{repo.visibility}</span>
                            </div>
                            <div className="hub-repo-owner">{repo.owner}</div>
                            <p>{repo.description}</p>
                            <div className="hub-repo-badges">
                                <span>{repo.badgeCounts?.circuits ?? 0} circuits</span>
                                <span>{repo.badgeCounts?.models ?? 0} models</span>
                                <span>{repo.badgeCounts?.runs ?? 0} runs</span>
                            </div>
                        </button>
                    );
                })}
            </section>
        </aside>
    );
}
