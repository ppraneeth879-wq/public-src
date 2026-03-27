import { Icon } from '../icons';

const LANG_LABEL = {
  qasm: 'OpenQASM 2.0', py: 'Python 3', ipynb: 'Jupyter Notebook',
  md: 'Markdown', txt: 'Plain Text', json: 'JSON',
  js: 'JavaScript', ts: 'TypeScript', jsx: 'JSX', tsx: 'TSX',
  css: 'CSS', html: 'HTML', circuit: 'Circuit Builder',
};

export default function IDEStatusBar({ activeFile, theme, onToggleTheme, running, cursor }) {
  const ext       = activeFile?.name?.split('.').pop() ?? '';
  const langLabel = LANG_LABEL[ext] ?? 'Plain Text';
  const line      = cursor?.line ?? 1;
  const col       = cursor?.col  ?? 1;

  return (
    <div className="ide-status-bar">
      <div className="ide-status-left">
        <span className="ide-status-item ide-status-branch">
          <Icon name="branch" size={12} />
          main
        </span>
        {running ? (
          <span className="ide-status-item ide-status-running">
            <span className="ide-run-spinner ide-run-spinner--sm" />
            Running…
          </span>
        ) : (
          <span className="ide-status-item">
            <Icon name="info" size={12} />
            0 errors · 0 warnings
          </span>
        )}
      </div>

      <div className="ide-status-right">
        {activeFile && (
          <>
            <span className="ide-status-item" title="Language">{langLabel}</span>
            <span className="ide-status-item" title="Encoding">UTF-8</span>
            <span className="ide-status-item" title="Cursor position">
              Ln {line}, Col {col}
            </span>
          </>
        )}
        <span className="ide-status-item">Qaulium Lab</span>
        <button
          className="ide-status-item ide-status-theme-btn"
          onClick={onToggleTheme}
          title="Toggle IDE theme"
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={12} />
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </div>
    </div>
  );
}
