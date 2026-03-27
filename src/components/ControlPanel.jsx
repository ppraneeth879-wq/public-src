import { useMemo } from 'react';
import { useUIStore } from '../stores/uiStore';
import { useSimulationStore } from '../stores/simulationStore';
import { Icon } from './icons';

const NOISE_OPTIONS = [
  { value: 'ideal', label: 'Ideal' },
  { value: 'light', label: 'Light' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'heavy', label: 'Heavy' },
  { value: 'ibm_brisbane', label: 'IBM Brisbane' },
  { value: 'ionq_aria', label: 'IonQ Aria' },
  { value: 'rigetti_ankaa', label: 'Rigetti Ankaa' },
  { value: 'quantinuum_h1', label: 'Quantinuum H1-1' },
];

function SliderRow({ label, value, min, max, step, format, onChange }) {
  return (
    <div className="control-row">
      <div className="control-row-top">
        <label>{label}</label>
        <span>{format(value)}</span>
      </div>
      <input
        className="control-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export default function ControlPanel() {
  const showGatePanel = useUIStore(s => s.showGatePanel);
  const showBottomPanels = useUIStore(s => s.showBottomPanels);
  const gatePanelWidth = useUIStore(s => s.gatePanelWidth);
  const bottomPanelHeight = useUIStore(s => s.bottomPanelHeight);
  const bottomPanelTab = useUIStore(s => s.bottomPanelTab);
  const togglePanel = useUIStore(s => s.togglePanel);
  const resetLayoutSizing = useUIStore(s => s.resetLayoutSizing);
  const setGatePanelWidth = useUIStore(s => s.setGatePanelWidth);
  const setBottomPanelHeight = useUIStore(s => s.setBottomPanelHeight);

  const shots = useSimulationStore(s => s.shots);
  const backend = useSimulationStore(s => s.backend);
  const noiseEnabled = useSimulationStore(s => s.noiseEnabled);
  const noiseModel = useSimulationStore(s => s.noiseModel);
  const noiseStrength = useSimulationStore(s => s.noiseStrength);
  const playSpeed = useSimulationStore(s => s.playSpeed);
  const setShots = useSimulationStore(s => s.setShots);
  const setBackend = useSimulationStore(s => s.setBackend);
  const toggleNoise = useSimulationStore(s => s.toggleNoise);
  const setNoiseModel = useSimulationStore(s => s.setNoiseModel);
  const setNoiseStrength = useSimulationStore(s => s.setNoiseStrength);
  const setPlaySpeed = useSimulationStore(s => s.setPlaySpeed);
  const breakpoints = useSimulationStore(s => s.breakpoints);
  const clearBreakpoints = () => useSimulationStore.setState({ breakpoints: [] });

  const activePanelName = useMemo(() => {
    if (bottomPanelTab === 'probabilities') return 'Probability';
    if (bottomPanelTab === 'sphere') return 'Sphere';
    if (bottomPanelTab === 'code') return 'Code';
    if (bottomPanelTab === 'debugger') return 'Debugger';
    return 'Control';
  }, [bottomPanelTab]);

  return (
    <section className="control-panel">
      <header className="control-header">
        <div className="control-title-wrap">
          <Icon name="sliders" size={14} />
          <h3>Control panel</h3>
        </div>
        <button type="button" className="panel-icon-btn" title="Reset layout" onClick={resetLayoutSizing}>
          <Icon name="panelCollapse" size={15} />
        </button>
      </header>

      <div className="control-scroll">
        <section className="control-section">
          <h4>Layout</h4>
          <div className="control-toggle-grid">
            <button type="button" className={`control-chip ${showGatePanel ? 'on' : ''}`} onClick={() => togglePanel('showGatePanel')}>
              Operations panel
            </button>
            <button type="button" className={`control-chip ${showBottomPanels ? 'on' : ''}`} onClick={() => togglePanel('showBottomPanels')}>
              Terminal panel
            </button>
            <div className="control-chip muted">Active tab: {activePanelName}</div>
          </div>

          <SliderRow
            label="Operations width"
            value={gatePanelWidth}
            min={200}
            max={420}
            step={2}
            format={v => `${v}px`}
            onChange={setGatePanelWidth}
          />
          <SliderRow
            label="Terminal height"
            value={bottomPanelHeight}
            min={180}
            max={520}
            step={2}
            format={v => `${v}px`}
            onChange={setBottomPanelHeight}
          />
        </section>

        <section className="control-section">
          <h4>Simulation</h4>
          <div className="control-field-grid">
            <label>
              Shots
              <input
                type="number"
                min={16}
                max={16384}
                step={16}
                value={shots}
                onChange={(event) => setShots(Math.max(16, Math.min(16384, Number(event.target.value) || 1024)))}
              />
            </label>
            <label>
              Backend
              <select value={backend} onChange={(event) => setBackend(event.target.value)}>
                <option value="statevector">Statevector</option>
                <option value="qasm">QASM sampling</option>
              </select>
            </label>
          </div>
          <SliderRow
            label="Debugger speed"
            value={playSpeed}
            min={0.1}
            max={5}
            step={0.1}
            format={v => `${v.toFixed(1)}x`}
            onChange={setPlaySpeed}
          />
        </section>

        <section className="control-section">
          <h4>Noise model</h4>
          <div className="control-inline-row">
            <button type="button" className={`control-chip ${noiseEnabled ? 'on' : ''}`} onClick={toggleNoise}>
              {noiseEnabled ? 'Noise enabled' : 'Noise disabled'}
            </button>
            <span className="control-note">For realistic hardware estimates</span>
          </div>
          <label className="control-select-row">
            Preset
            <select value={noiseModel} onChange={(event) => setNoiseModel(event.target.value)}>
              {NOISE_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <SliderRow
            label="Strength"
            value={noiseStrength}
            min={0}
            max={3}
            step={0.05}
            format={v => `${v.toFixed(2)}x`}
            onChange={setNoiseStrength}
          />
        </section>

        <section className="control-section">
          <h4>Debugger</h4>
          <div className="control-inline-row">
            <div className="control-note">Breakpoints: {breakpoints.length}</div>
            <button type="button" className="control-link-btn" onClick={clearBreakpoints}>Clear all</button>
          </div>
          <ul className="control-shortcuts">
            <li>Space: Play/Pause</li>
            <li>, and . : Step backward/forward</li>
            <li>[ and ] : Jump to breakpoints</li>
            <li>B: Toggle current breakpoint</li>
            <li>Alt+1/2/3: Toggle operations/terminal/AI panels</li>
            <li>Alt+Arrow keys: Resize operations/terminal</li>
            <li>Alt+Shift+Arrow keys: Resize AI panel</li>
            <li>Alt+0: Reset layout sizes</li>
          </ul>
        </section>
      </div>
    </section>
  );
}
