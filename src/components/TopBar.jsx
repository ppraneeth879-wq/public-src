import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { circuitToQASM } from '../engine/qasm';
import { downloadFile, exportCircuitJSON, exportCircuitPNG, exportCircuitSVGWithOptions } from '../engine/export';
import { saveSessionSnapshot } from '../engine/sessions';
import { buildSharePayload, createShareUrl } from '../engine/shareLinks';
import { Icon } from './icons';

function MenuDropdown({ items, onSelect, level = 0 }) {
  const [hoveredKey, setHoveredKey] = useState(null);

  return (
    <div className={`titlebar-dropdown-menu level-${level}`} role="menu">
      {items.map((item) => {
        if (item.type === 'separator') {
          return <div key={item.key} className="titlebar-dropdown-sep" />;
        }

        const hasChildren = Array.isArray(item.children) && item.children.length > 0;
        const disabled = !!item.disabled;

        return (
          <div
            key={item.key}
            className="titlebar-dropdown-item-wrap"
            onMouseEnter={() => setHoveredKey(item.key)}
            onMouseLeave={() => setHoveredKey(null)}
          >
            <button
              className="titlebar-dropdown-item"
              type="button"
              role="menuitem"
              disabled={disabled}
              onClick={() => {
                if (hasChildren || disabled) return;
                onSelect(item);
              }}
            >
              <span>{item.label}</span>
              <span className="titlebar-dropdown-meta">
                {item.meta && <span>{item.meta}</span>}
                {hasChildren && <Icon name="chevronDown" size={12} className="submenu-chevron" />}
              </span>
            </button>
            {hasChildren && hoveredKey === item.key && (
              <div className="titlebar-submenu-wrap">
                <MenuDropdown items={item.children} onSelect={onSelect} level={level + 1} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function TopBar({ isSharedReadOnly = false, onDuplicateShared = null }) {
  const title = useUIStore((s) => s.workspaceTitle);
  const setWorkspaceTitle = useUIStore((s) => s.setWorkspaceTitle);
  const openModal = useUIStore((s) => s.openModal);
  const setShowBottomPanels = useUIStore((s) => s.setShowBottomPanels);
  const setBottomPanelTab = useUIStore((s) => s.setBottomPanelTab);
  const activeSessionId = useUIStore((s) => s.activeSessionId);
  const setActiveSessionId = useUIStore((s) => s.setActiveSessionId);
  const sessionAutosaveEnabled = useUIStore((s) => s.sessionAutosaveEnabled);
  const toggleSessionAutosave = useUIStore((s) => s.toggleSessionAutosave);
  const showGatePanel = useUIStore((s) => s.showGatePanel);
  const showAIPanel = useUIStore((s) => s.showAIPanel);
  const showBottomPanels = useUIStore((s) => s.showBottomPanels);
  const gatePanelWidth = useUIStore((s) => s.gatePanelWidth);
  const bottomPanelHeight = useUIStore((s) => s.bottomPanelHeight);
  const bottomSplitRatio = useUIStore((s) => s.bottomSplitRatio);
  const activeViz = useUIStore((s) => s.activeViz);
  const alignmentMode = useUIStore((s) => s.alignmentMode);
  const showPhaseDisks = useUIStore((s) => s.showPhaseDisks);
  const codeLanguage = useUIStore((s) => s.codeLanguage);
  const inspectMode = useUIStore((s) => s.inspectMode);
  const inspectSelectionGateIds = useUIStore((s) => s.inspectSelectionGateIds);
  const toggleInspectMode = useUIStore((s) => s.toggleInspectMode);
  const togglePanel = useUIStore((s) => s.togglePanel);
  const toggleBottomPanels = useUIStore((s) => s.toggleBottomPanels);
  const resetLayoutSizing = useUIStore((s) => s.resetLayoutSizing);

  const numQubits = useCircuitStore((s) => s.numQubits);
  const numClassical = useCircuitStore((s) => s.numClassical);
  const qubits = useCircuitStore((s) => s.qubits);
  const gates = useCircuitStore((s) => s.gates);
  const favoriteGateIds = useCircuitStore((s) => s.favoriteGateIds);
  const recentGateIds = useCircuitStore((s) => s.recentGateIds);
  const customOperations = useCircuitStore((s) => s.customOperations);
  const circuitNotes = useCircuitStore((s) => s.circuitNotes);
  const bookmarks = useCircuitStore((s) => s.bookmarks);
  const selectedGateIds = useCircuitStore((s) => s.selectedGateIds);
  const clipboard = useCircuitStore((s) => s.clipboard);
  const getSimulationOps = useCircuitStore((s) => s.getSimulationOps);
  const getExpandedOps = useCircuitStore((s) => s.getExpandedOps);
  const clearCircuit = useCircuitStore((s) => s.clearCircuit);
  const addQubit = useCircuitStore((s) => s.addQubit);
  const deleteSelected = useCircuitStore((s) => s.deleteSelected);
  const clearSelection = useCircuitStore((s) => s.clearSelection);
  const selectAllGates = useCircuitStore((s) => s.selectAllGates);
  const copySelected = useCircuitStore((s) => s.copySelected);
  const paste = useCircuitStore((s) => s.paste);
  const undo = useCircuitStore((s) => s.undo);
  const redo = useCircuitStore((s) => s.redo);

  const runSimulation = useSimulationStore((s) => s.runSimulation);
  const resetSimulation = useSimulationStore((s) => s.reset);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const shots = useSimulationStore((s) => s.shots);
  const backend = useSimulationStore((s) => s.backend);
  const noiseEnabled = useSimulationStore((s) => s.noiseEnabled);
  const noiseModel = useSimulationStore((s) => s.noiseModel);
  const noiseStrength = useSimulationStore((s) => s.noiseStrength);
  const playSpeed = useSimulationStore((s) => s.playSpeed);

  const [activeMenu, setActiveMenu] = useState(null);
  const [draftTitle, setDraftTitle] = useState(title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  const [autosaveStatus, setAutosaveStatus] = useState('');
  const menuRef = useRef(null);
  const autosaveDigestRef = useRef('');

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    if (!activeMenu) return undefined;

    const handlePointerDown = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setActiveMenu(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [activeMenu]);

  const buildSessionSnapshot = useCallback(() => ({
    title,
    circuit: {
      numQubits,
      numClassical,
      qubits,
      gates,
      customOperations,
      favoriteGateIds,
      recentGateIds,
      circuitNotes,
      bookmarks,
    },
    ui: {
      showGatePanel,
      showBottomPanels,
      gatePanelWidth,
      bottomPanelHeight,
      bottomSplitRatio,
      activeViz,
      alignmentMode,
      showPhaseDisks,
      codeLanguage,
      sessionAutosaveEnabled,
    },
    simulation: {
      shots,
      backend,
      noiseEnabled,
      noiseModel,
      noiseStrength,
      playSpeed,
    },
  }), [
    activeViz,
    alignmentMode,
    backend,
    bottomPanelHeight,
    bottomSplitRatio,
    codeLanguage,
    customOperations,
    gates,
    bookmarks,
    gatePanelWidth,
    noiseEnabled,
    noiseModel,
    noiseStrength,
    numClassical,
    numQubits,
    qubits,
    playSpeed,
    circuitNotes,
    favoriteGateIds,
    recentGateIds,
    sessionAutosaveEnabled,
    showPhaseDisks,
    shots,
    showBottomPanels,
    showGatePanel,
    title,
  ]);

  const handleSave = useCallback(() => {
    try {
      const snapshot = buildSessionSnapshot();
      const saved = saveSessionSnapshot(snapshot, {
        id: activeSessionId,
        name: title,
      });

      if (saved?.id) {
        setActiveSessionId(saved.id);
        autosaveDigestRef.current = JSON.stringify(snapshot);
        setSaveStatus('Saved');
        window.setTimeout(() => setSaveStatus(''), 1800);
        return true;
      }
    } catch (error) {
      console.error(error);
      setSaveStatus('Save failed');
      window.setTimeout(() => setSaveStatus(''), 2200);
      return false;
    }

    setSaveStatus('Save failed');
    window.setTimeout(() => setSaveStatus(''), 2200);
    return false;
  }, [activeSessionId, buildSessionSnapshot, setActiveSessionId, title]);

  useEffect(() => {
    if (!sessionAutosaveEnabled) {
      setAutosaveStatus('');
      return undefined;
    }

    const tick = () => {
      let snapshot;
      try {
        snapshot = buildSessionSnapshot();
      } catch {
        return;
      }

      const digest = JSON.stringify(snapshot);
      if (digest === autosaveDigestRef.current) return;

      try {
        const saved = saveSessionSnapshot(snapshot, {
          id: activeSessionId,
          name: title,
        });

        if (saved?.id) {
          setActiveSessionId(saved.id);
          autosaveDigestRef.current = digest;
          setAutosaveStatus('Autosaved');
          window.setTimeout(() => setAutosaveStatus(''), 2200);
        }
      } catch {
        setAutosaveStatus('Autosave failed');
        window.setTimeout(() => setAutosaveStatus(''), 2200);
      }
    };

    const interval = window.setInterval(tick, 20000);
    return () => window.clearInterval(interval);
  }, [activeSessionId, buildSessionSnapshot, sessionAutosaveEnabled, setActiveSessionId, title]);

  const commitTitle = () => {
    setWorkspaceTitle(draftTitle);
    setEditingTitle(false);
  };

  const duplicateCurrentFile = () => {
    const snapshot = buildSessionSnapshot();
    const duplicate = saveSessionSnapshot(snapshot, {
      name: `${title} copy`,
    });
    if (duplicate?.id) {
      setActiveSessionId(duplicate.id);
      setWorkspaceTitle(duplicate.name || `${title} copy`);
      setSaveStatus('Duplicated');
      window.setTimeout(() => setSaveStatus(''), 1800);
    }
  };

  const copyShareLink = async () => {
    const payload = buildSharePayload({
      title,
      circuit: {
        numQubits,
        numClassical,
        gates: gates.map((gate) => ({
          gateId: gate.gateId,
          col: gate.col,
          qubits: gate.qubits,
          params: gate.params || {},
        })),
      },
      settings: {
        shots,
        backend,
        noiseEnabled,
        noiseModel,
        noiseStrength,
      },
    });
    const shareUrl = createShareUrl('/composer', payload);

    try {
      await navigator.clipboard.writeText(shareUrl);
      setSaveStatus('Share link copied');
    } catch {
      setSaveStatus('Copy failed');
    }
    window.setTimeout(() => setSaveStatus(''), 1800);
  };

  const markReadOnlyBlocked = useCallback(() => {
    setSaveStatus('Shared circuit is read-only. Duplicate to edit.');
    window.setTimeout(() => setSaveStatus(''), 2200);
  }, []);

  const requireEditable = useCallback(() => {
    if (!isSharedReadOnly) return true;
    markReadOnlyBlocked();
    return false;
  }, [isSharedReadOnly, markReadOnlyBlocked]);

  const menuItems = useMemo(() => ({
    File: [
      { key: 'new', label: 'New' },
      { key: 'importQasm', label: 'Upload .qasm file' },
      { key: 'duplicate', label: 'Duplicate file' },
      { key: 'separator-0', type: 'separator' },
      { key: 'share', label: 'Share' },
      {
        key: 'export',
        label: 'Export',
        children: [
          { key: 'exportImage', label: 'Circuit image (SVG/PNG)' },
          { key: 'exportSvg', label: 'Circuit SVG (quick)' },
          { key: 'exportJson', label: 'Circuit JSON' },
          { key: 'exportQasm', label: 'OpenQASM 2.0' },
        ],
      },
      { key: 'saveSession', label: 'Save file' },
    ],
    Edit: [
      { key: 'undo', label: 'Undo', meta: 'Ctrl+Z' },
      { key: 'redo', label: 'Redo', meta: 'Ctrl+Y' },
      { key: 'cut', label: 'Cut', meta: 'Ctrl+X', disabled: selectedGateIds.length === 0 },
      { key: 'copy', label: 'Copy', meta: 'Ctrl+C', disabled: selectedGateIds.length === 0 },
      { key: 'paste', label: 'Paste', meta: 'Ctrl+V', disabled: clipboard.length === 0 },
      { key: 'separator-1', type: 'separator' },
      { key: 'selectAll', label: 'Select all', meta: 'Ctrl+A', disabled: gates.length === 0 },
      { key: 'clearSelection', label: 'Clear selection', meta: 'Esc', disabled: selectedGateIds.length === 0 },
      { key: 'separator-2', type: 'separator' },
      { key: 'clear', label: 'Clear circuit' },
      { key: 'manageRegisters', label: 'Manage registers' },
      { key: 'vizSeed', label: 'Visualizations seed' },
    ],
    View: [
      {
        key: 'theme',
        label: 'Theme',
        children: [
          { key: 'themeLight', label: 'Light mode' },
          { key: 'themeDark', label: 'Dark mode' },
        ],
      },
      {
        key: 'panels',
        label: 'Panels',
        children: [
          { key: 'toggleGatePanel', label: showGatePanel ? 'Hide operations panel' : 'Show operations panel' },
          { key: 'toggleBottomPanels', label: showBottomPanels ? 'Minimize terminal panel' : 'Expand terminal panel' },
          { key: 'toggleAIPanel', label: showAIPanel ? 'Hide AI assistant panel' : 'Show AI assistant panel' },
          { key: 'showControl', label: 'Open control panel' },
        ],
      },
      {
        key: 'circuit',
        label: 'Circuit',
        children: [
          { key: 'showProbability', label: 'Open probability panel' },
          { key: 'showSphere', label: 'Open sphere panel' },
          { key: 'showCode', label: 'Open code panel' },
          { key: 'showDebugger', label: 'Open debugger panel' },
          { key: 'toggleInspect', label: inspectMode ? 'Disable inspect mode' : 'Enable inspect mode' },
        ],
      },
      { key: 'separator-3', type: 'separator' },
      { key: 'resetLayout', label: 'Reset workspace' },
    ],
    Help: [
      { key: 'firstCircuit', label: 'Build your first circuit' },
      {
        key: 'explore',
        label: 'Explore features',
        children: [
          { key: 'templates', label: 'Starter templates' },
          { key: 'debuggerHelp', label: 'Debugger tools' },
        ],
      },
      { key: 'docs', label: 'Documentation' },
    ],
  }), [clipboard.length, gates.length, inspectMode, selectedGateIds.length, showAIPanel, showBottomPanels, showGatePanel]);

  const handleRun = () => {
    let ops = getSimulationOps();
    if (inspectMode && inspectSelectionGateIds.length > 0) {
      const selected = new Set(inspectSelectionGateIds);
      const filtered = getExpandedOps().filter((gate) => gate.sourceGateId && selected.has(gate.sourceGateId));
      if (filtered.length > 0) {
        ops = filtered
          .sort((a, b) => a.col - b.col || a.row - b.row)
          .filter((gate) => gate.gateId !== 'Barrier')
          .map((gate) => ({ gateId: gate.gateId, qubits: gate.qubits, params: gate.params }));
      }
    }
    runSimulation(numQubits, ops);
  };

  const getCircuitBaseName = useCallback(() => {
    const raw = (title || 'quanta-circuit').trim();
    return raw.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').toLowerCase();
  }, [title]);

  const getNumCols = useCallback(() => {
    if (!gates.length) return 0;
    return gates.reduce((maxCol, gate) => Math.max(maxCol, gate.col || 0), 0) + 1;
  }, [gates]);

  const handleExportSvg = useCallback(() => {
    const svg = exportCircuitSVGWithOptions(gates, qubits, numClassical, getNumCols(), { theme: 'light' });
    downloadFile(svg, `${getCircuitBaseName()}.svg`, 'image/svg+xml;charset=utf-8');
    setSaveStatus('Exported SVG');
    window.setTimeout(() => setSaveStatus(''), 1800);
  }, [gates, getCircuitBaseName, getNumCols, numClassical, qubits]);

  const handleExportImage = useCallback(async () => {
    const formatInput = window.prompt('Export format: svg or png', 'svg');
    if (formatInput === null) return;
    const format = formatInput.trim().toLowerCase() === 'png' ? 'png' : 'svg';

    const themeInput = window.prompt('Theme: light or dark', 'light');
    if (themeInput === null) return;
    const theme = themeInput.trim().toLowerCase() === 'dark' ? 'dark' : 'light';

    const wrapInput = window.prompt('Columns per line (blank for no wrap)', '');
    if (wrapInput === null) return;
    const parsedWrap = Number.parseInt(wrapInput, 10);
    const lineWrap = Number.isFinite(parsedWrap) && parsedWrap > 0 ? parsedWrap : undefined;

    const svg = exportCircuitSVGWithOptions(gates, qubits, numClassical, getNumCols(), { theme, lineWrap });
    if (format === 'svg') {
      downloadFile(svg, `${getCircuitBaseName()}.svg`, 'image/svg+xml;charset=utf-8');
      setSaveStatus('Exported SVG image');
      window.setTimeout(() => setSaveStatus(''), 1800);
      return;
    }

    const pngBlob = await exportCircuitPNG(svg, { scale: 2 });
    if (!pngBlob) {
      setSaveStatus('PNG export failed');
      window.setTimeout(() => setSaveStatus(''), 1800);
      return;
    }
    downloadFile(pngBlob, `${getCircuitBaseName()}.png`, 'image/png');
    setSaveStatus('Exported PNG image');
    window.setTimeout(() => setSaveStatus(''), 1800);
  }, [gates, getCircuitBaseName, getNumCols, numClassical, qubits]);

  const handleExportJson = useCallback(() => {
    const json = exportCircuitJSON({
      numQubits,
      numClassical,
      qubits,
      gates,
      customOperations,
      bookmarks,
      circuitNotes,
    });
    downloadFile(json, `${getCircuitBaseName()}.json`, 'application/json;charset=utf-8');
    setSaveStatus('Exported JSON');
    window.setTimeout(() => setSaveStatus(''), 1800);
  }, [bookmarks, circuitNotes, customOperations, gates, getCircuitBaseName, numClassical, numQubits, qubits]);

  const handleExportQasm = useCallback(() => {
    const qasm = circuitToQASM(numQubits, numClassical, gates);
    downloadFile(qasm, `${getCircuitBaseName()}.qasm`, 'text/plain;charset=utf-8');
    setSaveStatus('Exported QASM');
    window.setTimeout(() => setSaveStatus(''), 1800);
  }, [gates, getCircuitBaseName, numClassical, numQubits]);

  const handleMenuAction = (item) => {
    setActiveMenu(null);

    switch (item.key) {
      case 'saveSession':
        handleSave();
        break;
      case 'new':
      case 'clear':
        if (!requireEditable()) break;
        clearCircuit();
        resetSimulation();
        break;
      case 'importQasm':
        if (!requireEditable()) break;
        openModal('import', { format: 'qasm' });
        break;
      case 'duplicate':
        duplicateCurrentFile();
        break;
      case 'share':
        copyShareLink();
        break;
      case 'exportSvg':
        handleExportSvg();
        break;
      case 'exportImage':
        handleExportImage();
        break;
      case 'exportJson':
        handleExportJson();
        break;
      case 'exportQasm':
        handleExportQasm();
        break;
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'cut':
        if (!requireEditable()) break;
        if (selectedGateIds.length > 0) {
          copySelected();
          deleteSelected();
        }
        break;
      case 'copy':
        if (selectedGateIds.length > 0) copySelected();
        break;
      case 'paste':
        if (!requireEditable()) break;
        paste(1);
        break;
      case 'selectAll':
        selectAllGates();
        break;
      case 'clearSelection':
        clearSelection();
        break;
      case 'manageRegisters':
        if (!requireEditable()) break;
        setShowBottomPanels(true);
        setBottomPanelTab('control');
        break;
      case 'vizSeed':
        if (!requireEditable()) break;
        setShowBottomPanels(true);
        setBottomPanelTab('control');
        break;
      case 'toggleGatePanel':
        togglePanel('showGatePanel');
        break;
      case 'toggleAIPanel':
        togglePanel('showAIPanel');
        break;
      case 'toggleBottomPanels':
        toggleBottomPanels();
        break;
      case 'showProbability':
        setShowBottomPanels(true);
        setBottomPanelTab('probabilities');
        break;
      case 'showSphere':
        setShowBottomPanels(true);
        setBottomPanelTab('sphere');
        break;
      case 'showCode':
        setShowBottomPanels(true);
        setBottomPanelTab('code');
        break;
      case 'showDebugger':
        setShowBottomPanels(true);
        setBottomPanelTab('debugger');
        break;
      case 'showControl':
        setShowBottomPanels(true);
        setBottomPanelTab('control');
        break;
      case 'toggleInspect':
        if (!requireEditable()) break;
        toggleInspectMode();
        break;
      case 'resetLayout':
        resetLayoutSizing();
        break;
      case 'themeLight':
        useUIStore.getState().setTheme('light');
        break;
      case 'themeDark':
        useUIStore.getState().setTheme('dark');
        break;
      case 'firstCircuit':
      case 'templates':
        openModal('templates');
        break;
      case 'debuggerHelp':
        setShowBottomPanels(true);
        setBottomPanelTab('debugger');
        break;
      case 'docs':
        window.open('https://quantum.cloud.ibm.com/composer/docs', '_blank', 'noopener,noreferrer');
        break;
      default:
        break;
    }
  };

  return (
    <header className="circuit-titlebar">
      <div className="titlebar-left">
        {editingTitle ? (
          <input
            className="circuit-name-input"
            autoFocus
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commitTitle();
              if (event.key === 'Escape') {
                setDraftTitle(title);
                setEditingTitle(false);
              }
            }}
          />
        ) : (
          <div className="circuit-name-wrap">
            <button className="circuit-name-display" type="button" onClick={() => setEditingTitle(true)}>
              {title}
            </button>
            <button
              className="circuit-name-edit-btn"
              type="button"
              onClick={() => setEditingTitle(true)}
              title="Edit circuit name"
              aria-label="Edit circuit name"
            >
              ✎
            </button>
          </div>
        )}
        <div className="titlebar-divider" />
        <nav className="titlebar-menus" ref={menuRef} onMouseLeave={() => setActiveMenu(null)}>
          {Object.keys(menuItems).map((menuName) => (
            <div
              key={menuName}
              className="titlebar-menu-wrap"
              onMouseEnter={() => setActiveMenu(menuName)}
            >
              <button
                className={`titlebar-menu-btn ${activeMenu === menuName ? 'active' : ''}`}
                type="button"
                aria-haspopup="menu"
                aria-expanded={activeMenu === menuName}
                onClick={() => setActiveMenu((current) => (current === menuName ? null : menuName))}
              >
                {menuName}
              </button>
              {activeMenu === menuName && (
                <MenuDropdown items={menuItems[menuName]} onSelect={handleMenuAction} />
              )}
            </div>
          ))}
        </nav>
      </div>
      <div className="titlebar-right">
        <button
          type="button"
          className={`autosave-toggle ${sessionAutosaveEnabled ? 'on' : ''}`}
          onClick={() => {
            if (!requireEditable()) return;
            toggleSessionAutosave();
          }}
          title="Automatically save session every 20 seconds"
          aria-pressed={sessionAutosaveEnabled}
          aria-label="Toggle session autosave"
          disabled={isSharedReadOnly}
        >
          <span className="autosave-toggle-track"><span className="autosave-toggle-thumb" /></span>
          <span className="autosave-toggle-label">Session autosave</span>
          {autosaveStatus && <span className="autosave-toggle-state">{autosaveStatus}</span>}
        </button>
        <button
          className="save-btn"
          type="button"
          onClick={() => {
            if (!requireEditable()) return;
            handleSave();
          }}
          aria-label="Save workspace session to browser storage"
          disabled={isSharedReadOnly}
        >
          <Icon name="save" size={14} />
          {saveStatus || 'Save file'}
        </button>
        <button className="save-btn" type="button" onClick={() => openModal('sessions')} aria-label="Open saved sessions">
          <Icon name="folderOpen" size={14} />
          Open saved work
        </button>
        {isSharedReadOnly && typeof onDuplicateShared === 'function' && (
          <button className="save-btn" type="button" onClick={onDuplicateShared} aria-label="Duplicate shared circuit and enable editing">
            <Icon name="save" size={14} />
            Duplicate to edit
          </button>
        )}
        <button type="button" className="run-btn" onClick={handleRun} disabled={isRunning} aria-label="Run simulation">
          {isRunning ? 'Running…' : 'Set up and run'}
          <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
            <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1zm0 1a6 6 0 1 1 0 12A6 6 0 0 1 8 2zm1.5 5.75l-3 2a.25.25 0 0 1-.4-.2v-4a.25.25 0 0 1 .4-.2l3 2a.25.25 0 0 1 0 .4z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
