const STARTERS = [
  { label: 'New QASM Circuit', icon: '⚛', ext: 'qasm', filename: 'circuit.qasm' },
  { label: 'New Circuit Builder', icon: '🔮', ext: 'circuit', filename: 'my_circuit.circuit' },
  { label: 'New Python Script', icon: '🐍', ext: 'py', filename: 'script.py' },
  { label: 'New Markdown Doc', icon: '📝', ext: 'md', filename: 'notes.md' },
];

export default function IDEWelcome({ onCreateFile }) {
  return (
    <div className="ide-welcome">
      <div className="ide-welcome-inner">
        <div className="ide-welcome-logo">
          <span className="ide-welcome-logo-q">Q</span>
          <span className="ide-welcome-logo-text">aulium Lab</span>
        </div>
        <p className="ide-welcome-tagline">
          Your quantum development environment — write, simulate, and deploy circuits at the speed of thought.
        </p>

        <div className="ide-welcome-grid">
          <div className="ide-welcome-section">
            <div className="ide-welcome-section-title">Create a file</div>
            {STARTERS.map(s => (
              <button
                key={s.label}
                className="ide-welcome-action"
                onClick={() => onCreateFile(null, s.filename)}
              >
                <span className="ide-welcome-action-icon">{s.icon}</span>
                {s.label}
              </button>
            ))}
          </div>

          <div className="ide-welcome-section">
            <div className="ide-welcome-section-title">Getting started</div>
            <div className="ide-welcome-hint">
              <div className="ide-welcome-hint-row">
                <kbd>New File</kbd>
                <span>Click the <strong>+</strong> icon in the Explorer panel</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Rename</kbd>
                <span>Double-click any file or folder name</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Delete</kbd>
                <span>Right-click → Delete</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Run</kbd>
                <span>Open a <code>.py</code> or <code>.qasm</code> file and press ▶</span>
              </div>
            </div>
          </div>

          <div className="ide-welcome-section">
            <div className="ide-welcome-section-title">Shortcuts</div>
            <div className="ide-welcome-hint">
              <div className="ide-welcome-hint-row">
                <kbd>Ctrl+Enter</kbd><span>Run active file</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Ctrl+Z</kbd><span>Undo</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Ctrl+/</kbd><span>Toggle comment</span>
              </div>
              <div className="ide-welcome-hint-row">
                <kbd>Ctrl+F</kbd><span>Find in file</span>
              </div>
            </div>
          </div>
        </div>

        <div className="ide-welcome-tip">
          <span className="ide-welcome-tip-label">TIP</span>
          Python files run via Pyodide (in-browser). QASM files run through the Qaulium statevector simulator. Results appear in the OUTPUT panel.
        </div>
      </div>
    </div>
  );
}
