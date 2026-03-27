import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icons';

// ── helpers ────────────────────────────────────────────────────────
const EXT_COLOR = {
  py: '#3b82f6', qasm: '#0d8177', ipynb: '#d97706',
  md: '#7c3aed', js: '#f59e0b', ts: '#3b82f6',
  jsx: '#f59e0b', tsx: '#3b82f6', css: '#ec4899',
  html: '#f97316', json: '#d97706', txt: '#8796a5',
};

function dotColor(name) {
  const ext = name.split('.').pop();
  return EXT_COLOR[ext] || '#8796a5';
}

// ── inline input for new file / rename ─────────────────────────────
function InlineInput({ defaultValue = '', placeholder, onCommit, onCancel }) {
  const ref = useRef(null);
  const [val, setVal] = useState(defaultValue);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const commit = () => {
    const trimmed = val.trim();
    if (trimmed) onCommit(trimmed);
    else onCancel();
  };

  return (
    <input
      ref={ref}
      className="ide-inline-input"
      value={val}
      placeholder={placeholder}
      onChange={e => setVal(e.target.value)}
      onKeyDown={e => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') onCancel();
        e.stopPropagation();
      }}
      onBlur={commit}
      onClick={e => e.stopPropagation()}
    />
  );
}

// ── context menu ───────────────────────────────────────────────────
function ContextMenu({ x, y, items, onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const handler = () => onClose();
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="ide-ctx-menu"
      style={{ top: y, left: x }}
      onMouseDown={e => e.stopPropagation()}
    >
      {items.map((item, i) =>
        item === '---'
          ? <div key={i} className="ide-ctx-sep" />
          : (
            <button
              key={i}
              className={`ide-ctx-item${item.danger ? ' danger' : ''}`}
              onClick={() => { item.action(); onClose(); }}
            >
              {item.label}
            </button>
          )
      )}
    </div>
  );
}

