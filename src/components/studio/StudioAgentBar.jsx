/**
 * StudioAgentBar — thin status strip showing agent state + circuit stats + stop control.
 */
import { useStudioStore } from '../../stores/studioStore';
import { useCircuitStore } from '../../stores/circuitStore';
import { useSimulationStore } from '../../stores/simulationStore';

const STATUS_LABELS = {
  idle:     'Agent ready',
  thinking: 'Thinking…',
  building: 'Building…',
  running:  'Running simulation…',
  error:    'Error',
};

export default function StudioAgentBar() {
  const { agentStatus, agentAction } = useStudioStore();
  const numQubits = useCircuitStore(s => s.numQubits);
  const gates     = useCircuitStore(s => s.gates);
  const isRunning      = useSimulationStore(s => s.isRunning);
  const stopSimulation = useSimulationStore(s => s.stopSimulation);

  return (
    <div className="studio-agent-bar" role="status" aria-live="polite">
      <span className={`studio-agent-dot studio-agent-dot--${agentStatus}`} aria-hidden="true" />
      <span className="studio-agent-status">{STATUS_LABELS[agentStatus] ?? agentStatus}</span>
      {agentAction && (
        <span className="studio-agent-action" aria-label={`Current action: ${agentAction}`}>
          — {agentAction}
        </span>
      )}
      <div className="studio-agent-spacer" />
      {isRunning && (
        <button
          type="button"
          className="studio-agent-stop"
          onClick={stopSimulation}
          aria-label="Stop simulation"
        >
          ■ Stop
        </button>
      )}
      <span className="studio-agent-stats">
        {numQubits} qubit{numQubits !== 1 ? 's' : ''} · {gates.length} gate{gates.length !== 1 ? 's' : ''}
      </span>
    </div>
  );
}
