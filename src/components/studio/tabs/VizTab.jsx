/**
 * VizTab — Bloch sphere + Q-sphere visualizations.
 * Switches between views; reads from simulation store directly.
 */
import { useState } from 'react';
import { Icon } from '../../icons';
import BlochSphere from '../../BlochSphere';
import QSphere from '../../QSphere';
import { useSimulationStore } from '../../../stores/simulationStore';

const VIEWS = [
  { id: 'bloch',   label: 'Bloch Sphere' },
  { id: 'qsphere', label: 'Q-Sphere'     },
];

export default function VizTab({ onRun }) {
  const [view, setView] = useState('bloch');
  const stateVector = useSimulationStore(s => s.stateVector);

  return (
    <div className="studio-tab-panel studio-viz-tab">
      <div className="studio-panel-toolbar">
        <div className="sv-view-toggle">
          {VIEWS.map(v => (
            <button
              key={v.id}
              type="button"
              className={`sv-view-btn ${view === v.id ? 'active' : ''}`}
              onClick={() => setView(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="studio-panel-spacer" />
        {!stateVector && (
          <button type="button" className="studio-panel-btn studio-panel-btn--run" onClick={onRun}>
            <Icon name="play" size={11} /> Run
          </button>
        )}
      </div>

      <div className="sv-canvas-wrap">
        {view === 'bloch'   && <BlochSphere />}
        {view === 'qsphere' && <QSphere />}
      </div>
    </div>
  );
}
