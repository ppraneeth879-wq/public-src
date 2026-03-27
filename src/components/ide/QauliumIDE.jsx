import { useState, useCallback } from 'react';
import { v4 as uuid } from 'uuid';
import IDEActivityBar from './IDEActivityBar';
import IDEExplorer from './IDEExplorer';
import IDESearchPanel from './IDESearchPanel';
import IDEGitPanel from './IDEGitPanel';
import IDEExtensionsPanel from './IDEExtensionsPanel';
import IDEEditor from './IDEEditor';
import IDEStatusBar from './IDEStatusBar';
import { useIDERunner } from './useIDERunner';
import { getNewFileContent } from './ideFileContents';
import { Icon } from '../icons';
import './ide.css';

const SIDEBAR_WIDTH = 240;

// ── file-tree helpers ──────────────────────────────────────────────

function makeFile(name) {
  return { id: uuid(), type: 'file', name, content: getNewFileContent(name) };
}

function makeFolder(name) {
  return { id: uuid(), type: 'folder', name, children: [] };
}

/** Deep-clone tree and apply a transform to the node with matching id */
function mapTree(nodes, id, fn) {
  return nodes.map(node => {
    if (node.id === id) return fn(node);
    if (node.type === 'folder') return { ...node, children: mapTree(node.children, id, fn) };
    return node;
  });
}

/** Remove node by id from tree */
function removeFromTree(nodes, id) {
  return nodes
    .filter(n => n.id !== id)
    .map(n => n.type === 'folder' ? { ...n, children: removeFromTree(n.children, id) } : n);
}

/** Add a child to the folder with parentId (or root if parentId is null) */
function addToTree(nodes, parentId, child) {
  if (parentId === null) return [...nodes, child];
  return nodes.map(n => {
    if (n.id === parentId && n.type === 'folder') {
      return { ...n, children: [...n.children, child] };
    }
    if (n.type === 'folder') return { ...n, children: addToTree(n.children, parentId, child) };
    return n;
  });
}

/** Find a node by id anywhere in the tree */
function findNode(nodes, id) {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.type === 'folder') {
      const found = findNode(n.children, id);
      if (found) return found;
    }
  }
  return null;
}

/** Build a flat {[id]: node} map from the tree */
function flattenNodes(nodes, acc = {}) {
  for (const n of nodes) {
    acc[n.id] = n;
    if (n.type === 'folder') flattenNodes(n.children, acc);
  }
  return acc;
}

// ── component ──────────────────────────────────────────────────────

