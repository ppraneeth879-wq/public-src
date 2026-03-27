import { lazy, Suspense } from 'react';
import { useUIStore } from '../stores/uiStore';
import { Icon } from './icons';

const ProbabilityHistogram = lazy(() => import('./ProbabilityHistogram'));
const StateVectorTable = lazy(() => import('./StateVectorTable'));
const BlochSphere = lazy(() => import('./BlochSphere'));
const QSphere = lazy(() => import('./QSphere'));
const CodeEditor = lazy(() => import('./CodeEditor'));
const ControlPanel = lazy(() => import('./ControlPanel'));
const Debugger = lazy(() => import('./Debugger'));
const InsightsPanel = lazy(() => import('./InsightsPanel'));

function LoadingPane({ label }) {
  return <div className="prob-empty">Loading {label}...</div>;
}

function SpherePane() {
  const activeViz = useUIStore(s => s.activeViz);
  const setActiveViz = useUIStore(s => s.setActiveViz);

  const vizLabels = {
    qsphere: 'Q-sphere',
    bloch: 'Bloch sphere',
    statevector: 'State vector',
    probabilities: 'Probabilities',
  };

  return (
    <section className="terminal-pane">
      <header className="terminal-pane-toolbar">
        <div className="terminal-sphere-select-wrap">
          <select value={activeViz} onChange={e => setActiveViz(e.target.value)} className="terminal-sphere-select">
            <option value="qsphere">Q-sphere</option>
            <option value="bloch">Bloch sphere</option>
            <option value="statevector">State vector</option>
          </select>
          <span>{vizLabels[activeViz] ?? activeViz}</span>
          <Icon name="chevronDown" size={12} />
        </div>
      </header>
      <div className="terminal-pane-body">
        {activeViz === 'statevector' && (
          <Suspense fallback={<LoadingPane label="state vector" />}>
            <StateVectorTable />
          </Suspense>
        )}
        {activeViz === 'bloch' && (
          <Suspense fallback={<LoadingPane label="Bloch sphere" />}>
            <BlochSphere />
          </Suspense>
        )}
        {activeViz === 'qsphere' && (
          <Suspense fallback={<LoadingPane label="Q-sphere" />}>
            <QSphere />
          </Suspense>
        )}
      </div>
    </section>
  );
}

export default function BottomPanels() {
  const showBottomPanels = useUIStore(s => s.showBottomPanels);
  const toggleBottomPanels = useUIStore(s => s.toggleBottomPanels);
  const bottomPanelTab = useUIStore(s => s.bottomPanelTab);
  const setBottomPanelTab = useUIStore(s => s.setBottomPanelTab);
  const setActiveViz = useUIStore(s => s.setActiveViz);
  const activeViz = useUIStore(s => s.activeViz);

  const tabs = [
    { id: 'probabilities', label: 'Probability' },
    { id: 'sphere', label: 'Sphere' },
    { id: 'code', label: 'Code' },
    { id: 'insights', label: 'Insights' },
    { id: 'control', label: 'Control' },
    { id: 'debugger', label: 'Debugger' },
  ];

  const openTab = (id) => {
    setBottomPanelTab(id);
    if (!showBottomPanels) toggleBottomPanels();
    if (id === 'sphere' && activeViz === 'probabilities') setActiveViz('qsphere');
  };

  if (!showBottomPanels) {
    return (
      <section className="composer-bottom-panels terminal-collapsed">
        <header className="terminal-tabs-header">
          <div className="terminal-tabs" role="tablist" aria-label="Terminal tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                className={`terminal-tab ${bottomPanelTab === tab.id ? 'active' : ''}`}
                onClick={() => openTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button className="pane-icon-btn" type="button" onClick={toggleBottomPanels} title="Expand terminal" aria-label="Expand terminal"><Icon name="panelExpand" size={14} /></button>
        </header>
      </section>
    );
  }

  const renderActiveTab = () => {
    if (bottomPanelTab === 'probabilities') {
      return (
        <Suspense fallback={<LoadingPane label="probability chart" />}>
          <ProbabilityHistogram />
        </Suspense>
      );
    }
    if (bottomPanelTab === 'sphere') {
      return <SpherePane />;
    }
    if (bottomPanelTab === 'code') {
      return (
        <Suspense fallback={<LoadingPane label="code editor" />}>
          <CodeEditor />
        </Suspense>
      );
    }
    if (bottomPanelTab === 'insights') {
      return (
        <Suspense fallback={<LoadingPane label="insights" />}>
          <InsightsPanel />
        </Suspense>
      );
    }
    if (bottomPanelTab === 'control') {
      return (
        <Suspense fallback={<LoadingPane label="control panel" />}>
          <ControlPanel />
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<LoadingPane label="debugger" />}>
        <Debugger />
      </Suspense>
    );
  };

  return (
    <section className="composer-bottom-panels terminal-expanded">
      <header className="terminal-tabs-header">
        <div className="terminal-tabs" role="tablist" aria-label="Terminal tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className={`terminal-tab ${bottomPanelTab === tab.id ? 'active' : ''}`}
              onClick={() => openTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="pane-actions">
          <button className="pane-icon-btn" type="button" onClick={toggleBottomPanels} title="Minimize terminal" aria-label="Minimize terminal"><Icon name="panelCollapse" size={14} /></button>
          <button type="button" className="pane-icon-btn" title="Panel settings" aria-label="Panel settings"><Icon name="settings" size={14} /></button>
          <button type="button" className="pane-icon-btn" title="More options" aria-label="More panel options"><Icon name="more" size={14} /></button>
        </div>
      </header>
      <section className="terminal-pane">
        <div className="terminal-pane-body">
          {renderActiveTab()}
          {bottomPanelTab === 'sphere' && (
            <div className="terminal-pane-overlay-hint">3D visualization mode</div>
          )}
        </div>
      </section>
    </section>
  );
}
