import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';
import { useUIStore } from '../stores/uiStore';
import { Icon } from './icons';

export default function ActivityBar() {
  const showGatePanel = useUIStore((s) => s.showGatePanel);
  const showAIPanel = useUIStore((s) => s.showAIPanel);
  const showBottomPanels = useUIStore((s) => s.showBottomPanels);
  const bottomPanelTab = useUIStore((s) => s.bottomPanelTab);
  const activeModal = useUIStore((s) => s.activeModal);
  const theme = useUIStore((s) => s.theme);
  const togglePanel = useUIStore((s) => s.togglePanel);
  const openModal = useUIStore((s) => s.openModal);
  const setTheme = useUIStore((s) => s.setTheme);
  const setBottomPanelTab = useUIStore((s) => s.setBottomPanelTab);

  const numQubits = useCircuitStore((s) => s.numQubits);
  const getSimulationOps = useCircuitStore((s) => s.getSimulationOps);
  const runSimulation = useSimulationStore((s) => s.runSimulation);
  const isRunning = useSimulationStore((s) => s.isRunning);

  const handleRun = () => {
    const ops = getSimulationOps();
    runSimulation(numQubits, ops);
  };

  const handleDebugger = () => {
    if (!showBottomPanels) togglePanel('showBottomPanels');
    setBottomPanelTab('debugger');
  };

  const handleControl = () => {
    if (!showBottomPanels) togglePanel('showBottomPanels');
    setBottomPanelTab('control');
  };

  const topItems = [
    {
      id: 'gates',
      icon: 'grid',
      label: 'Gates & Operations (Alt+1)',
      active: showGatePanel,
      onClick: () => togglePanel('showGatePanel'),
    },
    {
      id: 'templates',
      icon: 'folderOpen',
      label: 'Starter Templates',
      active: activeModal === 'templates',
      onClick: () => openModal('templates'),
    },
    {
      id: 'simulate',
      icon: 'play',
      label: 'Run Simulation',
      active: isRunning,
      disabled: isRunning,
      onClick: handleRun,
    },
    {
      id: 'debugger',
      icon: 'stepForward',
      label: 'Debugger (Alt+D)',
      active: showBottomPanels && bottomPanelTab === 'debugger',
      onClick: handleDebugger,
    },
    {
      id: 'ai',
      icon: 'assistant',
      label: 'AI Assistant (Alt+3)',
      active: showAIPanel,
      onClick: () => togglePanel('showAIPanel'),
    },
  ];

  return (
    <nav className="activity-bar" aria-label="Activity bar">
      <div className="activity-bar-top">
        {topItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`activity-bar-btn${item.active ? ' active' : ''}`}
            title={item.label}
            aria-label={item.label}
            aria-pressed={item.active}
            disabled={item.disabled}
            onClick={item.onClick}
          >
            <Icon name={item.icon} size={17} />
          </button>
        ))}
      </div>

      <div className="activity-bar-bottom">
        <button
          type="button"
          className={`activity-bar-btn${showBottomPanels && bottomPanelTab === 'control' ? ' active' : ''}`}
          title="Control Panel (Alt+P)"
          aria-label="Control Panel"
          onClick={handleControl}
        >
          <Icon name="sliders" size={20} strokeWidth={1.6} />
        </button>

        <button
          type="button"
          className="activity-bar-btn"
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} strokeWidth={1.6} />
        </button>
      </div>
    </nav>
  );
}