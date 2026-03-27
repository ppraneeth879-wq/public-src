import { useRef, useState, useCallback, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import IDEWelcome from './IDEWelcome';
import IDETerminal from './IDETerminal';
import IDEOutputPanel from './IDEOutputPanel';
import CircuitBuilder from './CircuitBuilder';
import { getMonacoLang } from './ideFileContents';
import { Icon } from '../icons';

const PANEL_TABS = ['TERMINAL', 'OUTPUT', 'PROBLEMS'];

const MONACO_OPTS = {
  fontSize: 13,
  fontFamily: '"JetBrains Mono", "IBM Plex Mono", Consolas, monospace',
  fontLigatures: true,
  lineHeight: 22,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  renderLineHighlight: 'line',
  smoothScrolling: true,
  cursorBlinking: 'smooth',
  cursorSmoothCaretAnimation: 'on',
  bracketPairColorization: { enabled: true },
  guides: { bracketPairs: true, indentation: true },
  padding: { top: 12, bottom: 12 },
  wordWrap: 'off',
  tabSize: 2,
  renderWhitespace: 'selection',
  quickSuggestions: true,
  formatOnPaste: true,
  formatOnType: true,
};

function tabColor(name) {
  const ext = name?.split('.').pop();
  return {
    qasm: '#0d8177', py: '#3b82f6', ipynb: '#d97706',
    md: '#7c3aed', txt: '#8796a5', json: '#d97706',
    js: '#f59e0b', ts: '#3b82f6', jsx: '#f59e0b',
    tsx: '#3b82f6', css: '#ec4899', html: '#f97316',
    circuit: '#fb923c',
  }[ext] || '#8796a5';
}

function isRunnable(name) {
  return ['py', 'qasm', 'circuit'].includes(name?.split('.').pop());
}

// Module-level drag payload — avoids re-renders during drag
let dragPayload = null;

// ─────────────────────────────────────────────────────────────────
// EditorPane
// ─────────────────────────────────────────────────────────────────
function EditorPane({
  paneId, tabs, activeTab, allContents, allNodes,
  onTabSelect, onTabClose, onContentChange, onCreateFile,
  theme, monacoTheme, onEditorMount, onRun, runner, isSplit,
  onTabDrop,
  onCursorChange,
}) {
  const activeNode    = allNodes[activeTab] ?? null;
  const activeContent = activeTab ? (allContents[activeTab] ?? '') : '';
  const lang          = activeNode ? getMonacoLang(activeNode.name) : 'plaintext';
  const isCircuit     = activeNode?.name?.endsWith('.circuit');
  const canRun        = activeNode && isRunnable(activeNode.name);

  const [dropTarget, setDropTarget] = useState(null); // tabId | 'end' | null
  const [dropSide,   setDropSide]   = useState(null); // 'left' | 'right'

  const handleDragStart = useCallback((e, tab) => {
    dragPayload = { tabId: tab.id, sourcePaneId: paneId, tabName: tab.name };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setDragImage(e.currentTarget, 20, 10);
  }, [paneId]);

  const handleDragEnd = useCallback(() => {
    dragPayload = null;
    setDropTarget(null);
    setDropSide(null);
  }, []);

  const getInsertSide = (e, el) => {
    const rect = el.getBoundingClientRect();
    return (e.clientX - rect.left) < rect.width / 2 ? 'left' : 'right';
  };

  const handleTabDragOver = useCallback((e, tabId, el) => {
    if (!dragPayload) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTarget(tabId);
    setDropSide(getInsertSide(e, el));
  }, []);

  const handleTabBarDragOver = useCallback((e) => {
    if (!dragPayload) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTarget('end');
    setDropSide(null);
  }, []);

  const handleTabDrop = useCallback((e, insertBeforeId) => {
    e.preventDefault();
    if (!dragPayload) return;
    const { tabId, sourcePaneId } = dragPayload;
    onTabDrop(sourcePaneId, tabId, paneId, insertBeforeId ?? null);
    setDropTarget(null);
    setDropSide(null);
    dragPayload = null;
  }, [paneId, onTabDrop]);

  const handleDragLeave = useCallback((e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setDropTarget(null);
      setDropSide(null);
    }
  }, []);

  return (
    <div className="ide-pane">
      {/* ── Tab bar ── */}
      <div
        className={`ide-tab-bar${dropTarget === 'end' ? ' drag-over' : ''}`}
        onDragOver={handleTabBarDragOver}
        onDrop={e => handleTabDrop(e, null)}
        onDragLeave={handleDragLeave}
      >
        {tabs.length === 0 && (
          <div className={`ide-tab-bar-empty${dropTarget !== null ? ' drag-over' : ''}`}>
            {isSplit ? 'Drop a tab here' : 'No files open — create one in the Explorer'}
          </div>
        )}

        {tabs.map(tab => {
          const isDropLeft  = dropTarget === tab.id && dropSide === 'left';
          const isDropRight = dropTarget === tab.id && dropSide === 'right';
          return (
            <div
              key={tab.id}
              className={[
                'ide-tab',
                tab.id === activeTab ? 'active' : '',
                isDropLeft  ? 'drop-left'  : '',
                isDropRight ? 'drop-right' : '',
              ].filter(Boolean).join(' ')}
              draggable
              onDragStart={e => handleDragStart(e, tab)}
              onDragEnd={handleDragEnd}
              onDragOver={e => handleTabDragOver(e, tab.id, e.currentTarget)}
              onDrop={e => {
                e.stopPropagation();
                if (dropSide === 'right') {
                  const idx  = tabs.findIndex(t => t.id === tab.id);
                  const next = tabs[idx + 1];
                  handleTabDrop(e, next?.id ?? null);
                } else {
                  handleTabDrop(e, dropSide === 'left' ? tab.id : null);
                }
              }}
              onClick={() => onTabSelect(paneId, tab.id)}
              title={tab.name}
            >
              {isDropLeft  && <span className="ide-tab-drop-indicator left"  />}
              {isDropRight && <span className="ide-tab-drop-indicator right" />}
              <span className="ide-tab-dot" style={{ background: tabColor(tab.name) }} />
              <span className="ide-tab-name">{tab.name}</span>
              <button
                className="ide-tab-close"
                onClick={e => { e.stopPropagation(); onTabClose(paneId, tab.id); }}
                title="Close"
              >×</button>
            </div>
          );
        })}

        {/* Invisible flex-grow drop zone after all tabs */}
        <div
          className={`ide-tab-drop-end${dropTarget === 'end' ? ' active' : ''}`}
          onDragOver={e => { e.preventDefault(); e.stopPropagation(); setDropTarget('end'); setDropSide(null); }}
          onDrop={e => { e.stopPropagation(); handleTabDrop(e, null); }}
        />
      </div>

      {/* ── Breadcrumb ── */}
      <div className="ide-breadcrumb" style={{ visibility: activeNode ? 'visible' : 'hidden' }}>
        <span className="ide-breadcrumb-root">workspace</span>
        <span className="ide-breadcrumb-sep">›</span>
        <span className="ide-breadcrumb-file">{activeNode?.name ?? ''}</span>
        <div className="ide-breadcrumb-spacer" />
        {canRun && (
          <button
            className={`ide-run-btn${runner.running ? ' running' : ''}`}
            onClick={() => onRun(activeNode.name, activeContent)}
            disabled={runner.running}
            title="Run file (Ctrl+Enter)"
          >
            {runner.running
              ? <><span className="ide-run-spinner" /> Running…</>
              : <>▶ Run</>
            }
          </button>
        )}
      </div>

      {/* ── Content ── */}
      <div className="ide-pane-body">
        {!activeNode ? (
          <IDEWelcome onCreateFile={onCreateFile} />
        ) : isCircuit ? (
          <CircuitBuilder
            content={activeContent}
            onChange={val => onContentChange(activeTab, val)}
            theme={theme}
          />
        ) : (
          <Editor
            key={`${paneId}-${activeTab}`}
            language={lang}
            value={activeContent}
            theme={monacoTheme}
            onMount={(editor, monaco) =>
              onEditorMount(editor, monaco, () => onRun(activeNode.name, activeContent), onCursorChange)
            }
            onChange={val => onContentChange(activeTab, val)}
            options={MONACO_OPTS}
          />
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// IDEEditor (main)
// ─────────────────────────────────────────────────────────────────
export default function IDEEditor({
  tabs, activeTab, activeContent, activeNode,
  onTabSelect, onTabClose, onContentChange, onCreateFile,
  onReorderTabs,
  theme, runner,
  allContents, allNodes,
  onCursorChange,
}) {
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomTab,  setBottomTab]  = useState('TERMINAL');
  const [bottomH,    setBottomH]    = useState(220);
  const monacoRef = useRef(null);

  // Forward cursor changes to parent
  const handleCursorChange = useCallback((pos) => {
    onCursorChange?.(pos);
  }, [onCursorChange]);

  // ── split state ────────────────────────────────────────────────
  const [split,      setSplit]      = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [paneActive, setPaneActive] = useState({ left: activeTab, right: null });
  const [paneTabs,   setPaneTabs]   = useState({ left: [], right: [] });

  // Sync left pane when not split
  useEffect(() => {
    if (!split) {
      setPaneActive(p => ({ ...p, left: activeTab }));
      setPaneTabs(p => ({ ...p, left: tabs }));
    }
  }, [activeTab, tabs, split]);

  const enableSplit = useCallback(() => {
    setPaneTabs({ left: tabs, right: [] });
    setPaneActive({ left: activeTab, right: null });
    setSplit(true);
  }, [tabs, activeTab]);

  const disableSplit = useCallback(() => {
    setSplit(false);
    setPaneTabs(p => {
      const merged = [...p.left];
      for (const t of p.right) {
        if (!merged.find(x => x.id === t.id)) merged.push(t);
      }
      return { left: merged, right: [] };
    });
  }, []);

  // New tab opened externally → add to left pane in split mode
  useEffect(() => {
    if (!split) return;
    for (const tab of tabs) {
      const inLeft  = paneTabs.left.find(t => t.id === tab.id);
      const inRight = paneTabs.right.find(t => t.id === tab.id);
      if (!inLeft && !inRight) {
        setPaneTabs(p => ({ ...p, left: [...p.left, tab] }));
        setPaneActive(p => ({ ...p, left: tab.id }));
      }
    }
  }, [tabs, split]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePaneTabSelect = useCallback((paneId, tabId) => {
    setPaneActive(p => ({ ...p, [paneId]: tabId }));
    onTabSelect(tabId);
  }, [onTabSelect]);

  const handlePaneTabClose = useCallback((paneId, tabId) => {
    setPaneTabs(prev => {
      const next = prev[paneId].filter(t => t.id !== tabId);
      if (paneId === 'right' && next.length === 0) {
        setSplit(false);
        return { left: prev.left, right: [] };
      }
      return { ...prev, [paneId]: next };
    });
    setPaneActive(prev => {
      if (prev[paneId] !== tabId) return prev;
      const remaining = paneTabs[paneId].filter(t => t.id !== tabId);
      return { ...prev, [paneId]: remaining[remaining.length - 1]?.id ?? null };
    });
    onTabClose(tabId);
  }, [paneTabs, onTabClose]);

  // ── tab drag-and-drop ──────────────────────────────────────────
  const handleTabDrop = useCallback((sourcePaneId, tabId, targetPaneId, insertBeforeId) => {
    if (split) {
      // Cross-pane or same-pane reorder
      setPaneTabs(prev => {
        const srcList = [...prev[sourcePaneId]];
        const tab = srcList.find(t => t.id === tabId);
        if (!tab) return prev;

        const srcNext = srcList.filter(t => t.id !== tabId);

        if (sourcePaneId === targetPaneId) {
          // Reorder within same pane
          const reordered = srcNext;
          if (insertBeforeId) {
            const idx = reordered.findIndex(t => t.id === insertBeforeId);
            if (idx === -1) reordered.push(tab);
            else reordered.splice(idx, 0, tab);
          } else {
            reordered.push(tab);
          }
          return { ...prev, [sourcePaneId]: reordered };
        } else {
          // Move to other pane
          const dstList = [...prev[targetPaneId]];
          if (insertBeforeId) {
            const idx = dstList.findIndex(t => t.id === insertBeforeId);
            if (idx === -1) dstList.push(tab);
            else dstList.splice(idx, 0, tab);
          } else {
            dstList.push(tab);
          }
          return { ...prev, [sourcePaneId]: srcNext, [targetPaneId]: dstList };
        }
      });
      setPaneActive(p => ({ ...p, [targetPaneId]: tabId }));
      onTabSelect(tabId);
    } else {
      // Single pane — reorder global tabs
      onReorderTabs?.(tabId, insertBeforeId);
      onTabSelect(tabId);
    }
  }, [split, onTabSelect, onReorderTabs]);

  // ── Monaco setup ───────────────────────────────────────────────
  const monacoTheme = theme === 'dark' ? 'qaulium-dark' : 'qaulium-light';

  const handleEditorMount = useCallback((editor, monaco, runFn, cursorCb) => {
    if (!monacoRef.current) {
      monacoRef.current = monaco;

      monaco.editor.defineTheme('qaulium-light', {
        base: 'vs', inherit: true,
        rules: [
          { token: 'comment',  foreground: '8796a5', fontStyle: 'italic' },
          { token: 'keyword',  foreground: '0d8177', fontStyle: 'bold' },
          { token: 'string',   foreground: '47b8ae' },
          { token: 'number',   foreground: 'd97706' },
          { token: 'type',     foreground: '7c3aed' },
        ],
        colors: {
          'editor.background': '#f5f7fc', 'editor.foreground': '#1e2a3a',
          'editor.lineHighlightBackground': '#e8edf520',
          'editor.selectionBackground': '#0d817730',
          'editorLineNumber.foreground': '#b5bfc6',
          'editorLineNumber.activeForeground': '#0d8177',
          'editorCursor.foreground': '#0d8177',
          'editorWidget.background': '#eff2f9', 'editorWidget.border': '#b5bfc640',
          'input.background': '#e8edf5', 'input.foreground': '#1e2a3a',
          'scrollbarSlider.background': '#b5bfc640',
        },
      });

      monaco.editor.defineTheme('qaulium-dark', {
        base: 'vs-dark', inherit: true,
        rules: [
          { token: 'comment',  foreground: '95a3b7', fontStyle: 'italic' },
          { token: 'keyword',  foreground: '5fd0c4', fontStyle: 'bold' },
          { token: 'string',   foreground: 'a9f1e8' },
          { token: 'number',   foreground: 'ffd089' },
          { token: 'type',     foreground: 'd9c2ff' },
        ],
        colors: {
          'editor.background': '#161f2b', 'editor.foreground': '#e7edf8',
          'editor.lineHighlightBackground': '#1a263520',
          'editor.selectionBackground': '#5fd0c430',
          'editorLineNumber.foreground': '#4f5f74',
          'editorLineNumber.activeForeground': '#5fd0c4',
          'editorCursor.foreground': '#5fd0c4',
          'editorWidget.background': '#121823', 'editorWidget.border': '#4f5f7440',
          'input.background': '#1a2633', 'input.foreground': '#e7edf8',
          'scrollbarSlider.background': '#4f5f7440',
        },
      });

      monaco.editor.setTheme(monacoTheme);
    }

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, runFn);

    // Live cursor position for status bar
    editor.onDidChangeCursorPosition(e => {
      cursorCb?.({ line: e.position.lineNumber, col: e.position.column });
    });
  }, [monacoTheme]);

  // Theme switch
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(monacoTheme);
    }
  }, [monacoTheme]);

  // ── run ────────────────────────────────────────────────────────
  const handleRun = useCallback((name, content) => {
    if (!name) return;
    setBottomTab('OUTPUT');
    setBottomOpen(true);
    runner.run(name, content);
  }, [runner]);

  useEffect(() => {
    const handler = () => {
      if (activeNode) handleRun(activeNode.name, activeContent);
    };
    window.addEventListener('ide:run', handler);
    return () => window.removeEventListener('ide:run', handler);
  }, [handleRun, activeNode, activeContent]);

  // ── split divider drag ─────────────────────────────────────────
  const splitContainerRef = useRef(null);
  const startSplitDrag = useCallback(e => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const onMove = mv => {
      const rect = container.getBoundingClientRect();
      setSplitRatio(Math.max(0.2, Math.min(0.8, (mv.clientX - rect.left) / rect.width)));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, []);

  // ── bottom panel drag ──────────────────────────────────────────
  const startBottomDrag = useCallback(e => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = bottomH;
    const onMove = mv => setBottomH(Math.max(80, Math.min(500, startH + (startY - mv.clientY))));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [bottomH]);

  const paneProps = {
    allContents, allNodes,
    onContentChange, onCreateFile,
    theme, monacoTheme,
    onEditorMount: handleEditorMount,
    onRun: handleRun,
    runner,
    onCursorChange: handleCursorChange,
    onTabDrop: handleTabDrop,
  };

  const panesBottom = bottomOpen ? bottomH + 28 : 28;

  return (
    <div className="ide-editor-area">
      {/* ── Toolbar (split button) ── */}
      <div className="ide-editor-toolbar">
        <div className="ide-editor-toolbar-spacer" />
        <button
          className={`ide-split-btn${split ? ' active' : ''}`}
          onClick={split ? disableSplit : enableSplit}
          title={split ? 'Close split editor' : 'Split editor right'}
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <rect x="1.5" y="2.5" width="5.5" height="11" rx="1" />
            <rect x="9"   y="2.5" width="5.5" height="11" rx="1" />
          </svg>
          {split ? 'Unsplit' : 'Split'}
        </button>
      </div>

      {/* ── Panes ── */}
      <div
        className={`ide-panes${split ? ' split' : ''}`}
        ref={splitContainerRef}
        style={{ bottom: panesBottom }}
      >
        <div
          className="ide-pane-wrap"
          style={split ? { width: `${splitRatio * 100}%` } : { flex: 1 }}
        >
          <EditorPane
            paneId="left"
            tabs={split ? paneTabs.left : tabs}
            activeTab={split ? paneActive.left : activeTab}
            isSplit={split}
            onTabSelect={split ? handlePaneTabSelect : (_, id) => onTabSelect(id)}
            onTabClose={split ? handlePaneTabClose : (_, id) => onTabClose(id)}
            {...paneProps}
          />
        </div>

        {split && <div className="ide-split-divider" onMouseDown={startSplitDrag} />}

        {split && (
          <div className="ide-pane-wrap" style={{ flex: 1 }}>
            <EditorPane
              paneId="right"
              tabs={paneTabs.right}
              activeTab={paneActive.right}
              isSplit
              onTabSelect={handlePaneTabSelect}
              onTabClose={handlePaneTabClose}
              {...paneProps}
            />
          </div>
        )}
      </div>

      {/* ── Bottom resize handle ── */}
      <div
        className="ide-bottom-resize"
        onMouseDown={startBottomDrag}
        style={{ bottom: panesBottom }}
      />

      {/* ── Bottom panel ── */}
      <div className="ide-bottom-panel" style={{ height: bottomOpen ? bottomH : 0 }}>
        <div className="ide-bottom-tabs">
          {PANEL_TABS.map(t => (
            <button
              key={t}
              className={`ide-bottom-tab${bottomTab === t ? ' active' : ''}`}
              onClick={() => { setBottomTab(t); setBottomOpen(true); }}
            >
              {t}
              {t === 'OUTPUT' && runner.output.length > 0 && (
                <span className="ide-bottom-tab-badge" />
              )}
            </button>
          ))}
          <div className="ide-bottom-tabs-spacer" />
          <button
            className="ide-bottom-toggle"
            onClick={() => setBottomOpen(o => !o)}
            title={bottomOpen ? 'Hide panel' : 'Show panel'}
          >
            <Icon name={bottomOpen ? 'panelMin' : 'panelExpand'} size={14} />
          </button>
        </div>
        {bottomOpen && (
          <div className="ide-bottom-content">
            {bottomTab === 'TERMINAL' && <IDETerminal />}
            {bottomTab === 'OUTPUT'   && (
              <IDEOutputPanel output={runner.output} onClear={runner.clearOutput} running={runner.running} />
            )}
            {bottomTab === 'PROBLEMS' && (
              <div className="ide-bottom-empty">
                <Icon name="info" size={16} />
                <span>No problems detected.</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Export cursor state so IDEStatusBar can consume it via prop
export { };
