import { useEffect, useMemo, useRef, useState } from 'react';
import { useSimulationStore } from '../stores/simulationStore';
import { useCircuitStore } from '../stores/circuitStore';
import { Icon } from './icons';

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function toProbabilities(stateVector) {
  if (!stateVector) return [];
  return stateVector.map(([re, im]) => re * re + im * im);
}

function buildDebugContext(step, totalSteps, stateHistory, ops) {
  const entry = stateHistory?.[step] ?? null;
  const probabilities = toProbabilities(entry?.stateVector);
  const maxProbability = probabilities.length > 0 ? Math.max(...probabilities) : 0;
  const gate = step > 0 && step <= ops.length ? ops[step - 1] : null;
  return {
    step,
    totalSteps,
    opIndex: Math.max(step - 1, 0),
    gate,
    gateId: gate?.gateId ?? null,
    qubits: gate?.qubits ?? [],
    params: gate?.params ?? {},
    probabilities,
    maxProbability,
    branches: probabilities.length,
  };
}

function evaluateExpression(expression, context) {
  const trimmed = (expression || '').trim();
  if (!trimmed) return { ok: true, value: true };
  try {
    const evaluator = new Function(
      'ctx',
      'const { step, totalSteps, opIndex, gate, gateId, qubits, params, probabilities, maxProbability, branches } = ctx; return (' + trimmed + ');',
    );
    return { ok: true, value: evaluator(context) };
  } catch (error) {
    return { ok: false, value: String(error?.message || error) };
  }
}