// ── single tree node ───────────────────────────────────────────────
function TreeNode({
  node, depth, activeFile,
  onFileClick, onRename, onDelete, onNewFile, onNewFolder,
}) {
  const [open, setOpen] = useState(true);
  const [renaming, setRenaming] = useState(false);
  const [ctx, setCtx] = useState(null);
  const [creating, setCreating] = useState(null); // 'file' | 'folder' | null

  const handleCtx = e => {
    e.preventDefault();
    e.stopPropagation();
    setCtx({ x: e.clientX, y: e.clientY });
  };

  const folderMenuItems = [
    { label: '📄  New File', action: () => setCreating('file') },
    { label: '📁  New Folder', action: () => setCreating('folder') },
    '---',
    { label: '✏️  Rename', action: () => setRenaming(true) },
    { label: '🗑  Delete', action: () => onDelete(node.id), danger: true },
  ];

  const fileMenuItems = [
    { label: '✏️  Rename', action: () => setRenaming(true) },
    { label: '🗑  Delete', action: () => onDelete(node.id), danger: true },
  ];

  if (node.type === 'folder') {
    return (
      <div>
        {ctx && (
          <ContextMenu
            x={ctx.x} y={ctx.y}
            items={folderMenuItems}
            onClose={() => setCtx(null)}
          />
        )}
        <div
          className="ide-tree-row ide-tree-folder"
          style={{ paddingLeft: 6 + depth * 14 }}
          onClick={() => setOpen(o => !o)}
          onContextMenu={handleCtx}
        >
          <span className={`ide-tree-arrow${open ? ' open' : ''}`}>›</span>
          <Icon name="folderOpen" size={14} />
          {renaming ? (
            <InlineInput
              defaultValue={node.name}
              onCommit={name => { onRename(node.id, name); setRenaming(false); }}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <span
              className="ide-tree-label"
              onDoubleClick={e => { e.stopPropagation(); setRenaming(true); }}
            >
              {node.name}
            </span>
          )}
        </div>

        {open && (
          <>
            {node.children?.map(child => (
              <TreeNode
                key={child.id}
                node={child}
                depth={depth + 1}
                activeFile={activeFile}
                onFileClick={onFileClick}
                onRename={onRename}
                onDelete={onDelete}
                onNewFile={onNewFile}
                onNewFolder={onNewFolder}
              />
            ))}

            {/* Inline new-item input */}
            {creating && (
              <div style={{ paddingLeft: 6 + (depth + 1) * 14 }} className="ide-tree-row">
                <span className="ide-file-dot" style={{ background: creating === 'folder' ? '#8796a5' : '#0d8177' }} />
                <InlineInput
                  placeholder={creating === 'folder' ? 'folder name' : 'filename.py'}
                  onCommit={name => {
                    if (creating === 'file') onNewFile(node.id, name);
                    else onNewFolder(node.id, name);
                    setCreating(null);
                  }}
                  onCancel={() => setCreating(null)}
                />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // File node
  return (
    <>
      {ctx && (
        <ContextMenu
          x={ctx.x} y={ctx.y}
          items={fileMenuItems}
          onClose={() => setCtx(null)}
        />
      )}
      <div
        className={`ide-tree-row ide-tree-file${activeFile === node.id ? ' active' : ''}`}
        style={{ paddingLeft: 6 + depth * 14 }}
        onClick={() => onFileClick(node)}
        onContextMenu={handleCtx}
      >
        <span className="ide-file-dot" style={{ background: dotColor(node.name) }} />
        {renaming ? (
          <InlineInput
            defaultValue={node.name}
            onCommit={name => { onRename(node.id, name); setRenaming(false); }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <span
            className="ide-tree-label"
            onDoubleClick={e => { e.stopPropagation(); setRenaming(true); }}
          >
            {node.name}
          </span>
        )}
      </div>
    </>
  );
}

// ── main explorer ──────────────────────────────────────────────────
export default function IDEExplorer({
  files, activeFile,
  onFileOpen, onCreateFile, onCreateFolder, onRenameNode, onDeleteNode,
}) {
  const [creatingRoot, setCreatingRoot] = useState(null); // 'file' | 'folder'

  return (
    <div className="ide-explorer">
      <div className="ide-explorer-header">
        <span>EXPLORER</span>
        <div className="ide-explorer-actions">
          <button
            className="ide-explorer-action-btn"
            title="New File"
            onClick={() => setCreatingRoot('file')}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M9 2H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V6L9 2z" />
              <path d="M9 2v4h4" />
              <path d="M8 9v4M6 11h4" />
            </svg>
          </button>
          <button
            className="ide-explorer-action-btn"
            title="New Folder"
            onClick={() => setCreatingRoot('folder')}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h3l1.5 1.5H13A1.5 1.5 0 0 1 14.5 6v5A1.5 1.5 0 0 1 13 12.5H3A1.5 1.5 0 0 1 1.5 11V4.5z" />
              <path d="M8 7.5v3M6.5 9h3" />
            </svg>
          </button>
        </div>
      </div>

      <div className="ide-explorer-tree">
        {files.length === 0 && !creatingRoot && (
          <div className="ide-explorer-empty">
            <p>No files yet.</p>
            <p>Click <strong>+</strong> above to create one.</p>
          </div>
        )}

        {files.map(node => (
          <TreeNode
            key={node.id}
            node={node}
            depth={0}
            activeFile={activeFile}
            onFileClick={onFileOpen}
            onRename={onRenameNode}
            onDelete={onDeleteNode}
            onNewFile={onCreateFile}
            onNewFolder={onCreateFolder}
          />
        ))}

        {/* Root-level new item input */}
        {creatingRoot && (
          <div className="ide-tree-row" style={{ paddingLeft: 6 }}>
            <span className="ide-file-dot" style={{ background: creatingRoot === 'folder' ? '#8796a5' : '#0d8177' }} />
            <InlineInput
              placeholder={creatingRoot === 'folder' ? 'folder name' : 'filename.py'}
              onCommit={name => {
                if (creatingRoot === 'file') onCreateFile(null, name);
                else onCreateFolder(null, name);
                setCreatingRoot(null);
              }}
              onCancel={() => setCreatingRoot(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
