/**
 * CircuitTab — embeds the full CircuitCanvas inside the workspace panel.
 * CircuitCanvas already has its own toolbar, so we just wrap it cleanly.
 */
import CircuitCanvas from '../../CircuitCanvas';

export default function CircuitTab({ onRun }) {
  return (
    <div className="studio-tab-panel studio-circuit-embed">
      <CircuitCanvas />
    </div>
  );
}
