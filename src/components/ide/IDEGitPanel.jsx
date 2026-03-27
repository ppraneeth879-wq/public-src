export default function IDEGitPanel() {
  const changes = [
    { status: 'M', file: 'circuits/bell_state.qasm' },
    { status: 'A', file: 'circuits/grover_search.qasm' },
    { status: 'M', file: 'notebooks/quantum_intro.ipynb' },
  ];

  const STATUS_COLOR = { M: '#d97706', A: '#0d8177', D: '#ef4444' };
  const STATUS_LABEL = { M: 'Modified', A: 'Added', D: 'Deleted' };

  return (
    <div className="ide-explorer">
      <div className="ide-explorer-header"><span>SOURCE CONTROL</span></div>
      <div className="ide-git-commit-wrap">
        <input className="ide-git-commit-input" placeholder="Message (Ctrl+Enter to commit)" />
        <button className="ide-git-commit-btn">Commit</button>
      </div>
      <div className="ide-explorer-section-label">CHANGES — {changes.length}</div>
      {changes.map(c => (
        <div key={c.file} className="ide-git-row">
          <span className="ide-git-file">{c.file.split('/').pop()}</span>
          <span className="ide-git-path">{c.file}</span>
          <span
            className="ide-git-status"
            style={{ color: STATUS_COLOR[c.status] }}
            title={STATUS_LABEL[c.status]}
          >
            {c.status}
          </span>
        </div>
      ))}
    </div>
  );
}
