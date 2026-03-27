import { useState } from 'react';
import { Icon } from '../icons';

const REGISTRY = [
  {
    id: 'qaulium-quantum',
    name: 'Qaulium Quantum',
    publisher: 'Qaulium',
    version: '1.4.2',
    desc: 'QASM syntax highlighting, circuit preview & Qaulium Cloud integration.',
    accent: '#0d8177',
    tags: ['quantum', 'qasm', 'qaulium'],
    builtin: true, // can't uninstall
  },
  {
    id: 'ms-python',
    name: 'Python',
    publisher: 'Microsoft',
    version: '2024.4.1',
    desc: 'IntelliSense, linting, debugging, code navigation and formatting for Python.',
    accent: '#3b82f6',
    tags: ['python', 'linting', 'debug'],
  },
  {
    id: 'ms-jupyter',
    name: 'Jupyter',
    publisher: 'Microsoft',
    version: '2024.3.0',
    desc: 'Jupyter notebook support — run cells, view outputs, manage kernels.',
    accent: '#d97706',
    tags: ['jupyter', 'notebook', 'python'],
  },
  {
    id: 'ibm-qiskit',
    name: 'Qiskit',
    publisher: 'IBM Quantum',
    version: '0.9.1',
    desc: 'Qiskit code snippets, circuit diagram previews and IBM Quantum backend integration.',
    accent: '#7c3aed',
    tags: ['qiskit', 'quantum', 'ibm'],
  },
  {
    id: 'gitkraken-gitlens',
    name: 'GitLens',
    publisher: 'GitKraken',
    version: '15.0.4',
    desc: 'Supercharge Git — inline blame, history explorer, branch comparisons.',
    accent: '#f59e0b',
    tags: ['git', 'vcs', 'blame'],
  },
  {
    id: 'esbenp-prettier',
    name: 'Prettier',
    publisher: 'Prettier',
    version: '10.4.0',
    desc: 'Opinionated code formatter supporting Python, JS, JSON, Markdown and more.',
    accent: '#ec4899',
    tags: ['formatter', 'python', 'json'],
  },
  {
    id: 'ms-pylance',
    name: 'Pylance',
    publisher: 'Microsoft',
    version: '2024.4.2',
    desc: 'Fast, feature-rich Python language support with type checking via Pyright.',
    accent: '#3b82f6',
    tags: ['python', 'types', 'intellisense'],
  },
  {
    id: 'pennylane-ext',
    name: 'PennyLane',
    publisher: 'Xanadu',
    version: '0.36.0',
    desc: 'PennyLane snippets, device selector and quantum ML circuit helpers.',
    accent: '#10b981',
    tags: ['pennylane', 'quantum', 'ml'],
  },
];

const DEFAULT_INSTALLED = new Set(['qaulium-quantum', 'ms-python', 'ms-jupyter']);

