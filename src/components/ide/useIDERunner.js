/**
 * useIDERunner — executes code in the IDE.
 *
 * Python  → Pyodide (runs in-browser via WebAssembly)
 * QASM    → existing simulateCircuit + sampleMeasurements engine
 * Others  → informative message
 */
import { useCallback, useRef, useState } from 'react';
import { qasmToCircuit } from '../../engine/qasm';
import { simulateCircuit, sampleMeasurements, getProbabilities } from '../../engine/simulator';

export function useIDERunner() {
  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState([]);
  const pyodideRef = useRef(null);
  const pyodideLoadingRef = useRef(false);

  const appendOutput = useCallback((lines) => {
    setOutput(prev => [...prev, ...lines]);
  }, []);

  const clearOutput = useCallback(() => setOutput([]), []);

  // Lazy-load Pyodide only when first Python run is requested
  const getPyodide = useCallback(async () => {
    if (pyodideRef.current) return pyodideRef.current;
    if (pyodideLoadingRef.current) {
      // Wait for it
      await new Promise(resolve => {
        const check = setInterval(() => {
          if (pyodideRef.current) { clearInterval(check); resolve(); }
        }, 100);
      });
      return pyodideRef.current;
    }

    pyodideLoadingRef.current = true;
    appendOutput([
      '⏳ Loading Python runtime (Pyodide)…',
      '   This only happens once — subsequent runs are instant.',
      '',
    ]);

    try {
      // Pyodide is loaded via CDN to avoid bundling the 10MB WASM
      const pyodide = await window.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.1/full/',
        stdout: (text) => appendOutput([text]),
        stderr: (text) => appendOutput([`\x1b[31m${text}\x1b[0m`]),
      });
      pyodideRef.current = pyodide;
      appendOutput(['✅ Python runtime ready.\n']);
      return pyodide;
    } catch (err) {
      appendOutput([`❌ Failed to load Python runtime: ${err.message}`, '']);
      pyodideLoadingRef.current = false;
      return null;
    }
  }, [appendOutput]);

  const runPython = useCallback(async (code) => {
    const pyodide = await getPyodide();
    if (!pyodide) return;

    try {
      // Redirect stdout/stderr
      pyodide.setStdout({ batched: (text) => appendOutput([text]) });
      pyodide.setStderr({ batched: (text) => appendOutput([`[stderr] ${text}`]) });

      const result = await pyodide.runPythonAsync(code);
      if (result !== undefined && result !== null) {
        appendOutput([String(result)]);
      }
      appendOutput(['', `✅ Process exited with code 0`]);
    } catch (err) {
      const msg = err.message || String(err);
      // Extract just the relevant Python traceback lines
      const lines = msg.split('\n').filter(Boolean);
      appendOutput([...lines, '', `❌ Process exited with code 1`]);
    }
  }, [getPyodide, appendOutput]);

  const runQASM = useCallback((code) => {
    try {
      const parsed = qasmToCircuit(code);
      if (!parsed || !parsed.gates) {
        appendOutput(['❌ Failed to parse QASM circuit.', '']);
        return;
      }

      const { numQubits, gates } = parsed;
      appendOutput([
        `⚛  Qaulium Statevector Simulator`,
        `   Qubits: ${numQubits}  |  Gates: ${gates.length}  |  Shots: 1024`,
        '',
      ]);

      const { stateVector } = simulateCircuit(gates, numQubits);
      const counts = sampleMeasurements(stateVector, numQubits, 1024);
      const probs = getProbabilities(stateVector);

      // Sort by count descending
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const total = sorted.reduce((s, [, c]) => s + c, 0);

      appendOutput(['  Measurement results (1024 shots):', '']);

      for (const [state, count] of sorted) {
        const pct = ((count / total) * 100).toFixed(1);
        const bar = '█'.repeat(Math.round(pct / 2.5));
        const pad = ' '.repeat(Math.max(0, 40 - bar.length));
        appendOutput([`  |${state}⟩  ${bar}${pad}  ${pct}%  (${count})`]);
      }

      // State vector summary (top 4)
      appendOutput(['', '  State vector (top amplitudes):', '']);
      const svSorted = probs
        .map((p, i) => ({ i, p }))
        .filter(x => x.p > 0.001)
        .sort((a, b) => b.p - a.p)
        .slice(0, 4);

      for (const { i, p } of svSorted) {
        const bits = i.toString(2).padStart(numQubits, '0');
        appendOutput([`  |${bits}⟩  amplitude² = ${p.toFixed(4)}`]);
      }

      appendOutput(['', `✅ Simulation complete`]);
    } catch (err) {
      appendOutput([`❌ QASM error: ${err.message}`, '']);
    }
  }, [appendOutput]);

  const runCircuit = useCallback((code) => {
    try {
      const data = JSON.parse(code);
      if (!data?.ops || !Array.isArray(data.ops)) {
        appendOutput(['❌ Invalid .circuit file format.', '']);
        return;
      }
      const { qubits: numQubits, ops } = data;

      // Convert ops to QASM string then reuse runQASM
      const lines = [
        'OPENQASM 2.0;', 'include "qelib1.inc";', '',
        `qreg q[${numQubits}];`, `creg c[${numQubits}];`, '',
      ];
      for (const op of ops) {
        if (op.gate === 'M')    lines.push(`measure q[${op.qubit}] -> c[${op.qubit}];`);
        else if (op.gate === 'CX')   lines.push(`cx q[${op.qubit}], q[${op.target}];`);
        else if (op.gate === 'CZ')   lines.push(`cz q[${op.qubit}], q[${op.target}];`);
        else if (op.gate === 'SWAP') lines.push(`swap q[${op.qubit}], q[${op.target}];`);
        else lines.push(`${op.gate.toLowerCase()} q[${op.qubit}];`);
      }

      appendOutput([
        `🔮  Circuit Builder Simulator`,
        `   Qubits: ${numQubits}  |  Gates: ${ops.length}  |  Shots: 1024`,
        '',
      ]);

      runQASM(lines.join('\n'));
    } catch (err) {
      appendOutput([`❌ Circuit parse error: ${err.message}`, '']);
    }
  }, [appendOutput, runQASM]);

  const run = useCallback(async (filename, code) => {
    if (running) return;
    setRunning(true);
    clearOutput();

    const ext = filename?.split('.').pop() ?? '';
    const ts = new Date().toLocaleTimeString();

    appendOutput([
      `▶  Running ${filename ?? 'untitled'}  [${ts}]`,
      '─'.repeat(52),
      '',
    ]);

    try {
      if (ext === 'py') {
        await runPython(code);
      } else if (ext === 'qasm') {
        runQASM(code);
      } else if (ext === 'circuit') {
        runCircuit(code);
      } else if (ext === 'ipynb') {
        appendOutput([
          '📓 Notebook execution is not yet supported in the browser.',
          '   Export cells as a .py file and run that instead.',
          '',
        ]);
      } else {
        appendOutput([
          `ℹ  No runner available for .${ext} files.`,
          '   Supported: .py (Python), .qasm (Quantum circuit), .circuit (Circuit builder)',
          '',
        ]);
      }
    } finally {
      setRunning(false);
    }
  }, [running, clearOutput, appendOutput, runPython, runQASM, runCircuit]);

  return { run, running, output, clearOutput };
}