export default function Debugger() {
  const stateHistory = useSimulationStore(s => s.stateHistory);
  const debugStep = useSimulationStore(s => s.debugStep);
  const isPlaying = useSimulationStore(s => s.isPlaying);
  const playSpeed = useSimulationStore(s => s.playSpeed);
  const setDebugStep = useSimulationStore(s => s.setDebugStep);
  const togglePlay = useSimulationStore(s => s.togglePlay);
  const setPlaySpeed = useSimulationStore(s => s.setPlaySpeed);
  const snapDebugStep = useSimulationStore(s => s.snapDebugStep);
  const toggleBreakpoint = useSimulationStore(s => s.toggleBreakpoint);
  const setBreakpointCondition = useSimulationStore(s => s.setBreakpointCondition);
  const clearBreakpoints = useSimulationStore(s => s.clearBreakpoints);
  const breakpoints = useSimulationStore(s => s.breakpoints);
  const watchVariables = useSimulationStore(s => s.watchVariables);
  const branches = useSimulationStore(s => s.branches);
  const createBranch = useSimulationStore(s => s.createBranch);
  const clearBranches = useSimulationStore(s => s.clearBranches);
  const addWatch = useSimulationStore(s => s.addWatch);
  const updateWatch = useSimulationStore(s => s.updateWatch);
  const removeWatch = useSimulationStore(s => s.removeWatch);
  const clearWatches = useSimulationStore(s => s.clearWatches);
  const getSimulationOps = useCircuitStore(s => s.getSimulationOps);
  const gateButtonRefs = useRef([]);

  const [focusedOpIndex, setFocusedOpIndex] = useState(0);
  const [watchExpression, setWatchExpression] = useState('');
  const [watchLabel, setWatchLabel] = useState('');
  const [branchLabel, setBranchLabel] = useState('');
  const [conditionDraftByStep, setConditionDraftByStep] = useState({});

  const totalSteps = stateHistory ? stateHistory.length : 0;
  const timelineStep = debugStep < 0 ? Math.max(totalSteps - 1, 0) : debugStep;
  const currentHistoryEntry = totalSteps > 0 && timelineStep >= 0 && timelineStep < totalSteps ? stateHistory[timelineStep] : null;
  const ops = getSimulationOps();
  const breakpointSteps = useMemo(() => new Set(breakpoints.map(entry => entry.step)), [breakpoints]);
  const maxTimeline = Math.max(totalSteps - 1, 0);

  const currentContext = useMemo(
    () => buildDebugContext(timelineStep, totalSteps, stateHistory, ops),
    [timelineStep, totalSteps, stateHistory, ops],
  );

  const watchResults = useMemo(
    () => watchVariables.map((watch) => ({
      ...watch,
      result: evaluateExpression(watch.expression, currentContext),
    })),
    [currentContext, watchVariables],
  );

  useEffect(() => {
    const nextDrafts = {};
    breakpoints.forEach((entry) => {
      nextDrafts[entry.step] = entry.condition || '';
    });
    setConditionDraftByStep(nextDrafts);
  }, [breakpoints]);

  useEffect(() => {
    setFocusedOpIndex(Math.max(0, timelineStep - 1));
  }, [timelineStep]);

  const shouldPauseAtStep = (step) => {
    const match = breakpoints.find((entry) => entry.step === step);
    if (!match) return false;
    if (!match.condition) return true;
    const context = buildDebugContext(step, totalSteps, stateHistory, ops);
    const evaluated = evaluateExpression(match.condition, context);
    return evaluated.ok && Boolean(evaluated.value);
  };

  const getNearestBreakpoint = (fromStep, direction) => {
    if (breakpoints.length === 0) return null;
    const sorted = [...breakpoints].sort((a, b) => a.step - b.step);
    if (direction > 0) return sorted.find(bp => bp.step > fromStep)?.step ?? sorted[sorted.length - 1].step;
    for (let index = sorted.length - 1; index >= 0; index -= 1) {
      if (sorted[index].step < fromStep) return sorted[index].step;
    }
    return sorted[0].step;
  };

  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return undefined;

    const timeout = window.setTimeout(() => {
      const currentStep = debugStep < 0 ? Math.max(totalSteps - 1, 0) : debugStep;
      const nextStep = currentStep + 1;
      const atEnd = nextStep >= totalSteps;
      const hitBreakpoint = shouldPauseAtStep(nextStep);

      if (atEnd) {
        useSimulationStore.setState({ isPlaying: false, debugStep: totalSteps - 1 });
        return;
      }

      useSimulationStore.setState({ debugStep: nextStep, isPlaying: !hitBreakpoint });
    }, Math.max(140, 900 / Math.max(playSpeed, 0.1)));

    return () => window.clearTimeout(timeout);
  }, [breakpoints, debugStep, isPlaying, ops, playSpeed, stateHistory, totalSteps]);

  // Compute probabilities at current debug step
  const stepProbs = currentHistoryEntry ? (() => {
    const sv = currentHistoryEntry.stateVector; // [[re,im], [re,im], ...]
    const probs = [];
    for (let i = 0; i < sv.length; i++) {
      const [re, im] = sv[i];
      probs.push(re * re + im * im);
    }
    return probs;
  })() : null;

  const commitBreakpointCondition = (step) => {
    setBreakpointCondition(step, conditionDraftByStep[step] ?? '');
  };

  const handleAddWatch = (event) => {
    event.preventDefault();
    if (!watchExpression.trim()) return;
    addWatch(watchExpression, watchLabel);
    setWatchExpression('');
    setWatchLabel('');
  };

  const handleCreateBranch = () => {
    const fallbackLabel = currentGate
      ? `${currentGate.gateId} @ step ${timelineStep}`
      : `Checkpoint ${timelineStep}`;
    createBranch(branchLabel.trim() || fallbackLabel);
    setBranchLabel('');
  };

  const handleGateListKeyDown = (event, index) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }

    event.preventDefault();
    const maxIndex = Math.max(totalSteps - 2, 0);
    let nextIndex = index;

    if (event.key === 'ArrowDown') nextIndex = Math.min(index + 1, maxIndex);
    if (event.key === 'ArrowUp') nextIndex = Math.max(index - 1, 0);
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = maxIndex;

    setFocusedOpIndex(nextIndex);
    gateButtonRefs.current[nextIndex]?.focus();
    setDebugStep(nextIndex + 1);
  };

  if (totalSteps === 0) {
    return (
      <div className="debugger-panel">
        <div className="prob-empty" style={{ height: '100%' }}>
          <div className="prob-empty-icon">
            <Icon name="breakpoint" size={20} />
          </div>
          <div>Run the circuit to enable debugging</div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Step through each gate to observe state evolution
          </div>
        </div>
      </div>
    );
  }

  const currentGate = timelineStep > 0 && timelineStep <= ops.length ? ops[timelineStep - 1] : null;

  const stepBackward = () => {
    setDebugStep(Math.max(timelineStep - 1, 0));
  };

  const stepForward = () => {
    setDebugStep(Math.min(timelineStep + 1, maxTimeline));
  };

  const stepToStart = () => setDebugStep(0);
  const stepToEnd = () => setDebugStep(maxTimeline);

  const jumpToBreakpoint = (direction) => {
    const next = getNearestBreakpoint(timelineStep, direction);
    if (next !== null) setDebugStep(next);
  };

  const snapTimelineStep = (rawStep) => {
    const rounded = Math.max(0, Math.min(maxTimeline, Math.round(rawStep)));
    if (breakpoints.length === 0) return rounded;
    const nearest = breakpoints.reduce((best, entry) => {
      if (best === null) return entry.step;
      const bestDistance = Math.abs(best - rounded);
      const entryDistance = Math.abs(entry.step - rounded);
      return entryDistance < bestDistance ? entry.step : best;
    }, null);
    return nearest !== null && Math.abs(nearest - rounded) <= 1 ? nearest : rounded;
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (isTypingTarget(event.target)) return;
      if (totalSteps === 0) return;

      if (event.key === ' ') {
        event.preventDefault();
        togglePlay();
        return;
      }

      if (event.key === '.') {
        event.preventDefault();
        stepForward();
        return;
      }

      if (event.key === ',') {
        event.preventDefault();
        stepBackward();
        return;
      }

      if (event.key === '[') {
        event.preventDefault();
        jumpToBreakpoint(-1);
        return;
      }

      if (event.key === ']') {
        event.preventDefault();
        jumpToBreakpoint(1);
        return;
      }

      if (event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleBreakpoint(timelineStep);
        return;
      }

      if (event.key === 'Home') {
        event.preventDefault();
        stepToStart();
        return;
      }

      if (event.key === 'End') {
        event.preventDefault();
        stepToEnd();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [timelineStep, toggleBreakpoint, togglePlay, totalSteps]);

  return (
    <div className="debugger-panel">
      <div className="debug-timeline">
        <div className="debug-controls">
          <button type="button" className="debug-btn" aria-label="Go to start" onClick={stepToStart} title="Go to start" disabled={timelineStep === 0}><Icon name="toStart" size={14} /></button>
          <button type="button" className="debug-btn" aria-label="Step backward" onClick={stepBackward} title="Step back" disabled={timelineStep === 0}><Icon name="stepBack" size={14} /></button>
          <button type="button" className={`debug-btn ${isPlaying ? 'active' : ''}`} aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'} onClick={togglePlay} title={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? <Icon name="pause" size={14} /> : <Icon name="play" size={14} />}
          </button>
          <button type="button" className="debug-btn" aria-label="Step forward" onClick={stepForward} title="Step forward" disabled={timelineStep >= totalSteps - 1}><Icon name="stepForward" size={14} /></button>
          <button type="button" className="debug-btn" aria-label="Go to end" onClick={stepToEnd} title="Go to end" disabled={timelineStep >= totalSteps - 1}><Icon name="toEnd" size={14} /></button>
          <button type="button" className="debug-btn" aria-label="Previous breakpoint" onClick={() => jumpToBreakpoint(-1)} title="Previous breakpoint" disabled={breakpoints.length === 0}>[</button>
          <button type="button" className="debug-btn" aria-label="Next breakpoint" onClick={() => jumpToBreakpoint(1)} title="Next breakpoint" disabled={breakpoints.length === 0}>]</button>
          <button
            type="button"
            className={`debug-btn ${breakpointSteps.has(timelineStep) ? 'active' : ''}`}
            onClick={() => toggleBreakpoint(timelineStep)}
            title="Toggle breakpoint at current step"
            aria-label={`Toggle breakpoint at step ${timelineStep}`}
          >
            <Icon name="breakpoint" size={13} />
          </button>
          <button
            type="button"
            className="debug-btn"
            onClick={handleCreateBranch}
            title="Capture branch at current step"
            aria-label={`Capture branch at step ${timelineStep}`}
          >
            <Icon name="branch" size={13} />
          </button>
          <span className="debug-step-label">
            Step {timelineStep} / {totalSteps - 1}
            {currentGate && ` — ${currentGate.gateId}`}
          </span>
        </div>

        <input
          type="range"
          className="debug-slider"
          min={0}
          max={totalSteps - 1}
          value={timelineStep}
          step={0.1}
          aria-label="Debugger timeline"
          onChange={e => setDebugStep(snapTimelineStep(parseFloat(e.target.value)))}
          onMouseUp={e => snapDebugStep(snapTimelineStep(parseFloat(e.currentTarget.value)))}
        />

        <div className="debug-breakpoint-strip" role="list" aria-label="Breakpoint timeline">
          {Array.from({ length: totalSteps }, (_, step) => (
            <button
              key={step}
              type="button"
              role="listitem"
              className={`debug-step-marker ${step === timelineStep ? 'current' : ''} ${breakpointSteps.has(step) ? 'breakpoint' : ''}`}
              title={breakpointSteps.has(step) ? `Remove breakpoint at step ${step}` : `Step ${step}`}
              onClick={() => setDebugStep(step)}
              onDoubleClick={() => toggleBreakpoint(step)}
              aria-label={breakpointSteps.has(step) ? `Breakpoint on step ${step}` : `Go to step ${step}`}
            />
          ))}
        </div>

        <div className="debug-speed">
          <span>Speed</span>
          <input
            type="range"
            min={0.1}
            max={5}
            step={0.1}
            value={playSpeed}
            aria-label="Playback speed"
            onChange={e => setPlaySpeed(parseFloat(e.target.value))}
          />
          <span>{playSpeed.toFixed(1)}×</span>
        </div>

        <div className="debug-branch-bar">
          <input
            className="debug-input"
            type="text"
            value={branchLabel}
            onChange={(event) => setBranchLabel(event.target.value)}
            placeholder="Branch label for this step"
            aria-label="Branch label"
          />
          <button type="button" className="btn btn-sm" onClick={handleCreateBranch}>
            Save branch
          </button>
          <button type="button" className="btn btn-sm" onClick={clearBranches} disabled={branches.length === 0}>
            Clear branches
          </button>
        </div>
      </div>

      <div className="debug-state-panel">
        <div className="debug-section">
          <div className="debug-section-title">State at Step {timelineStep}</div>
          {stepProbs && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {stepProbs.map((p, i) => {
                if (p < 1e-10) return null;
                const numQubits = Math.log2(stepProbs.length);
                const label = `|${i.toString(2).padStart(numQubits, '0')}⟩`;
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                    <span style={{ width: '50px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{label}</span>
                    <div style={{ flex: 1, height: '12px', background: 'var(--bg-tertiary)', borderRadius: '1px' }}>
                      <div style={{
                        width: `${p * 100}%`, height: '100%',
                        background: 'var(--accent)', borderRadius: '1px',
                        transition: 'width 0.2s',
                      }} />
                    </div>
                    <span style={{ width: '45px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', fontSize: '11px' }}>
                      {(p * 100).toFixed(1)}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {currentGate && (
          <div className="debug-section">
            <div className="debug-section-title">Current Gate</div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              <div><strong>Gate:</strong> {currentGate.gateId}</div>
              <div><strong>Qubits:</strong> {currentGate.qubits.map(q => `q${q}`).join(', ')}</div>
              {currentGate.params && (
                <div><strong>Params:</strong> {JSON.stringify(currentGate.params)}</div>
              )}
            </div>
          </div>
        )}

        <div className="debug-section">
          <div className="debug-section-title">Gate Timeline</div>
          <div className="debug-op-list">
            {Array.from({ length: totalSteps - 1 }, (_, index) => {
              const step = index + 1;
              const op = ops[index];
              return (
                <button
                  key={`${op?.gateId || 'op'}-${step}`}
                  ref={(element) => {
                    gateButtonRefs.current[index] = element;
                  }}
                  type="button"
                  className={`debug-op-item ${step === timelineStep ? 'active' : ''}`}
                  onClick={() => setDebugStep(step)}
                  tabIndex={index === focusedOpIndex ? 0 : -1}
                  onKeyDown={(event) => handleGateListKeyDown(event, index)}
                  aria-label={`Step ${step}: ${op ? op.gateId : 'Gate'}`}
                >
                  <span className="debug-op-step">{step}</span>
                  <span className="debug-op-name">{op ? op.gateId : 'Gate'}</span>
                  <span className="debug-op-qubits">{op ? op.qubits.map(q => `q${q}`).join(', ') : '-'}</span>
                  <button
                    type="button"
                    className={`debug-op-breakpoint ${breakpointSteps.has(step) ? 'on' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleBreakpoint(step);
                    }}
                    title={breakpointSteps.has(step) ? 'Remove breakpoint' : 'Add breakpoint'}
                    aria-label={breakpointSteps.has(step) ? `Remove breakpoint on step ${step}` : `Add breakpoint on step ${step}`}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleBreakpoint(step);
                      }
                    }}
                  >
                    <Icon name="breakpoint" size={11} />
                  </button>
                </button>
              );
            })}
          </div>
        </div>

        <div className="debug-section">
          <div className="debug-section-title">Conditional Breakpoints</div>
          <div className="debug-breakpoint-actions">
            <button type="button" className="btn btn-sm" onClick={() => toggleBreakpoint(timelineStep)}>
              Toggle Current
            </button>
            <button type="button" className="btn btn-sm" onClick={clearBreakpoints} disabled={breakpoints.length === 0}>
              Clear All
            </button>
          </div>
          {breakpoints.length === 0 && (
            <div className="debug-note">No breakpoints set. Press B on the timeline to add one.</div>
          )}
          {breakpoints.map((entry) => (
            <div key={entry.step} className="debug-breakpoint-row">
              <button type="button" className="btn btn-sm" onClick={() => setDebugStep(entry.step)}>
                Step {entry.step}
              </button>
              <input
                className="debug-input"
                type="text"
                value={conditionDraftByStep[entry.step] ?? ''}
                placeholder="Condition, e.g. maxProbability < 0.5"
                aria-label={`Condition for breakpoint at step ${entry.step}`}
                onChange={(event) => {
                  const value = event.target.value;
                  setConditionDraftByStep((current) => ({ ...current, [entry.step]: value }));
                }}
                onBlur={() => commitBreakpointCondition(entry.step)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitBreakpointCondition(entry.step);
                  }
                }}
              />
              <button type="button" className="btn btn-sm" onClick={() => toggleBreakpoint(entry.step)}>
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="debug-section">
          <div className="debug-section-title">Expression Watches</div>
          <form className="debug-watch-form" onSubmit={handleAddWatch}>
            <input
              className="debug-input"
              type="text"
              value={watchLabel}
              onChange={(event) => setWatchLabel(event.target.value)}
              placeholder="Label (optional)"
              aria-label="Watch label"
            />
            <input
              className="debug-input"
              type="text"
              value={watchExpression}
              onChange={(event) => setWatchExpression(event.target.value)}
              placeholder="Expression, e.g. gateId === 'H'"
              aria-label="Watch expression"
              required
            />
            <button type="submit" className="btn btn-sm">Add</button>
            <button type="button" className="btn btn-sm" onClick={clearWatches} disabled={watchVariables.length === 0}>Clear</button>
          </form>
          {watchResults.length === 0 && <div className="debug-note">No expressions tracked.</div>}
          {watchResults.map((watch) => (
            <div key={watch.id} className="debug-watch-row">
              <input
                className="debug-input debug-input-label"
                value={watch.label}
                aria-label="Watch label"
                onChange={(event) => updateWatch(watch.id, { label: event.target.value })}
              />
              <input
                className="debug-input"
                value={watch.expression}
                aria-label="Watch expression"
                onChange={(event) => updateWatch(watch.id, { expression: event.target.value })}
              />
              <div className={`debug-watch-value ${watch.result.ok ? '' : 'error'}`}>
                {watch.result.ok ? String(watch.result.value) : watch.result.value}
              </div>
              <button type="button" className="btn btn-sm" onClick={() => removeWatch(watch.id)}>Remove</button>
            </div>
          ))}
        </div>

        <div className="debug-section">
          <div className="debug-section-title">Branch Snapshots</div>
          {branches.length === 0 && <div className="debug-note">No branches captured yet.</div>}
          {branches.map((branch, index) => {
            const finalSnapshot = branch.stateHistory?.[branch.stateHistory.length - 1];
            const amplitudeCount = finalSnapshot?.stateVector?.length || 0;
            return (
              <div key={`${branch.label}-${index}`} className="debug-branch-row">
                <div>
                  <div className="debug-branch-title">{branch.label}</div>
                  <div className="debug-note">Captured after {branch.stateHistory.length - 1} steps · {amplitudeCount} amplitudes</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
