/**
 * StudioInput — quick-prompt chips + textarea + send button.
 */
import { useRef } from 'react';
import { Icon } from '../icons';
import { useStudioStore } from '../../stores/studioStore';

const QUICK_PROMPTS = [
  { label: '⚛ Bell State',  prompt: 'Build a Bell state circuit' },
  { label: '🔍 Grover',     prompt: "Build Grover's search for 2 qubits" },
  { label: '▶ Run',         prompt: 'Run the simulation' },
  { label: '📖 Explain',    prompt: 'Explain the current circuit' },
  { label: '🌊 QFT',        prompt: 'Build a 3-qubit QFT' },
  { label: '💾 Export',     prompt: 'Export as QASM' },
];

export default function StudioInput({ onSubmit }) {
  const inputRef = useRef(null);
  const { draft, setDraft, agentStatus } = useStudioStore();
  const isThinking = agentStatus === 'thinking' || agentStatus === 'building';

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit(draft);
    }
  };

  return (
    <div className="studio-input-shell">
      {/* Quick prompts */}
      <div className="studio-quick-prompts" role="group" aria-label="Quick prompts">
        {QUICK_PROMPTS.map(q => (
          <button
            key={q.label}
            type="button"
            className="studio-quick-btn"
            onClick={() => onSubmit(q.prompt)}
            disabled={isThinking}
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Input row */}
      <div className="studio-input-area">
        <div className="studio-input-wrap">
          <textarea
            ref={inputRef}
            className="studio-input"
            rows={1}
            placeholder="Ask me to build a circuit, run a simulation, explain a gate, or export code…"
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Studio prompt input"
            disabled={isThinking}
          />
          <button
            type="button"
            className="studio-send-btn"
            onClick={() => onSubmit(draft)}
            disabled={!draft.trim() || isThinking}
            aria-label="Send prompt"
          >
            <Icon name="send" size={14} />
          </button>
        </div>
        <div className="studio-input-hint">Shift+Enter for new line · Enter to send</div>
      </div>
    </div>
  );
}