export default function IDEExtensionsPanel() {
  const [installed, setInstalled] = useState(DEFAULT_INSTALLED);
  const [installing, setInstalling] = useState(new Set()); // ids currently "installing"
  const [uninstalling, setUninstalling] = useState(new Set());
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null); // ext id for detail view

  const filtered = REGISTRY.filter(e => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.publisher.toLowerCase().includes(q) ||
      e.tags.some(t => t.includes(q))
    );
  });

  const installedList = filtered.filter(e => installed.has(e.id));
  const availableList = filtered.filter(e => !installed.has(e.id));

  const install = (id) => {
    setInstalling(prev => new Set([...prev, id]));
    setTimeout(() => {
      setInstalled(prev => new Set([...prev, id]));
      setInstalling(prev => { const n = new Set(prev); n.delete(id); return n; });
    }, 1200);
  };

  const uninstall = (id) => {
    setUninstalling(prev => new Set([...prev, id]));
    setTimeout(() => {
      setInstalled(prev => { const n = new Set(prev); n.delete(id); return n; });
      setUninstalling(prev => { const n = new Set(prev); n.delete(id); return n; });
      if (detail === id) setDetail(null);
    }, 800);
  };

  // Detail view
  if (detail) {
    const ext = REGISTRY.find(e => e.id === detail);
    const isInstalled = installed.has(ext.id);
    const isUninstalling = uninstalling.has(ext.id);
    return (
      <div className="ide-explorer">
        <div className="ide-explorer-header">
          <button className="ide-ext-back-btn" onClick={() => setDetail(null)}>
            ‹ Back
          </button>
        </div>
        <div className="ide-ext-detail">
          <div className="ide-ext-detail-hero">
            <div className="ide-ext-icon ide-ext-icon--lg" style={{ background: ext.accent + '22', color: ext.accent }}>
              {ext.name[0]}
            </div>
            <div>
              <div className="ide-ext-name" style={{ fontSize: 15 }}>{ext.name}</div>
              <div className="ide-ext-publisher">{ext.publisher} · v{ext.version}</div>
            </div>
          </div>
          <p className="ide-ext-detail-desc">{ext.desc}</p>
          <div className="ide-ext-detail-tags">
            {ext.tags.map(t => <span key={t} className="ide-ext-tag">{t}</span>)}
          </div>
          {isInstalled ? (
            ext.builtin ? (
              <div className="ide-ext-builtin-note">Built-in — cannot be uninstalled</div>
            ) : (
              <button
                className="ide-ext-detail-btn uninstall"
                onClick={() => uninstall(ext.id)}
                disabled={isUninstalling}
              >
                {isUninstalling ? <><span className="ide-run-spinner ide-run-spinner--dark" /> Uninstalling…</> : '🗑  Uninstall'}
              </button>
            )
          ) : (
            <button
              className="ide-ext-detail-btn install"
              onClick={() => install(ext.id)}
              disabled={installing.has(ext.id)}
            >
              {installing.has(ext.id) ? <><span className="ide-run-spinner" /> Installing…</> : '⬇  Install'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="ide-explorer">
      <div className="ide-explorer-header"><span>EXTENSIONS</span></div>

      {/* Search */}
      <div className="ide-search-input-wrap" style={{ margin: '0 10px 8px' }}>
        <Icon name="search" size={13} />
        <input
          className="ide-search-input"
          placeholder="Search extensions…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search && (
          <button className="ide-search-clear" onClick={() => setSearch('')}>×</button>
        )}
      </div>

      {/* Installed */}
      {installedList.length > 0 && (
        <>
          <div className="ide-explorer-section-label">
            INSTALLED — {installedList.length}
          </div>
          {installedList.map(ext => (
            <ExtCard
              key={ext.id}
              ext={ext}
              isInstalled
              isUninstalling={uninstalling.has(ext.id)}
              onUninstall={() => uninstall(ext.id)}
              onDetail={() => setDetail(ext.id)}
            />
          ))}
        </>
      )}

      {/* Available */}
      {availableList.length > 0 && (
        <>
          <div className="ide-explorer-section-label" style={{ marginTop: 8 }}>
            {search ? 'RESULTS' : 'AVAILABLE'} — {availableList.length}
          </div>
          {availableList.map(ext => (
            <ExtCard
              key={ext.id}
              ext={ext}
              isInstalled={false}
              isInstalling={installing.has(ext.id)}
              onInstall={() => install(ext.id)}
              onDetail={() => setDetail(ext.id)}
            />
          ))}
        </>
      )}

      {filtered.length === 0 && (
        <div className="ide-search-empty">No extensions match "{search}"</div>
      )}
    </div>
  );
}

function ExtCard({ ext, isInstalled, isInstalling, isUninstalling, onInstall, onUninstall, onDetail }) {
  return (
    <div className="ide-ext-card" onClick={onDetail}>
      <div className="ide-ext-icon" style={{ background: ext.accent + '22', color: ext.accent }}>
        {ext.name[0]}
      </div>
      <div className="ide-ext-info">
        <div className="ide-ext-name">{ext.name}</div>
        <div className="ide-ext-publisher">{ext.publisher} · v{ext.version}</div>
        <div className="ide-ext-desc">{ext.desc}</div>
      </div>
      <div onClick={e => e.stopPropagation()}>
        {isInstalled ? (
          ext.builtin ? (
            <span className="ide-ext-btn installed">Built-in</span>
          ) : (
            <button
              className="ide-ext-btn uninstall-btn"
              onClick={onUninstall}
              disabled={isUninstalling}
              title="Uninstall"
            >
              {isUninstalling ? <span className="ide-run-spinner ide-run-spinner--dark" /> : '✕'}
            </button>
          )
        ) : (
          <button
            className="ide-ext-btn"
            onClick={onInstall}
            disabled={isInstalling}
            title="Install"
          >
            {isInstalling
              ? <span className="ide-run-spinner" />
              : '⬇'}
          </button>
        )}
      </div>
    </div>
  );
}
