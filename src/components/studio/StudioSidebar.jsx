/**
 * StudioSidebar — left panel with Sessions, Tools, and Templates tabs.
 */
import { useState } from 'react';
import { useStudioStore } from '../../stores/studioStore';

const TEMPLATES = [
  { id: 'bell',     icon: '⚛',  name: 'Bell State',      desc: '2-qubit entanglement',       prompt: 'Build a Bell state circuit' },
  { id: 'ghz',      icon: '🔗',  name: 'GHZ State',       desc: '3-qubit entanglement',       prompt: 'Build a GHZ state' },
  { id: 'qft',      icon: '🌊',  name: 'QFT',             desc: 'Quantum Fourier Transform',  prompt: 'Build a 3-qubit QFT circuit' },
  { id: 'grover',   icon: '🔍',  name: "Grover's Search", desc: 'Amplitude amplification',    prompt: "Build Grover's search algorithm" },
  { id: 'teleport', icon: '📡',  name: 'Teleportation',   desc: 'Quantum state transfer',     prompt: 'Build a quantum teleportation circuit' },
  { id: 'vqe',      icon: '⚡',  name: 'VQE Ansatz',      desc: 'Variational eigensolver',    prompt: 'Build a VQE hardware-efficient ansatz' },
];

function formatRelative(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return `${Math.floor(diff / 3600000)}h ago`;
}

export default function StudioSidebar({ onPrompt }) {
  const {
    sessions, activeSessionId, activeSidePanel,
    setActiveSidePanel, newSession, switchSession, deleteSession, renameSession, toolHistory,
  } = useStudioStore();

  return (
    <aside className="studio-sidebar" aria-label="Studio sidebar">
      <div className="studio-sidebar-header">
        <span className="studio-sidebar-title">Studio</span>
      </div>

      <div className="studio-sidebar-tabs" role="tablist" aria-label="Sidebar sections">
        {[['sessions', 'Sessions'], ['tools', 'Tools'], ['templates', 'Templates']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeSidePanel === id}
            className={`studio-sidebar-tab ${activeSidePanel === id ? 'active' : ''}`}
            onClick={() => setActiveSidePanel(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="studio-sidebar-content" role="tabpanel">
        {activeSidePanel === 'sessions' && (
          <SessionsPanel
            sessions={sessions}
            activeSessionId={activeSessionId}
            onNew={newSession}
            onSwitch={switchSession}
            onDelete={deleteSession}
            onRename={renameSession}
          />
        )}
        {activeSidePanel === 'tools' && <ToolsPanel toolHistory={toolHistory} />}
        {activeSidePanel === 'templates' && <TemplatesPanel templates={TEMPLATES} onPrompt={onPrompt} />}
      </div>
    </aside>
  );
}

function SessionsPanel({ sessions, activeSessionId, onNew, onSwitch, onDelete, onRename }) {
  const [editingId, setEditingId] = useState(null);
  const [editVal, setEditVal]     = useState('');

  const startEdit = (s) => { setEditingId(s.id); setEditVal(s.name); };
  const commitEdit = () => {
    if (editingId) onRename(editingId, editVal);
    setEditingId(null);
  };

  return (
    <>
      <button type="button" className="studio-new-session-btn" onClick={onNew}>
        <span>+</span> New Session
      </button>
      <div className="studio-section-label">Recent</div>
      {sessions.map(s => (
        <div key={s.id} className={`studio-session-item ${s.id === activeSessionId ? 'active' : ''}`}>
          {editingId === s.id ? (
            <input
              className="studio-session-rename-input"
              value={editVal}
              autoFocus
              onChange={e => setEditVal(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditingId(null); }}
              onClick={e => e.stopPropagation()}
            />
          ) : (
            <button
              type="button"
              className="studio-session-main"
              onClick={() => onSwitch(s.id)}
              onDoubleClick={() => startEdit(s)}
              aria-current={s.id === activeSessionId ? 'true' : undefined}
              title="Double-click to rename"
            >
              <span className="studio-session-dot" aria-hidden="true" />
              <span className="studio-session-name">{s.name}</span>
              <span className="studio-session-time">{formatRelative(s.createdAt)}</span>
            </button>
          )}
          {sessions.length > 1 && editingId !== s.id && (
            <button
              type="button"
              className="studio-session-delete"
              onClick={e => { e.stopPropagation(); onDelete(s.id); }}
              title="Delete session"
              aria-label={`Delete ${s.name}`}
            >
              ×
            </button>
          )}
        </div>
      ))}
    </>
  );
}

function ToolsPanel({ toolHistory }) {
  return (
    <>
      <div className="studio-section-label">Agent Actions</div>
      {toolHistory.length === 0 ? (
        <div className="studio-empty">No tools used yet.<br />Start a conversation.</div>
      ) : (
        toolHistory.map(t => (
          <div key={t.id} className="studio-tool-item">
            <span className="studio-tool-badge">{t.tool}</span>
            <span className="studio-tool-label">{t.label}</span>
            <span className="studio-tool-time">{formatRelative(t.ts)}</span>
          </div>
        ))
      )}
    </>
  );
}

function TemplatesPanel({ templates, onPrompt }) {
  return (
    <>
      <div className="studio-section-label">Starter Circuits</div>
      {templates.map(t => (
        <button key={t.id} type="button" className="studio-template-card" onClick={() => onPrompt(t.prompt)}>
          <div className="studio-template-icon" aria-hidden="true">{t.icon}</div>
          <div className="studio-template-info">
            <div className="studio-template-name">{t.name}</div>
            <div className="studio-template-desc">{t.desc}</div>
          </div>
        </button>
      ))}
    </>
  );
}
