function createPathBreadcrumbs(path) {
    const tokens = String(path || '').split('/').filter(Boolean);
    const items = [{ label: '/', path: '' }];
    let cursor = '';
    tokens.forEach((token) => {
        cursor = cursor ? `${cursor}/${token}` : token;
        items.push({ label: token, path: cursor });
    });
    return items;
}

export default function HubExplorerPanel({
    panelRef,
    repo,
    branch,
    setBranch,
    currentPath,
    treeEntries,
    loadingTree,
    selectedFile,
    fileContent,
    editingFileContent,
    loadingFile,
    commits,
    actionBusy,
    onOpenPath,
    onOpenFile,
    onChangeEditingFile,
    onSaveFile,
    onCreateFile,
    onCreateFolder,
    onDeletePath,
    onDownloadFile,
    onDuplicateFile,
    onRenamePath,
    onRefresh,
}) {
    const hasRepo = Boolean(repo);
    const breadcrumbs = createPathBreadcrumbs(currentPath);

    return (
        <section className="hub-main" aria-label="Hub repository workspace" ref={panelRef}>
            <header className="hub-main-header">
                <div>
                    <div className="hub-eyebrow">Repository workspace</div>
                    <h1>{hasRepo ? `${repo.owner}/${repo.name}` : 'Select a repository'}</h1>
                    <p>
                        Browse repository trees, inspect source files, and load quantum metadata-ready assets.
                    </p>
                </div>
                {hasRepo && (
                    <div className="hub-header-actions">
                        <label className="hub-field branch" htmlFor="hub-branch-select">
                            <span>Branch</span>
                            <select
                                id="hub-branch-select"
                                value={branch}
                                onChange={(event) => setBranch(event.target.value)}
                            >
                                {(repo.branches || []).map((entry) => (
                                    <option key={entry} value={entry}>{entry}</option>
                                ))}
                            </select>
                        </label>
                        <button type="button" className="hub-button" onClick={onRefresh}>Refresh</button>
                        <button
                            type="button"
                            className="hub-button"
                            onClick={onCreateFolder}
                            disabled={!hasRepo || actionBusy}
                        >
                            New folder
                        </button>
                        <button
                            type="button"
                            className="hub-button"
                            onClick={onCreateFile}
                            disabled={!hasRepo || actionBusy}
                        >
                            New file
                        </button>
                    </div>
                )}
            </header>

            <div className="hub-main-grid">
                <article className="hub-tree-card">
                    <div className="hub-tree-header">
                        <div>
                            <strong>Tree</strong>
                            <div className="hub-breadcrumbs" role="navigation" aria-label="Repository tree breadcrumbs">
                                {breadcrumbs.map((item) => (
                                    <button
                                        key={item.path || 'root'}
                                        type="button"
                                        className={`hub-breadcrumb-button ${item.path === currentPath ? 'active' : ''}`}
                                        onClick={() => onOpenPath(item.path)}
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="hub-tree-list" role="tree">
                        {loadingTree && <div className="hub-empty">Loading tree...</div>}
                        {!loadingTree && treeEntries.length === 0 && <div className="hub-empty">No files found.</div>}
                        {!loadingTree && treeEntries.map((entry) => (
                            <button
                                key={entry.path}
                                type="button"
                                className="hub-tree-entry"
                                onClick={() => {
                                    if (entry.type === 'dir') {
                                        onOpenPath(entry.path);
                                        return;
                                    }
                                    onOpenFile(entry.path);
                                }}
                            >
                                <span>{entry.type === 'dir' ? 'DIR' : 'FILE'}</span>
                                <strong>{entry.name}</strong>
                            </button>
                        ))}
                    </div>
                </article>

                <article className="hub-file-card">
                    <div className="hub-tree-header">
                        <div>
                            <strong>File preview</strong>
                            <span>{selectedFile || 'Select a file to preview'}</span>
                        </div>
                    </div>
                    <div className="hub-file-content">
                        {loadingFile && <div className="hub-empty">Loading file...</div>}
                        {!loadingFile && !selectedFile && (
                            <div className="hub-empty">Choose a file from the tree to inspect content.</div>
                        )}
                        {!loadingFile && selectedFile && (
                            <div className="hub-file-editor-stack">
                                <textarea
                                    value={editingFileContent}
                                    onChange={(event) => onChangeEditingFile(event.target.value)}
                                    spellCheck={false}
                                    className="hub-file-editor"
                                />
                                <div className="hub-file-actions">
                                    <button
                                        type="button"
                                        className="hub-button"
                                        onClick={onSaveFile}
                                        disabled={actionBusy || editingFileContent === fileContent}
                                    >
                                        Save and commit
                                    </button>
                                    <button
                                        type="button"
                                        className="hub-button"
                                        onClick={onDownloadFile}
                                        disabled={!selectedFile}
                                    >
                                        Download
                                    </button>
                                    <button
                                        type="button"
                                        className="hub-button"
                                        onClick={onDuplicateFile}
                                        disabled={actionBusy || !selectedFile}
                                    >
                                        Duplicate
                                    </button>
                                    <button
                                        type="button"
                                        className="hub-button"
                                        onClick={onRenamePath}
                                        disabled={actionBusy || !selectedFile}
                                    >
                                        Rename or move
                                    </button>
                                    <button
                                        type="button"
                                        className="hub-button danger"
                                        onClick={onDeletePath}
                                        disabled={actionBusy}
                                    >
                                        Delete path
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </article>
            </div>

            <article className="hub-tree-card">
                <div className="hub-tree-header">
                    <div>
                        <strong>Commit timeline</strong>
                        <span>{branch}</span>
                    </div>
                </div>
                <div className="hub-commit-list">
                    {commits.length === 0 && <div className="hub-empty">No commits yet for this branch.</div>}
                    {commits.map((commit) => (
                        <article key={commit.id} className="hub-commit-item">
                            <div className="hub-commit-title-row">
                                <strong>{commit.message}</strong>
                                <span>{new Date(commit.committedAt).toLocaleString()}</span>
                            </div>
                            <div className="hub-commit-meta">{commit.author} - {commit.changedPaths.join(', ')}</div>
                        </article>
                    ))}
                </div>
            </article>
        </section>
    );
}
