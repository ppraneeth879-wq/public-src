/**
 * StudioWorkspace — right panel with tabbed workspace.
 * Tabs: Circuit · Output · Code · Analysis · Viz
 */
import { Icon } from '../icons';
import { useStudioStore } from '../../stores/studioStore';
import CircuitTab  from './tabs/CircuitTab';
import OutputTab   from './tabs/OutputTab';
import CodeTab     from './tabs/CodeTab';
import AnalysisTab from './tabs/AnalysisTab';
import VizTab      from './tabs/VizTab';

const TABS = [
  { id: 'circuit',  label: 'Circuit',  icon: 'grid'     },
  { id: 'output',   label: 'Output',   icon: 'insights'  },
  { id: 'code',     label: 'Code',     icon: 'note'      },
  { id: 'analysis', label: 'Analysis', icon: 'sliders'   },
  { id: 'viz',      label: 'Viz',      icon: 'globe'     },
];

export default function StudioWorkspace({ probabilities, counts, isRunning, onRun }) {
  const { activeRightPanel, setActiveRightPanel } = useStudioStore();

  return (
    <div className="studio-workspace" aria-label="Workspace panel">
      {/* Tab bar */}
      <div className="studio-workspace-tabs" role="tablist" aria-label="Workspace tabs">
        {TABS.map(t => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeRightPanel === t.id}
            aria-controls={`studio-tabpanel-${t.id}`}
            id={`studio-tab-${t.id}`}
            className={`studio-workspace-tab ${activeRightPanel === t.id ? 'active' : ''}`}
            onClick={() => setActiveRightPanel(t.id)}
          >
            <Icon name={t.icon} size={12} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="studio-workspace-content">
        <div id="studio-tabpanel-circuit" role="tabpanel" aria-labelledby="studio-tab-circuit"
          hidden={activeRightPanel !== 'circuit'} className="studio-tabpanel-wrap">
          <CircuitTab onRun={onRun} />
        </div>

        <div id="studio-tabpanel-output" role="tabpanel" aria-labelledby="studio-tab-output"
          hidden={activeRightPanel !== 'output'} className="studio-tabpanel-wrap">
          <OutputTab probabilities={probabilities} counts={counts} isRunning={isRunning} />
        </div>

        <div id="studio-tabpanel-code" role="tabpanel" aria-labelledby="studio-tab-code"
          hidden={activeRightPanel !== 'code'} className="studio-tabpanel-wrap">
          <CodeTab />
        </div>

        <div id="studio-tabpanel-analysis" role="tabpanel" aria-labelledby="studio-tab-analysis"
          hidden={activeRightPanel !== 'analysis'} className="studio-tabpanel-wrap">
          <AnalysisTab />
        </div>

        <div id="studio-tabpanel-viz" role="tabpanel" aria-labelledby="studio-tab-viz"
          hidden={activeRightPanel !== 'viz'} className="studio-tabpanel-wrap">
          <VizTab onRun={onRun} />
        </div>
      </div>
    </div>
  );
}
