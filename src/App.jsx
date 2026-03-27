import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import PlatformNav from './components/PlatformNav';
import TopBar from './components/TopBar';
import GatePanel from './components/GatePanel';
import CircuitCanvas from './components/CircuitCanvas';
import BottomPanels from './components/BottomPanels';
import AIAssistantPanel from './components/AIAssistantPanel';
import TemplatesModal from './components/TemplatesModal';
import ActivityBar from './components/ActivityBar';
import SharedCircuitBanner from './components/SharedCircuitBanner';
import { Icon } from './components/icons';
import { useUIStore } from './stores/uiStore';
import { useCircuitStore } from './stores/circuitStore';
import { useSimulationStore } from './stores/simulationStore';
import { saveSessionSnapshot } from './engine/sessions';
import { decodeSharePayload } from './engine/shareLinks';
import { useLocation, useNavigate } from 'react-router-dom';

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function App() {
  const workspaceRef = useRef(null);
  const sharedTokenRef = useRef(null);
  const shortLinkWarnRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useUIStore(s => s.theme);
  const setTheme = useUIStore(s => s.setTheme);
  const setWorkspaceTitle = useUIStore(s => s.setWorkspaceTitle);
  const setActiveSessionId = useUIStore(s => s.setActiveSessionId);
  const showGatePanel = useUIStore(s => s.showGatePanel);
  const showAIPanel = useUIStore(s => s.showAIPanel);
  const showBottomPanels = useUIStore(s => s.showBottomPanels);
  const gatePanelWidth = useUIStore(s => s.gatePanelWidth);
  const aiPanelWidth = useUIStore(s => s.aiPanelWidth);
  const bottomPanelHeight = useUIStore(s => s.bottomPanelHeight);
  const setBottomPanelTab = useUIStore(s => s.setBottomPanelTab);
  const togglePanel = useUIStore(s => s.togglePanel);
  const setGatePanelWidth = useUIStore(s => s.setGatePanelWidth);
  const setAIPanelWidth = useUIStore(s => s.setAIPanelWidth);
  const setBottomPanelHeight = useUIStore(s => s.setBottomPanelHeight);
  const adjustGatePanelWidth = useUIStore(s => s.adjustGatePanelWidth);
  const adjustAIPanelWidth = useUIStore(s => s.adjustAIPanelWidth);
  const adjustBottomPanelHeight = useUIStore(s => s.adjustBottomPanelHeight);
  const resetLayoutSizing = useUIStore(s => s.resetLayoutSizing);
  const [isFullscreen, setIsFullscreen] = useState(() => (
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  ));
  const [isSharedReadOnly, setIsSharedReadOnly] = useState(false);
  const [sharedMeta, setSharedMeta] = useState(null);
  const [showSharedBanner, setShowSharedBanner] = useState(false);

  const loadCircuit = useCircuitStore((s) => s.loadCircuit);
  const numQubits = useCircuitStore((s) => s.numQubits);
  const numClassical = useCircuitStore((s) => s.numClassical);
  const qubits = useCircuitStore((s) => s.qubits);
  const gates = useCircuitStore((s) => s.gates);
  const customOperations = useCircuitStore((s) => s.customOperations);
  const bookmarks = useCircuitStore((s) => s.bookmarks);
  const circuitNotes = useCircuitStore((s) => s.circuitNotes);

  const shots = useSimulationStore((s) => s.shots);
  const backend = useSimulationStore((s) => s.backend);
  const noiseEnabled = useSimulationStore((s) => s.noiseEnabled);
  const noiseModel = useSimulationStore((s) => s.noiseModel);
  const noiseStrength = useSimulationStore((s) => s.noiseStrength);
  const setShots = useSimulationStore((s) => s.setShots);
  const setBackend = useSimulationStore((s) => s.setBackend);
  const setNoiseEnabled = useSimulationStore((s) => s.setNoiseEnabled);
  const setNoiseModel = useSimulationStore((s) => s.setNoiseModel);
  const setNoiseStrength = useSimulationStore((s) => s.setNoiseStrength);
  const resetSimulation = useSimulationStore((s) => s.reset);

  const [activeResize, setActiveResize] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const encoded = params.get('share');
    const shortId = params.get('s');

    if (!encoded && shortId && shortLinkWarnRef.current !== shortId) {
      shortLinkWarnRef.current = shortId;
      window.alert('Short links are not active yet in this frontend build. Ask the sender for the full share link until backend short-link resolution is connected.');
      return;
    }

    if (!encoded || sharedTokenRef.current === encoded) return;

    sharedTokenRef.current = encoded;

    const accepted = window.confirm(
      'This is a shared circuit link. Load it now in read-only mode? You can duplicate it afterward to edit.',
    );
    if (!accepted) return;

    try {
      const payload = decodeSharePayload(encoded);
      loadCircuit(payload.circuit);
      setShots(payload.settings.shots);
      setBackend(payload.settings.backend);
      setNoiseEnabled(payload.settings.noiseEnabled);
      setNoiseModel(payload.settings.noiseModel);
      setNoiseStrength(payload.settings.noiseStrength);
      resetSimulation();
      setWorkspaceTitle(payload.title || 'Shared circuit');
      setSharedMeta({ title: payload.title, createdAt: payload.createdAt });
      setIsSharedReadOnly(true);
      setShowSharedBanner(true);
    } catch (error) {
      window.alert(error?.message || 'Unable to load shared link.');
    }
  }, [
    loadCircuit,
    location.search,
    resetSimulation,
    setBackend,
    setNoiseEnabled,
    setNoiseModel,
    setNoiseStrength,
    setShots,
    setWorkspaceTitle,
  ]);

  const duplicateSharedCircuit = () => {
    const snapshot = {
      title: `${sharedMeta?.title || 'Shared circuit'} copy`,
      circuit: {
        numQubits,
        numClassical,
        qubits,
        gates,
        customOperations,
        bookmarks,
        circuitNotes,
      },
      simulation: {
        shots,
        backend,
        noiseEnabled,
        noiseModel,
        noiseStrength,
      },
    };

    const saved = saveSessionSnapshot(snapshot, {
      name: `${sharedMeta?.title || 'Shared circuit'} copy`,
    });

    if (saved?.id) {
      setActiveSessionId(saved.id);
      setWorkspaceTitle(saved.name || `${sharedMeta?.title || 'Shared circuit'} copy`);
    }

    const params = new URLSearchParams(location.search);
    params.delete('share');
    navigate({ pathname: location.pathname, search: params.toString() ? `?${params.toString()}` : '' }, { replace: true });
    setIsSharedReadOnly(false);
    setShowSharedBanner(false);
  };
  const handleSplitterKeyDown = (event, splitter) => {
    const step = event.shiftKey ? 24 : 12;
    if (splitter === 'left' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      adjustGatePanelWidth(event.key === 'ArrowLeft' ? -step : step);
      return;
    }
    if (splitter === 'right' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      adjustAIPanelWidth(event.key === 'ArrowLeft' ? step : -step);
      return;
    }
    if (splitter === 'bottom' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      adjustBottomPanelHeight(event.key === 'ArrowUp' ? step : -step);
    }
  };

  const gridTemplateColumns = useMemo(() => {
    const columns = [];
    if (showGatePanel) {
      columns.push(`${gatePanelWidth}px`, 'var(--splitter-w)');
    }
    columns.push('minmax(0, 1fr)');
    if (showAIPanel) {
      columns.push('var(--splitter-w)', `${aiPanelWidth}px`);
    }
    return columns.join(' ');
  }, [aiPanelWidth, gatePanelWidth, showAIPanel, showGatePanel]);

  useEffect(() => {
    if (!activeResize) return undefined;

    const handleMove = (event) => {
      const workspace = workspaceRef.current;
      if (!workspace) return;
      const rect = workspace.getBoundingClientRect();

      if (activeResize === 'left') {
        setGatePanelWidth(event.clientX - rect.left);
        return;
      }

      if (activeResize === 'right') {
        setAIPanelWidth(rect.right - event.clientX);
        return;
      }

      if (activeResize === 'bottom') {
        const center = workspace.querySelector('.composer-center');
        if (!center) return;
        const centerRect = center.getBoundingClientRect();
        setBottomPanelHeight(centerRect.bottom - event.clientY);
      }
    };

    const handleUp = () => setActiveResize(null);

    document.body.classList.add('is-resizing');
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      document.body.classList.remove('is-resizing');
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [activeResize, setAIPanelWidth, setBottomPanelHeight, setGatePanelWidth]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  }, [theme]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (isSharedReadOnly) return;
      if (isTypingTarget(event.target)) return;

      if (event.altKey && event.key === '1') {
        event.preventDefault();
        togglePanel('showGatePanel');
        return;
      }

      if (event.altKey && event.key === '2') {
        event.preventDefault();
        togglePanel('showBottomPanels');
        return;
      }

      if (event.altKey && event.key === '3') {
        event.preventDefault();
        togglePanel('showAIPanel');
        return;
      }

      if (event.altKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        if (!showBottomPanels) togglePanel('showBottomPanels');
        setBottomPanelTab('debugger');
        return;
      }

      if (event.altKey && event.key.toLowerCase() === 'c') {
        event.preventDefault();
        if (!showBottomPanels) togglePanel('showBottomPanels');
        setBottomPanelTab('code');
        return;
      }

      if (event.altKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        if (!showBottomPanels) togglePanel('showBottomPanels');
        setBottomPanelTab('control');
        return;
      }

      if (event.altKey && event.key === '0') {
        event.preventDefault();
        resetLayoutSizing();
        return;
      }

      if (event.key === 'F11') {
        event.preventDefault();
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => { });
        } else {
          document.documentElement.requestFullscreen().catch(() => { });
        }
        return;
      }

      if (event.altKey && event.key === 'ArrowLeft' && showGatePanel) {
        event.preventDefault();
        adjustGatePanelWidth(-18);
        return;
      }

      if (event.altKey && event.key === 'ArrowRight' && showGatePanel) {
        event.preventDefault();
        adjustGatePanelWidth(18);
        return;
      }

      if (event.altKey && event.key === 'ArrowUp' && showBottomPanels) {
        event.preventDefault();
        adjustBottomPanelHeight(16);
        return;
      }

      if (event.altKey && event.shiftKey && event.key === 'ArrowLeft' && showAIPanel) {
        event.preventDefault();
        adjustAIPanelWidth(18);
        return;
      }

      if (event.altKey && event.shiftKey && event.key === 'ArrowRight' && showAIPanel) {
        event.preventDefault();
        adjustAIPanelWidth(-18);
        return;
      }

      if (event.altKey && event.key === 'ArrowDown' && showBottomPanels) {
        event.preventDefault();
        adjustBottomPanelHeight(-16);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    adjustBottomPanelHeight,
    adjustAIPanelWidth,
    adjustGatePanelWidth,
    isSharedReadOnly,
    resetLayoutSizing,
    setBottomPanelTab,
    showAIPanel,
    showBottomPanels,
    showGatePanel,
    togglePanel,
  ]);

  return (
    <div className="composer-shell">
      <PlatformNav />
      <TopBar isSharedReadOnly={isSharedReadOnly} onDuplicateShared={duplicateSharedCircuit} />
      {isSharedReadOnly && showSharedBanner && (
        <SharedCircuitBanner
          title={sharedMeta?.title}
          createdAt={sharedMeta?.createdAt}
          onDuplicate={duplicateSharedCircuit}
          onDismiss={() => setShowSharedBanner(false)}
        />
      )}
      <div className="workspace-outer">
        <ActivityBar />
        <main
          ref={workspaceRef}
          className={`workspace composer-clone-layout ${isSharedReadOnly ? 'workspace-readonly' : ''}`}
          style={{
            gridTemplateColumns,
          }}
        >
          {showGatePanel && <GatePanel />}
          {showGatePanel && (
            <div
              className="panel-splitter panel-splitter-vertical"
              onMouseDown={() => setActiveResize('left')}
              title="Resize operations panel"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize operations panel"
              tabIndex={0}
              onKeyDown={(event) => handleSplitterKeyDown(event, 'left')}
            />
          )}

          <section
            className={`composer-center ${showBottomPanels ? '' : 'bottom-collapsed'}`}
            style={{ gridTemplateRows: showBottomPanels ? `1fr var(--splitter-w) ${bottomPanelHeight}px` : '1fr 44px' }}
          >
            <CircuitCanvas />
            {showBottomPanels && (
              <div
                className="panel-splitter panel-splitter-horizontal"
                onMouseDown={() => setActiveResize('bottom')}
                title="Resize bottom panels"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize bottom panels"
                tabIndex={0}
                onKeyDown={(event) => handleSplitterKeyDown(event, 'bottom')}
              />
            )}
            <BottomPanels />
          </section>
          {showAIPanel && (
            <div
              className="panel-splitter panel-splitter-vertical"
              onMouseDown={() => setActiveResize('right')}
              title="Resize AI panel"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize AI panel"
              tabIndex={0}
              onKeyDown={(event) => handleSplitterKeyDown(event, 'right')}
            />
          )}
          {showAIPanel && <AIAssistantPanel />}
        </main>
      </div>
      <footer className="composer-footer">
        <div className="footer-left">
          <button type="button" className="footer-link">Terms &amp; Privacy</button>
          <button type="button" className="footer-link">Cookie preferences</button>
          <button type="button" className="footer-link">Support</button>
          <button type="button" className="footer-link">Accessibility</button>
          <button type="button" className="footer-link">Security</button>
        </div>
        <div className="footer-right">
          <button
            type="button"
            className={`footer-theme-btn ${isFullscreen ? 'active' : ''}`}
            title={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => { });
              } else {
                document.documentElement.requestFullscreen().catch(() => { });
              }
            }}
          >
            <Icon name="desktop" size={15} />
          </button>
          <button
            type="button"
            className={`footer-theme-btn ${theme === 'dark' ? 'active' : ''}`}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
          </button>
        </div>
      </footer>
      <TemplatesModal />
    </div>
  );
}

export default App;
