/**
 * SimulationSpacePage — Quantum Twin Lab
 * Resizable panels: left 3D viewport | right inspector stack
 * Console panel at bottom with draggable height
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Html, Line } from '@react-three/drei';
import PlatformNav from '../components/PlatformNav';
import { Icon } from '../components/icons';
import './SimulationSpacePage.css';

// ── Data ──────────────────────────────────────────────────────────
const INITIAL_TWINS = [
  {
    id: 'twin-bell-baseline',
    name: 'Bell Baseline',
    category: 'Entanglement',
    description: 'Reference Bell-state simulation twin used as the baseline branch.',
    simulator: 'statevector',
    noiseProfile: 'ideal',
    metric: 'successProbability',
    shots: 2048,
    sweepStart: 0,
    sweepEnd: 3.1416,
    sweepSteps: 12,
    visualization: 'compare',
    branchOf: null,
    tags: ['bell', 'baseline', 'reference'],
  },
  {
    id: 'twin-bell-noisy',
    name: 'Bell Noisy Variant',
    category: 'Noise',
    description: 'A noisy branch of the Bell baseline for direct comparison.',
    simulator: 'density-matrix',
    noiseProfile: 'device',
    metric: 'fidelityProxy',
    shots: 4096,
    sweepStart: 0,
    sweepEnd: 3.1416,
    sweepSteps: 12,
    visualization: 'compare',
    branchOf: 'twin-bell-baseline',
    tags: ['bell', 'noise', 'variant'],
  },
  {
    id: 'twin-vqe-reference',
    name: 'VQE Reference Twin',
    category: 'Variational',
    description: 'Base twin for variational angle exploration.',
    simulator: 'statevector',
    noiseProfile: 'light',
    metric: 'energyProxy',
    shots: 1024,
    sweepStart: -3.1416,
    sweepEnd: 3.1416,
    sweepSteps: 20,
    visualization: 'trend',
    branchOf: null,
    tags: ['vqe', 'reference', 'angles'],
  },
];

// ── Helpers ───────────────────────────────────────────────────────
function round(v, d = 4) { return Number(v.toFixed(d)); }

function generateMetric(metric, x, _norm, noiseProfile) {
  const np = noiseProfile === 'ideal' ? 0 : noiseProfile === 'light' ? 0.08 : noiseProfile === 'device' ? 0.16 : 0.26;
  switch (metric) {
    case 'successProbability': return round(Math.max(0, Math.sin(x / 2) ** 2 - np * 0.35));
    case 'fidelityProxy':      return round(Math.max(0, 0.9 - np - 0.18 * Math.abs(Math.sin(x / 2))));
    case 'energyProxy':        return round(Math.max(0, 0.2 + 0.55 * Math.cos(x * 0.8) - np * 0.25));
    default:                   return round(Math.max(0, 0.5 + 0.22 * Math.sin(x) - np * 0.2));
  }
}

function runTwinData(twin) {
  const steps = Math.max(2, Math.min(80, Number(twin.sweepSteps || 12)));
  const start = Number(twin.sweepStart || 0);
  const end   = Number(twin.sweepEnd || 1);
  const delta = (end - start) / Math.max(1, steps - 1);
  const points = Array.from({ length: steps }, (_, i) => {
    const x = start + delta * i;
    const norm = i / Math.max(1, steps - 1);
    const score    = generateMetric(twin.metric, x, norm, twin.noiseProfile);
    const baseline = generateMetric(twin.metric, x, norm, 'ideal');
    return { x: round(x), score, baseline, delta: round(score - baseline) };
  });
  const best = points.reduce((b, p) => (!b || p.score > b.score ? p : b), null);
  const distribution = ['000','001','010','011','100','101'].map((state, i) => ({
    state,
    probability: round(Math.max(0.02, 0.28 - i * 0.03 + (best?.score || 0) * 0.18)),
  }));
  return {
    points, bestPoint: best, distribution,
    summary: {
      avg: round(points.reduce((s, p) => s + p.score, 0) / points.length),
      min: Math.min(...points.map(p => p.score)),
      max: Math.max(...points.map(p => p.score)),
      noiseImpact: { ideal: 'None', light: 'Low', device: 'Medium' }[twin.noiseProfile] ?? 'High',
    },
  };
}

// ── Drag-resize hook ──────────────────────────────────────────────
function useDragResize({ axis, initial, min, max, onResize }) {
  const dragging = useRef(false);
  const startPos = useRef(0);
  const startSize = useRef(initial);

  const onMouseDown = useCallback((e) => {
    e.preventDefault();
    dragging.current = true;
    startPos.current = axis === 'x' ? e.clientX : e.clientY;
    startSize.current = initial;

    const onMove = (ev) => {
      if (!dragging.current) return;
      const pos = axis === 'x' ? ev.clientX : ev.clientY;
      const diff = pos - startPos.current;
      const next = Math.max(min, Math.min(max, startSize.current + diff));
      onResize(next);
    };
    const onUp = () => {
      dragging.current = false;
      document.body.classList.remove('is-resizing');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    document.body.classList.add('is-resizing');
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [axis, initial, min, max, onResize]);

  return onMouseDown;
}

// ── 3D State Space ────────────────────────────────────────────────
function StateSpace3D({ baseRun, compareRun }) {
  const baseNodes = useMemo(() => {
    return (baseRun?.distribution || []).map((entry, i) => {
      const angle = (i / Math.max(1, (baseRun?.distribution?.length || 1))) * Math.PI * 2;
      const r = 2.2 + i * 0.12;
      return {
        state: entry.state, probability: entry.probability,
        x: Math.cos(angle) * r, z: Math.sin(angle) * r, y: (i % 3) * 0.8 - 0.8,
        color: ['#2563eb','#0d8177','#7c3aed','#d97706','#db2777','#64748b'][i % 6],
      };
    });
  }, [baseRun]);

  const compareNodes = useMemo(() => {
    return (compareRun?.distribution || []).map((entry, i) => {
      const angle = (i / Math.max(1, (compareRun?.distribution?.length || 1))) * Math.PI * 2;
      const r = 2.2 + i * 0.12;
      return {
        state: entry.state, probability: entry.probability,
        x: Math.cos(angle) * r, z: Math.sin(angle) * r, y: (i % 3) * 0.8 - 1.8,
        color: '#94a3b8',
      };
    });
  }, [compareRun]);

  return (
    <Canvas camera={{ position: [7, 5, 10], fov: 48 }}>
      <color attach="background" args={['#eef4fb']} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[10, 12, 8]} intensity={1.1} />
      <directionalLight position={[-8, 4, -4]} intensity={0.25} />
      <Grid infiniteGrid cellSize={1} cellThickness={0.5} cellColor="#d1dae6"
        sectionSize={5} sectionThickness={1} sectionColor="#b3c0cf"
        fadeDistance={40} fadeStrength={1} />
      <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 12]} />
        <meshStandardMaterial color="#f8fbff" transparent opacity={0.76} />
      </mesh>
      <Html position={[-5.8, 5.8, 0]}>
        <div className="twin-viewport-chip">TWIN COMPARE</div>
      </Html>
      {baseNodes.map(node => {
        const size = Math.max(0.14, node.probability * 2.6);
        return (
          <group key={`base-${node.state}`} position={[node.x, node.y, node.z]}>
            <mesh><sphereGeometry args={[size, 24, 24]} /><meshStandardMaterial color={node.color} metalness={0.16} roughness={0.38} /></mesh>
            <Html center><div className="twin-node-label">{node.state}</div></Html>
          </group>
        );
      })}
      {compareNodes.map(node => {
        const size = Math.max(0.14, node.probability * 2.2);
        return (
          <group key={`compare-${node.state}`} position={[node.x, node.y, node.z]}>
            <mesh><sphereGeometry args={[size, 22, 22]} /><meshStandardMaterial color={node.color} metalness={0.12} roughness={0.44} /></mesh>
          </group>
        );
      })}
      {baseNodes.length > 0 && compareNodes.length === baseNodes.length && baseNodes.map((node, i) => {
        const delta = Math.abs((node.probability || 0) - (compareNodes[i]?.probability || 0));
        return (
          <Line key={`link-${node.state}`}
            points={[[node.x, node.y, node.z], [compareNodes[i].x, compareNodes[i].y, compareNodes[i].z]]}
            color={delta > 0.08 ? '#dc2626' : '#94a3b8'} lineWidth={delta > 0.08 ? 2 : 1} />
        );
      })}
      <OrbitControls enableDamping dampingFactor={0.08} />
    </Canvas>
  );
}

// ── Sub-components ────────────────────────────────────────────────
function MetricCard({ label, value, hint }) {
  return (
    <div className="sim-metric-card">
      <span className="sim-metric-label">{label}</span>
      <strong className="sim-metric-val">{value}</strong>
      {hint && <small className="sim-metric-hint">{hint}</small>}
    </div>
  );
}

function TwinCard({ twin, selected, compareSelected, onSelect, onCompare, onClone, onRun, onDelete }) {
  return (
    <article className={`twin-card ${selected ? 'selected' : ''}`}>
      <div className="twin-card-top">
        <div className="twin-card-meta">
          <div className="twin-card-kicker">{twin.category}{twin.isCustom ? ' · Custom' : ''}</div>
          <h3 className="twin-card-name">{twin.name}</h3>
        </div>
        {twin.branchOf
          ? <span className="twin-branch-pill">Branch</span>
          : <span className="twin-root-pill">Root</span>}
      </div>
      <p className="twin-card-desc">{twin.description}</p>
      <div className="twin-chip-row">
        {(twin.tags || []).map(tag => <span key={tag} className="twin-chip">{tag}</span>)}
      </div>
      <div className="twin-card-actions">
        <button type="button" className="twin-btn secondary" onClick={() => onSelect(twin.id)}>Focus</button>
        <button type="button" className={`twin-btn ghost ${compareSelected ? 'active' : ''}`} onClick={() => onCompare(twin.id)}>
          {compareSelected ? 'Comparing' : 'Compare'}
        </button>
        <button type="button" className="twin-btn ghost" onClick={() => onClone(twin.id)}>Clone</button>
        <button type="button" className="twin-btn primary" onClick={() => onRun(twin.id)}>
          <Icon name="play" size={11} /> Run
        </button>
        <button type="button" className="twin-btn danger" onClick={() => onDelete(twin.id)}>Delete</button>
      </div>
    </article>
  );
}

function PanelHead({ title, children }) {
  return (
    <div className="sim-panel-head">
      <span className="sim-panel-title">{title}</span>
      {children}
    </div>
  );
}

function FormField({ label, span2, children }) {
  return (
    <label className={`sim-field${span2 ? ' span-2' : ''}`}>
      <span className="sim-field-label">{label}</span>
      {children}
    </label>
  );
}

// ── Main page ─────────────────────────────────────────────────────
export default function SimulationSpacePage() {
  const [twins, setTwins] = useState(INITIAL_TWINS);
  const [selectedTwinId, setSelectedTwinId] = useState(INITIAL_TWINS[0].id);
  const [compareTwinId, setCompareTwinId] = useState(INITIAL_TWINS[1].id);
  const [searchQuery, setSearchQuery] = useState('');
  const [consoleTab, setConsoleTab] = useState('log');
  const [rightWidth, setRightWidth] = useState(420);
  const [consoleHeight, setConsoleHeight] = useState(160);
  const [consoleOpen, setConsoleOpen] = useState(true);

  const [latestRunMap, setLatestRunMap] = useState(() => {
    const m = {};
    INITIAL_TWINS.forEach(t => { m[t.id] = { id: `run-${t.id}`, twinId: t.id, twinName: t.name, createdAt: Date.now(), ...runTwinData(t) }; });
    return m;
  });

  const [twinDraft, setTwinDraft] = useState({
    name: '', category: 'Custom', description: '', simulator: 'statevector',
    noiseProfile: 'ideal', metric: 'successProbability', shots: 1024,
    sweepStart: 0, sweepEnd: 3.1416, sweepSteps: 12, visualization: 'compare', branchOf: null, tags: '',
  });

  const selectedTwin = twins.find(t => t.id === selectedTwinId) || null;
  const compareTwin  = twins.find(t => t.id === compareTwinId) || null;
  const selectedRun  = selectedTwin ? latestRunMap[selectedTwin.id] : null;
  const compareRun   = compareTwin  ? latestRunMap[compareTwin.id]  : null;

  const filteredTwins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return twins.filter(t => !q || [t.name, t.description, t.category, ...(t.tags||[])].join(' ').toLowerCase().includes(q));
  }, [twins, searchQuery]);

  const runTwin = (id) => {
    const twin = twins.find(t => t.id === id);
    if (!twin) return;
    setLatestRunMap(prev => ({ ...prev, [id]: { id: `run-${Date.now()}`, twinId: id, twinName: twin.name, createdAt: Date.now(), ...runTwinData(twin) } }));
  };

  const cloneTwin = (id) => {
    const twin = twins.find(t => t.id === id);
    if (!twin) return;
    const clone = { ...twin, id: `custom-twin-${Date.now()}`, name: `${twin.name} Variant`, description: `${twin.description} (cloned)`, branchOf: twin.id, isCustom: true };
    setTwins(prev => [clone, ...prev]);
    setSelectedTwinId(clone.id);
  };

  const deleteTwin = (id) => {
    setTwins(prev => prev.filter(t => t.id !== id));
    setLatestRunMap(prev => { const n = { ...prev }; delete n[id]; return n; });
    if (selectedTwinId === id) setSelectedTwinId(twins.find(t => t.id !== id)?.id || null);
    if (compareTwinId === id) setCompareTwinId(null);
  };

  const updateTwinField = (id, patch) => setTwins(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t));

  const saveDraftTwin = () => {
    const name = String(twinDraft.name || '').trim();
    if (!name) return;
    const twin = {
      id: `custom-twin-${Date.now()}`, name, category: twinDraft.category || 'Custom',
      description: twinDraft.description || 'Custom quantum twin.', simulator: twinDraft.simulator,
      noiseProfile: twinDraft.noiseProfile, metric: twinDraft.metric, shots: Number(twinDraft.shots),
      sweepStart: Number(twinDraft.sweepStart), sweepEnd: Number(twinDraft.sweepEnd),
      sweepSteps: Number(twinDraft.sweepSteps), visualization: twinDraft.visualization,
      branchOf: twinDraft.branchOf || null,
      tags: String(twinDraft.tags || '').split(',').map(s => s.trim()).filter(Boolean),
      isCustom: true,
    };
    setTwins(prev => [twin, ...prev]);
    setSelectedTwinId(twin.id);
    setTwinDraft({ name:'', category:'Custom', description:'', simulator:'statevector', noiseProfile:'ideal', metric:'successProbability', shots:1024, sweepStart:0, sweepEnd:3.1416, sweepSteps:12, visualization:'compare', branchOf:null, tags:'' });
  };



  return (
    <div className="sim-shell">
      <PlatformNav />

      {/* ── Header ── */}
      <header className="sim-header">
        <div className="sim-header-left">
          <div className="sim-eyebrow">Quantum Twin Lab</div>
          <h1 className="sim-title">{selectedTwin?.name || 'Quantum Twin'}</h1>
          <p className="sim-subtitle">Create, branch, mutate, and compare quantum simulation twins across noise, backend, and metric variations.</p>
        </div>
        <div className="sim-header-actions">
          <button type="button" className="twin-btn secondary" onClick={() => setTwinDraft({ name:'', category:'Custom', description:'', simulator:'statevector', noiseProfile:'ideal', metric:'successProbability', shots:1024, sweepStart:0, sweepEnd:3.1416, sweepSteps:12, visualization:'compare', branchOf:null, tags:'' })}>
            Reset Draft
          </button>
          <button type="button" className="twin-btn secondary" onClick={saveDraftTwin}>Save Twin</button>
          <button type="button" className="twin-btn primary" onClick={() => selectedTwinId && runTwin(selectedTwinId)}>
            <Icon name="play" size={13} /> Run Active Twin
          </button>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="sim-body">
        {/* Left: 3D viewport */}
        <div className="sim-left">
          <div className="sim-panel sim-viewport-panel">
            <PanelHead title="3D Twin Compare View">
              <div className="twin-chip-row">
                <span className="twin-chip active">Compare</span>
                {selectedTwin && <span className="twin-chip">{selectedTwin.name}</span>}
                {compareTwin && <span className="twin-chip ghost">{compareTwin.name}</span>}
              </div>
            </PanelHead>
            <div className="sim-viewport">
              <StateSpace3D baseRun={selectedRun} compareRun={compareRun} />
            </div>
          </div>
        </div>

        {/* Vertical splitter */}
        <div
          className="sim-vsplitter"
          onMouseDown={(e) => {
            e.preventDefault();
            const startX = e.clientX;
            const startW = rightWidth;
            const onMove = (ev) => setRightWidth(Math.max(300, Math.min(640, startW - (ev.clientX - startX))));
            const onUp = () => { document.body.classList.remove('is-resizing'); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
            document.body.classList.add('is-resizing');
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
          }}
          role="separator" aria-orientation="vertical" aria-label="Resize inspector panel"
        />

        {/* Right: inspector stack */}
        <div className="sim-right" style={{ width: rightWidth, minWidth: rightWidth }}>
          {/* Twin Library */}
          <div className="sim-panel">
            <PanelHead title="Twin Library">
              <span className="sim-count-badge">{filteredTwins.length}</span>
            </PanelHead>
            <div className="sim-search-wrap">
              <Icon name="search" size={13} />
              <input type="search" placeholder="Search twins…" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
            </div>
            <div className="sim-twin-list">
              {filteredTwins.map(twin => (
                <TwinCard key={twin.id} twin={twin}
                  selected={selectedTwinId === twin.id} compareSelected={compareTwinId === twin.id}
                  onSelect={setSelectedTwinId} onCompare={setCompareTwinId}
                  onClone={cloneTwin} onRun={runTwin} onDelete={deleteTwin} />
              ))}
            </div>
          </div>

          {/* Inspector */}
          <div className="sim-panel">
            <PanelHead title="Active Twin Inspector" />
            {!selectedTwin ? (
              <div className="sim-empty">No twin selected.</div>
            ) : (
              <>
                <div className="sim-metric-grid">
                  <MetricCard label="Best Score" value={selectedRun?.bestPoint?.score ?? '—'} hint="Current run" />
                  <MetricCard label="Best X"     value={selectedRun?.bestPoint?.x ?? '—'}     hint="Optimum" />
                  <MetricCard label="Average"    value={selectedRun?.summary?.avg ?? '—'}      hint="Run avg" />
                  <MetricCard label="Noise"      value={selectedRun?.summary?.noiseImpact ?? '—'} hint="Profile" />
                </div>
                <div className="sim-form-grid">
                  <FormField label="Name" span2>
                    <input type="text" value={selectedTwin.name} onChange={e => updateTwinField(selectedTwin.id, { name: e.target.value })} />
                  </FormField>
                  <FormField label="Category">
                    <input type="text" value={selectedTwin.category} onChange={e => updateTwinField(selectedTwin.id, { category: e.target.value })} />
                  </FormField>
                  <FormField label="Simulator">
                    <input type="text" value={selectedTwin.simulator} onChange={e => updateTwinField(selectedTwin.id, { simulator: e.target.value })} />
                  </FormField>
                  <FormField label="Description" span2>
                    <textarea value={selectedTwin.description} onChange={e => updateTwinField(selectedTwin.id, { description: e.target.value })} />
                  </FormField>
                  <FormField label="Noise Profile">
                    <select value={selectedTwin.noiseProfile} onChange={e => updateTwinField(selectedTwin.id, { noiseProfile: e.target.value })}>
                      {['ideal','light','device','heavy'].map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </FormField>
                  <FormField label="Metric">
                    <select value={selectedTwin.metric} onChange={e => updateTwinField(selectedTwin.id, { metric: e.target.value })}>
                      {['successProbability','fidelityProxy','energyProxy'].map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </FormField>
                  <FormField label="Shots">
                    <input type="number" value={selectedTwin.shots} onChange={e => updateTwinField(selectedTwin.id, { shots: Number(e.target.value) })} />
                  </FormField>
                  <FormField label="Sweep Steps">
                    <input type="number" value={selectedTwin.sweepSteps} onChange={e => updateTwinField(selectedTwin.id, { sweepSteps: Number(e.target.value) })} />
                  </FormField>
                  <FormField label="Sweep Start">
                    <input type="number" step="0.01" value={selectedTwin.sweepStart} onChange={e => updateTwinField(selectedTwin.id, { sweepStart: Number(e.target.value) })} />
                  </FormField>
                  <FormField label="Sweep End">
                    <input type="number" step="0.01" value={selectedTwin.sweepEnd} onChange={e => updateTwinField(selectedTwin.id, { sweepEnd: Number(e.target.value) })} />
                  </FormField>
                </div>
              </>
            )}
          </div>

          {/* Branch Tree */}
          <div className="sim-panel">
            <PanelHead title="Branch Tree" />
            <div className="sim-branch-tree">
              {twins.filter(t => !t.branchOf).map(root => (
                <div key={root.id} className="sim-branch-root">
                  <div className="sim-branch-node sim-branch-node--root">
                    <strong>{root.name}</strong>
                    <span>{root.category}</span>
                  </div>
                  {twins.filter(t => t.branchOf === root.id).map(child => (
                    <div key={child.id} className="sim-branch-node sim-branch-node--child">
                      <strong>{child.name}</strong>
                      <span>{child.id.slice(0, 20)}…</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Create Twin */}
          <div className="sim-panel">
            <PanelHead title="Create Custom Twin" />
            <div className="sim-form-grid">
              <FormField label="Name">
                <input type="text" value={twinDraft.name} onChange={e => setTwinDraft(p => ({ ...p, name: e.target.value }))} placeholder="My twin" />
              </FormField>
              <FormField label="Category">
                <input type="text" value={twinDraft.category} onChange={e => setTwinDraft(p => ({ ...p, category: e.target.value }))} />
              </FormField>
              <FormField label="Description" span2>
                <textarea value={twinDraft.description} onChange={e => setTwinDraft(p => ({ ...p, description: e.target.value }))} placeholder="Describe this twin" />
              </FormField>
              <FormField label="Branch Of" span2>
                <select value={twinDraft.branchOf || ''} onChange={e => setTwinDraft(p => ({ ...p, branchOf: e.target.value || null }))}>
                  <option value="">None</option>
                  {twins.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </FormField>
              <FormField label="Tags" span2>
                <input type="text" value={twinDraft.tags} onChange={e => setTwinDraft(p => ({ ...p, tags: e.target.value }))} placeholder="comma,separated,tags" />
              </FormField>
            </div>
            <div className="sim-form-actions">
              <button type="button" className="twin-btn primary" onClick={saveDraftTwin}>
                <Icon name="save" size={12} /> Save Twin
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Console ── */}
      <div className="sim-console-wrap" style={{ height: consoleOpen ? consoleHeight : 36 }}>
        <div
          className="sim-console-splitter"
          onMouseDown={(e) => {
            if (!consoleOpen) return;
            e.preventDefault();
            const startY = e.clientY;
            const startH = consoleHeight;
            const onMove = (ev) => setConsoleHeight(Math.max(80, Math.min(480, startH - (ev.clientY - startY))));
            const onUp = () => { document.body.classList.remove('is-resizing'); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
            document.body.classList.add('is-resizing');
            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
          }}
          role="separator" aria-orientation="horizontal" aria-label="Resize console"
        />
        <div className="sim-console-head">
          <div className="twin-chip-row">
            {['log','delta','trace'].map(tab => (
              <button key={tab} type="button" className={`twin-chip ${consoleTab === tab ? 'active' : ''}`} onClick={() => setConsoleTab(tab)}>{tab}</button>
            ))}
          </div>
          <button type="button" className="sim-console-toggle" onClick={() => setConsoleOpen(o => !o)} aria-label={consoleOpen ? 'Collapse console' : 'Expand console'}>
            <Icon name={consoleOpen ? 'chevronDown' : 'chevronUp'} size={13} />
          </button>
        </div>
        {consoleOpen && (
          <div className="sim-console-body">
            {!selectedRun ? (
              <div className="sim-empty">No run output yet. Run a twin to begin.</div>
            ) : consoleTab === 'log' ? (
              <>
                <div className="sim-console-line">[{new Date(selectedRun.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}] Twin executed: {selectedRun.twinName}</div>
                <div className="sim-console-line">Simulator: {selectedTwin?.simulator} · Noise: {selectedTwin?.noiseProfile}</div>
                <div className="sim-console-line">Best score: {selectedRun.bestPoint?.score} at x={selectedRun.bestPoint?.x}</div>
                <div className="sim-console-line">Avg: {selectedRun.summary?.avg} · Min: {selectedRun.summary?.min} · Max: {selectedRun.summary?.max}</div>
              </>
            ) : consoleTab === 'delta' && compareRun ? (
              <>
                <div className="sim-console-line">Selected: {selectedRun.twinName} · Compare: {compareRun.twinName}</div>
                <div className="sim-console-line">Best-score delta: {(selectedRun.bestPoint?.score - compareRun.bestPoint?.score).toFixed(4)}</div>
                <div className="sim-console-line">Average delta: {(selectedRun.summary?.avg - compareRun.summary?.avg).toFixed(4)}</div>
              </>
            ) : consoleTab === 'delta' ? (
              <div className="sim-empty">Select a compare twin to inspect deltas.</div>
            ) : (
              selectedRun.points.slice(0, 12).map((p, i) => (
                <div key={`${p.x}-${i}`} className="sim-console-line">
                  [{i + 1}] x={p.x} · score={p.score} · baseline={p.baseline} · Δ={p.delta}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