export default function QauliumIDE() {
  const [ideTheme, setIdeTheme] = useState('dark');
  const toggleIdeTheme = useCallback(() => setIdeTheme(t => t === 'dark' ? 'light' : 'dark'), []);

  const [sidebarPanel, setSidebarPanel] = useState('explorer');

  // Virtual file system — array of file/folder nodes
  const [fsTree, setFsTree] = useState([]);

  // Per-file content (live edits) keyed by node id
  const [fileContents, setFileContents] = useState({});

  // Open tabs: array of node ids
  const [openTabs, setOpenTabs] = useState([]);
  const [activeTab, setActiveTab] = useState(null); // node id
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  const runner = useIDERunner();
  // ── file system ops ──────────────────────────────────────────────

  const createFile = useCallback((parentId, name) => {
    const node = makeFile(name);
    setFsTree(prev => addToTree(prev, parentId, node));
    // Seed content
    setFileContents(prev => ({ ...prev, [node.id]: node.content }));
    // Auto-open
    setOpenTabs(prev => prev.includes(node.id) ? prev : [...prev, node.id]);
    setActiveTab(node.id);
  }, []);

  const createFolder = useCallback((parentId, name) => {
    const node = makeFolder(name);
    setFsTree(prev => addToTree(prev, parentId, node));
  }, []);

  const renameNode = useCallback((id, newName) => {
    setFsTree(prev => mapTree(prev, id, n => ({ ...n, name: newName })));
  }, []);

  const deleteNode = useCallback((id) => {
    // Close any open tabs for this node (or children)
    setOpenTabs(prev => prev.filter(tabId => tabId !== id));
    setActiveTab(prev => prev === id ? null : prev);
    setFsTree(prev => removeFromTree(prev, id));
    setFileContents(prev => { const next = { ...prev }; delete next[id]; return next; });
  }, []);

  // ── tab ops ──────────────────────────────────────────────────────

  const openFile = useCallback((node) => {
    if (node.type !== 'file') return;
    setOpenTabs(prev => prev.includes(node.id) ? prev : [...prev, node.id]);
    setActiveTab(node.id);
  }, []);

  const closeTab = useCallback((id) => {
    setOpenTabs(prev => {
      const next = prev.filter(t => t !== id);
      setActiveTab(cur => cur === id ? (next[next.length - 1] ?? null) : cur);
      return next;
    });
  }, []);

  const reorderTabs = useCallback((tabId, insertBeforeId) => {
    setOpenTabs(prev => {
      const without = prev.filter(id => id !== tabId);
      if (!insertBeforeId) return [...without, tabId];
      const idx = without.indexOf(insertBeforeId);
      if (idx === -1) return [...without, tabId];
      const next = [...without];
      next.splice(idx, 0, tabId);
      return next;
    });
  }, []);

  const updateContent = useCallback((id, value) => {
    setFileContents(prev => ({ ...prev, [id]: value ?? '' }));
  }, []);

  // ── derived ──────────────────────────────────────────────────────

  const activeNode = activeTab ? findNode(fsTree, activeTab) : null;
  const activeContent = activeTab ? (fileContents[activeTab] ?? '') : '';

  // Build tab objects for IDEEditor
  const tabObjects = openTabs.map(id => {
    const node = findNode(fsTree, id);
    return node ? { id, name: node.name } : null;
  }).filter(Boolean);

  // Flat node map for split pane lookups
  const allNodes = flattenNodes(fsTree);

  // ── search across files ──────────────────────────────────────────
  const searchFiles = useCallback((query) => {
    if (!query.trim()) return [];
    const results = [];
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.type === 'file') {
          const content = fileContents[n.id] ?? '';
          const lines = content.split('\n');
          lines.forEach((line, i) => {
            if (line.toLowerCase().includes(query.toLowerCase())) {
              results.push({ file: n.name, line: i + 1, text: line.trim() });
            }
          });
        } else {
          walk(n.children);
        }
      }
    };
    walk(fsTree);
    return results;
  }, [fsTree, fileContents]);

  return (
    <div className="qaulium-ide" data-theme={ideTheme}>
      {/* Title bar */}
      <div className="ide-title-bar">
        <div className="ide-title-bar-menus">
          {['File', 'Edit', 'View', 'Run', 'Terminal', 'Help'].map(m => (
            <button key={m} className="ide-menu-item">{m}</button>
          ))}
        </div>
        <div className="ide-title-bar-center">
          <span className="ide-title-name">Qaulium Lab</span>
        </div>
        <div className="ide-title-bar-right">
          <button
            className="ide-title-theme-toggle"
            onClick={toggleIdeTheme}
            title={ideTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <Icon name={ideTheme === 'dark' ? 'sun' : 'moon'} size={14} />
          </button>
          <button
            className={`ide-title-action run${runner.running ? ' running' : ''}`}
            onClick={() => window.dispatchEvent(new CustomEvent('ide:run'))}
            disabled={runner.running || !activeNode}
            title="Run active file (Ctrl+Enter)"
          >
            {runner.running
              ? <><span className="ide-run-spinner" /> Running…</>
              : <>▶ Run</>
            }
          </button>
          <button className="ide-title-action" title="Deploy to Qaulium Cloud">⚡ Deploy</button>
        </div>
      </div>

      {/* Main layout */}
      <div className="ide-layout">
        <IDEActivityBar active={sidebarPanel} onSelect={setSidebarPanel} />

        {sidebarPanel && (
          <div className="ide-sidebar" style={{ width: SIDEBAR_WIDTH }}>
            {sidebarPanel === 'explorer' && (
              <IDEExplorer
                files={fsTree}
                activeFile={activeTab}
                onFileOpen={openFile}
                onCreateFile={createFile}
                onCreateFolder={createFolder}
                onRenameNode={renameNode}
                onDeleteNode={deleteNode}
              />
            )}
            {sidebarPanel === 'search' && (
              <IDESearchPanel searchFiles={searchFiles} onFileOpen={(name) => {
                // find node by name and open it
                const walk = (nodes) => {
                  for (const n of nodes) {
                    if (n.type === 'file' && n.name === name) return n;
                    if (n.type === 'folder') { const f = walk(n.children); if (f) return f; }
                  }
                  return null;
                };
                const node = walk(fsTree);
                if (node) openFile(node);
              }} />
            )}
            {sidebarPanel === 'git' && <IDEGitPanel />}
            {sidebarPanel === 'extensions' && <IDEExtensionsPanel />}
          </div>
        )}

        <IDEEditor
          tabs={tabObjects}
          activeTab={activeTab}
          activeContent={activeContent}
          activeNode={activeNode}
          onTabSelect={setActiveTab}
          onTabClose={closeTab}
          onReorderTabs={reorderTabs}
          onContentChange={updateContent}
          onCreateFile={createFile}
          theme={ideTheme}
          runner={runner}
          allContents={fileContents}
          allNodes={allNodes}
          onCursorChange={setCursor}
        />
      </div>

      <IDEStatusBar
        activeFile={activeNode}
        theme={ideTheme}
        onToggleTheme={toggleIdeTheme}
        running={runner.running}
        cursor={cursor}
      />
    </div>
  );
}
