import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from './icons';
import { useUIStore } from '../stores/uiStore';
import { useCircuitStore } from '../stores/circuitStore';
import { useSimulationStore } from '../stores/simulationStore';

export default function PlatformNav() {
  const navigate = useNavigate();
  const searchInputRef = useRef(null);
  const searchWrapRef = useRef(null);
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const setShowBottomPanels = useUIStore((s) => s.setShowBottomPanels);
  const setBottomPanelTab = useUIStore((s) => s.setBottomPanelTab);
  const togglePanel = useUIStore((s) => s.togglePanel);
  const openModal = useUIStore((s) => s.openModal);

  const numQubits = useCircuitStore((s) => s.numQubits);
  const getSimulationOps = useCircuitStore((s) => s.getSimulationOps);
  const runSimulation = useSimulationStore((s) => s.runSimulation);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      setIsOpen(true);
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointer = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [isOpen]);

  const commandItems = useMemo(() => ([
    {
      key: 'open-composer',
      label: 'Open Quantum Composer',
      hint: 'Navigate',
      keywords: 'home composer circuit workspace',
      action: () => navigate('/composer'),
    },
    {
      key: 'open-notebook',
      label: 'Open Qaulium Lab Notebook',
      hint: 'Navigate',
      keywords: 'notebook jupyter lab qaulium',
      action: () => navigate('/notebook'),
    },
    {
      key: 'open-cloud',
      label: 'Open Qaulium Cloud',
      hint: 'Navigate',
      keywords: 'cloud jobs simulation qaulium aws spaces',
      action: () => navigate('/cloud'),
    },
    {
      key: 'open-hub',
      label: 'Open Qaulium Hub',
      hint: 'Navigate',
      keywords: 'hub forgejo git repositories pull requests issues',
      action: () => navigate('/hub'),
    },
    {
      key: 'open-algorithms',
      label: 'Open Algorithm Library',
      hint: 'Navigate',
      keywords: 'algorithms library catalog grover qft shor vqe qaoa phase estimation',
      action: () => navigate('/algorithms'),
    },
    {
      key: 'open-simulation',
      label: 'Open Simulation Space',
      hint: 'Navigate',
      keywords: 'simulation space runs noise compare backend visualizations',
      action: () => navigate('/simulation'),
    },
    {
      key: 'open-studio',
      label: 'Open Quanta Studio',
      hint: 'Navigate',
      keywords: 'studio ai agent chat circuit builder workspace playground',
      action: () => navigate('/studio'),
    },
    {
      key: 'open-profiler',
      label: 'Open Circuit Profiler',
      hint: 'Navigate',
      keywords: 'profiler optimizer gate count depth fidelity device comparison',
      action: () => navigate('/profiler'),
    },
    {
      key: 'open-qec',
      label: 'Open QEC Playground',
      hint: 'Navigate',
      keywords: 'qec error correction surface code steane shor stabilizer syndrome decoder',
      action: () => navigate('/qec'),
    },
    {
      key: 'open-lab',
      label: 'Open Physics Lab',
      hint: 'Navigate',
      keywords: 'physics lab chemistry vqe molecule condensed matter qml quantum machine learning annealing',
      action: () => navigate('/lab'),
    },
    {
      key: 'run-circuit',
      label: 'Run Circuit',
      hint: 'Simulation',
      keywords: 'run execute simulate setup',
      action: () => {
        runSimulation(numQubits, getSimulationOps());
      },
    },
    {
      key: 'open-probability',
      label: 'Open Probability Panel',
      hint: 'Panels',
      keywords: 'probability histogram panel',
      action: () => {
        setShowBottomPanels(true);
        setBottomPanelTab('probabilities');
      },
    },
    {
      key: 'open-sphere',
      label: 'Open Sphere Panel',
      hint: 'Panels',
      keywords: 'sphere qsphere bloch panel',
      action: () => {
        setShowBottomPanels(true);
        setBottomPanelTab('sphere');
      },
    },
    {
      key: 'open-code',
      label: 'Open Code Panel',
      hint: 'Panels',
      keywords: 'code qasm panel',
      action: () => {
        setShowBottomPanels(true);
        setBottomPanelTab('code');
      },
    },
    {
      key: 'open-debugger',
      label: 'Open Debugger Panel',
      hint: 'Panels',
      keywords: 'debugger breakpoints watches panel',
      action: () => {
        setShowBottomPanels(true);
        setBottomPanelTab('debugger');
      },
    },
    {
      key: 'open-control',
      label: 'Open Control Panel',
      hint: 'Panels',
      keywords: 'control settings shortcuts',
      action: () => {
        setShowBottomPanels(true);
        setBottomPanelTab('control');
      },
    },
    {
      key: 'toggle-operations',
      label: 'Toggle Operations Panel',
      hint: 'Layout',
      keywords: 'operations gate panel hide show',
      action: () => togglePanel('showGatePanel'),
    },
    {
      key: 'toggle-ai',
      label: 'Toggle AI Assistant Panel',
      hint: 'Layout',
      keywords: 'assistant panel ai hide show',
      action: () => togglePanel('showAIPanel'),
    },
    {
      key: 'import-qasm',
      label: 'Import Circuit (.qasm)',
      hint: 'File',
      keywords: 'import qasm upload file',
      action: () => openModal('import', { format: 'qasm' }),
    },
    {
      key: 'export-circuit',
      label: 'Export Circuit',
      hint: 'File',
      keywords: 'export download qasm json',
      action: () => openModal('export', { format: 'qasm' }),
    },
    {
      key: 'open-templates',
      label: 'Open Templates',
      hint: 'Library',
      keywords: 'templates starter circuits bell ghz qft',
      action: () => openModal('templates'),
    },
    {
      key: 'open-sessions',
      label: 'Open Saved Work',
      hint: 'Sessions',
      keywords: 'sessions saved files',
      action: () => openModal('sessions'),
    },
  ]), [getSimulationOps, navigate, numQubits, openModal, runSimulation, setBottomPanelTab, setShowBottomPanels, togglePanel]);

  const filteredItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commandItems;
    return commandItems.filter((item) => (
      item.label.toLowerCase().includes(term)
      || item.hint.toLowerCase().includes(term)
      || item.keywords.includes(term)
    ));
  }, [commandItems, query]);

  const handlePick = (item) => {
    item.action();
    setQuery('');
    setIsOpen(false);
  };

  return (
    <nav className="platform-nav" aria-label="Platform navigation">
      <div className="platform-nav-left">
        <button type="button" className="platform-hamburger" aria-label="Navigation menu">
          <Icon name="menu" size={18} />
        </button>
        <div className="platform-logo">
          <span className="platform-logo-ibm">Quanta</span>
          <span className="platform-logo-strong">Platform</span>
        </div>
        <div className="platform-route-links" aria-label="Workspace sections">
          <NavLink to="/studio" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Studio
          </NavLink>
          <NavLink to="/composer" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Composer
          </NavLink>
          <NavLink to="/notebook" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Qaulium Lab
          </NavLink>
          <NavLink to="/cloud" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Qaulium Cloud
          </NavLink>
          <NavLink to="/hub" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Qaulium Hub
          </NavLink>
          <NavLink to="/algorithms" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Algorithms
          </NavLink>
          <NavLink to="/simulation" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Simulation
          </NavLink>
          <NavLink to="/profiler" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Profiler
          </NavLink>
          <NavLink to="/qec" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            QEC
          </NavLink>
          <NavLink to="/lab" className={({ isActive }) => `platform-route-link ${isActive ? 'active' : ''}`}>
            Physics Lab
          </NavLink>
        </div>
      </div>

      <div className="platform-nav-center">
        <form
          className="platform-search-form"
          role="search"
          onSubmit={(event) => event.preventDefault()}
          ref={searchWrapRef}
        >
          <label htmlFor="platform-search-input" className="visually-hidden">
            Search quantum documentation and tools
          </label>
          <span className="platform-search-icon" aria-hidden="true">
            <Icon name="search" size={15} />
          </span>
          <input
            ref={searchInputRef}
            id="platform-search-input"
            className="platform-search-input"
            type="search"
            placeholder="Search tools, docs, and circuits"
            autoComplete="off"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setIsOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setIsOpen(false);
              }
              if (event.key === 'Enter' && filteredItems.length > 0) {
                event.preventDefault();
                handlePick(filteredItems[0]);
              }
            }}
          />
          <span className="platform-search-kbd" aria-hidden="true">Ctrl+K</span>

          {isOpen && (
            <div className="platform-search-menu" role="listbox">
              {filteredItems.length === 0 && (
                <div className="platform-search-empty">No matching tools found.</div>
              )}
              {filteredItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="platform-search-item"
                  onClick={() => handlePick(item)}
                >
                  <span>{item.label}</span>
                  <span className="platform-search-item-hint">{item.hint}</span>
                </button>
              ))}
            </div>
          )}
        </form>
      </div>

      <div className="platform-nav-right">
        <button
          type="button"
          className="platform-region"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
        </button>
      </div>
    </nav>
  );
}
