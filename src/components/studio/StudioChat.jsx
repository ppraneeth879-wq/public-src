/**
 * StudioChat — message feed, welcome splash, thinking indicator.
 */
import { useEffect, useRef } from 'react';
import { Icon } from '../icons';
import { useStudioStore } from '../../stores/studioStore';
import { Link } from 'react-router-dom';

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const WELCOME_CARDS = [
  { icon: '⚛',  title: 'Bell State',       desc: 'Entangle 2 qubits',          prompt: 'Build a Bell state circuit' },
  { icon: '🔍',  title: "Grover's Search",  desc: 'Amplitude amplification',     prompt: "Build Grover's search for 2 qubits" },
  { icon: '🌊',  title: 'Quantum Fourier',  desc: 'QFT on 3 qubits',            prompt: 'Build a 3-qubit QFT circuit' },
  { icon: '▶',   title: 'Run Simulation',   desc: 'Execute current circuit',     prompt: 'Run the simulation' },
  { icon: '📖',  title: 'Explain Circuit',  desc: 'Step-by-step breakdown',      prompt: 'Explain the current circuit' },
  { icon: '💾',  title: 'Export Code',      desc: 'Qiskit / QASM / Cirq',       prompt: 'Export the circuit as Qiskit code' },
];

function WelcomeSplash({ onPrompt }) {
  return (
    <div className="studio-welcome-splash">
      <div className="studio-welcome-logo">
        <div className="studio-welcome-logo-icon">
          <Icon name="assistant" size={22} />
        </div>
        <span className="studio-welcome-logo-text">Quanta Studio</span>
      </div>
      <p className="studio-welcome-sub">
        Your AI quantum workspace. Describe what you want to build — I'll generate circuits, run simulations, and explain every step.
      </p>
      <div className="studio-welcome-cards">
        {WELCOME_CARDS.map(c => (
          <button key={c.title} type="button" className="studio-welcome-card" onClick={() => onPrompt(c.prompt)}>
            <span className="studio-welcome-card-icon" aria-hidden="true">{c.icon}</span>
            <span className="studio-welcome-card-title">{c.title}</span>
            <span className="studio-welcome-card-desc">{c.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`studio-msg ${msg.role}`}>
      <div className="studio-msg-avatar" aria-hidden="true">
        {isUser ? 'U' : 'AI'}
      </div>
      <div className="studio-msg-body">
        <div className="studio-msg-bubble">
          {msg.text}
          {msg.actions && msg.actions.length > 0 && (
            <div className="studio-msg-actions">
              {msg.actions.map((act, idx) => (
                <Link key={idx} to={act.path} className="studio-msg-action-btn">
                  {act.icon && <Icon name={act.icon} size={13} />}
                  <span>{act.label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="studio-msg-time">{formatTime(msg.ts)}</div>
      </div>
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="studio-thinking" aria-label="AI is thinking" aria-live="polite">
      <div className="studio-msg-avatar studio-msg-avatar--ai" aria-hidden="true">AI</div>
      <div className="studio-thinking-dots" aria-hidden="true">
        <div className="studio-thinking-dot" />
        <div className="studio-thinking-dot" />
        <div className="studio-thinking-dot" />
      </div>
    </div>
  );
}

export default function StudioChat({ onPrompt }) {
  const chatEndRef = useRef(null);
  const { messages, agentStatus } = useStudioStore();

  const isThinking = agentStatus === 'thinking' || agentStatus === 'building';
  const hasMessages = messages.length > 1;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  return (
    <div className="studio-chat" role="log" aria-live="polite" aria-label="AI conversation">
      {!hasMessages ? (
        <WelcomeSplash onPrompt={onPrompt} />
      ) : (
        messages.map(msg => <MessageBubble key={msg.id} msg={msg} />)
      )}
      {isThinking && <ThinkingIndicator />}
      <div ref={chatEndRef} aria-hidden="true" />
    </div>
  );
}
