import { useEffect, useRef, useState } from 'react';

const BANNER = [
  '  ██████╗  █████╗ ██╗   ██╗██╗     ██╗██╗   ██╗███╗   ███╗',
  '  ██╔═══██╗██╔══██╗██║   ██║██║     ██║██║   ██║████╗ ████║',
  '  ██║   ██║███████║██║   ██║██║     ██║██║   ██║██╔████╔██║',
  '  ██║▄▄ ██║██╔══██║██║   ██║██║     ██║██║   ██║██║╚██╔╝██║',
  '  ╚██████╔╝██║  ██║╚██████╔╝███████╗██║╚██████╔╝██║ ╚═╝ ██║',
  '   ╚══▀▀═╝ ╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝ ╚═════╝ ╚═╝     ╚═╝',
  '',
  '  Qaulium Lab Terminal  v1.0.0',
  '  Quantum Development Environment',
  '  Type "help" for available commands.',
  '',
];

const COMMANDS = {
  help: () => [
    'Available commands:',
    '  qasm <file>     — Validate a QASM file',
    '  simulate        — Run the active circuit',
    '  qiskit          — Launch Qiskit REPL',
    '  clear           — Clear terminal',
    '  version         — Show Qaulium Lab version',
    '  ls              — List workspace files',
    '',
  ],
  version: () => ['Qaulium Lab v1.0.0  |  Monaco Engine  |  Qiskit 1.0.0', ''],
  ls: () => [
    'circuits/',
    '  bell_state.qasm',
    '  grover_search.qasm',
    '  vqe_ansatz.py',
    'notebooks/',
    '  quantum_intro.ipynb',
    '  noise_analysis.ipynb',
    'experiments/',
    '  shor_15.py',
    '  qft_demo.qasm',
    'README.md',
    'requirements.txt',
    '',
  ],
  simulate: () => [
    'Running simulation…',
    '  Backend: statevector_simulator',
    '  Shots: 1024',
    '',
    '  Results:',
    '  |00⟩  ████████████████████  50.1%',
    '  |11⟩  ████████████████████  49.9%',
    '',
    '  Fidelity: 0.9987  |  Depth: 2  |  Gates: 2',
    '',
  ],
  qiskit: () => [
    'Launching Qiskit REPL…',
    'Python 3.11.0 | Qiskit 1.0.0',
    'Type exit() to quit.',
    '>>> ',
  ],
  clear: () => null,
};

export default function IDETerminal() {
  const [lines, setLines] = useState(BANNER);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const submit = () => {
    const cmd = input.trim();
    if (!cmd) return;

    const prompt = `qaulium@lab:~$ ${cmd}`;
    const handler = COMMANDS[cmd.split(' ')[0]];
    let output;

    if (handler) {
      output = handler(cmd);
    } else {
      output = [`bash: ${cmd}: command not found`, ''];
    }

    if (output === null) {
      setLines(BANNER);
    } else {
      setLines(prev => [...prev, prompt, ...output]);
    }

    setHistory(h => [cmd, ...h]);
    setHistIdx(-1);
    setInput('');
  };

  const handleKey = e => {
    if (e.key === 'Enter') { submit(); return; }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.min(histIdx + 1, history.length - 1);
      setHistIdx(next);
      setInput(history[next] ?? '');
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.max(histIdx - 1, -1);
      setHistIdx(next);
      setInput(next === -1 ? '' : history[next]);
    }
  };

  return (
    <div className="ide-terminal" onClick={() => inputRef.current?.focus()}>
      <div className="ide-terminal-output">
        {lines.map((line, i) => (
          <div key={i} className="ide-terminal-line">{line}</div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="ide-terminal-input-row">
        <span className="ide-terminal-prompt">qaulium@lab:~$</span>
        <input
          ref={inputRef}
          className="ide-terminal-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          spellCheck={false}
          autoComplete="off"
        />
      </div>
    </div>
  );
}
