import { useState, useCallback } from 'react';
import { GATE_PALETTE } from '../engine/gates';
import { useUIStore } from '../stores/uiStore';
import { useCircuitStore } from '../stores/circuitStore';
import { Icon } from './icons';

const GROUP_GRADIENTS = [
  { top: '#f7fbff', bottom: '#dff0ff' },
  { top: '#f9fcf6', bottom: '#e6f6db' },
  { top: '#fffbf5', bottom: '#ffefd3' },
  { top: '#fff8f9', bottom: '#ffdfe8' },
  { top: '#f7f9ff', bottom: '#e0e8ff' },
];

const GROUP_GRADIENTS_DARK = [
  { top: '#1a2a40', bottom: '#11203a' },
  { top: '#172a1c', bottom: '#102215' },
  { top: '#2c2010', bottom: '#221a0a' },
  { top: '#2d181f', bottom: '#221016' },
  { top: '#1a1e3c', bottom: '#13162e' },
];

export default function GatePanel() {
  const [search, setSearch] = useState('');
  const showGatePanel = useUIStore(s => s.showGatePanel);
  const togglePanel = useUIStore(s => s.togglePanel);
  const theme = useUIStore(s => s.theme);
  const favoriteGateIds = useCircuitStore(s => s.favoriteGateIds);
  const recentGateIds = useCircuitStore(s => s.recentGateIds);
  const customOperations = useCircuitStore(s => s.customOperations);
  const toggleFavoriteGate = useCircuitStore(s => s.toggleFavoriteGate);
  const registerGateUsage = useCircuitStore(s => s.registerGateUsage);
  const renameCustomOperation = useCircuitStore(s => s.renameCustomOperation);
  const deleteCustomOperation = useCircuitStore(s => s.deleteCustomOperation);
  const gradients = theme === 'dark' ? GROUP_GRADIENTS_DARK : GROUP_GRADIENTS;

  const handleDragStart = useCallback((e, gate) => {
    registerGateUsage(gate.id);
    e.dataTransfer.setData('application/quanta-gate', JSON.stringify({
      gateId: gate.id,
      label: gate.label,
      qubits: gate.qubits,
      color: gate.color,
      hasParam: gate.hasParam,
      isControlled: gate.isControlled,
      isMeasurement: gate.isMeasurement,
      isCustomOperation: !!gate.isCustomOperation,
    }));
    e.dataTransfer.effectAllowed = 'copy';
  }, [registerGateUsage]);

  if (!showGatePanel) return null;

  const filtered = GATE_PALETTE.map(group => ({
    ...group,
    gates: group.gates.filter(g =>
      g.label.toLowerCase().includes(search.toLowerCase()) ||
      g.id.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(group => group.gates.length > 0);

  const allGates = GATE_PALETTE.flatMap(group => group.gates);
  const customGateEntries = customOperations.map((operation) => ({
    id: operation.id,
    label: operation.name,
    qubits: operation.qubitSpan || 1,
    color: '#EFF2F9',
    isCustomOperation: true,
    operation,
  }));
  const allGateEntries = [...customGateEntries, ...allGates];
  const favoriteGates = favoriteGateIds
    .map(id => allGateEntries.find(gate => gate.id === id))
    .filter(Boolean);
  const recentGates = recentGateIds
    .filter(id => !favoriteGateIds.includes(id))
    .map(id => allGateEntries.find(gate => gate.id === id))
    .filter(Boolean);

  const handleRenameCustomOperation = (operation) => {
    const nextName = window.prompt('Rename custom operation', operation.name);
    if (nextName === null) return;
    renameCustomOperation(operation.id, nextName);
  };

  const handleDeleteCustomOperation = (operation) => {
    const confirmed = window.confirm(`Delete custom operation "${operation.name}" and all its instances from the circuit?`);
    if (!confirmed) return;
    deleteCustomOperation(operation.id);
  };

  const renderGateChip = (gate, gradient, index, compact = false) => {
    const gloss = Math.max(0.08, 0.28 - (index * 0.02));
    const isFavorite = favoriteGateIds.includes(gate.id);
    return (
      <div
        key={`${gate.id}-${index}-${compact ? 'compact' : 'group'}`}
        className={`gate-chip ${compact ? 'compact' : ''}`}
        draggable
        onDragStart={e => handleDragStart(e, gate)}
        title={`${gate.id}${gate.hasParam ? ' (parameterized)' : ''}${gate.qubits > 1 ? ` — ${gate.qubits}-qubit` : ''}`}
        style={{
          '--gate-chip-bg': theme === 'dark'
            ? `linear-gradient(155deg, ${gradient.top} 0%, ${gradient.bottom} 100%)`
            : `linear-gradient(155deg, ${gradient.top} 0%, ${gradient.bottom} 78%, rgba(255,255,255,${gloss}) 100%)`,
        }}
      >
        <button
          type="button"
          className={`gate-favorite-btn ${isFavorite ? 'active' : ''}`}
          onClick={(event) => {
            event.stopPropagation();
            toggleFavoriteGate(gate.id);
          }}
          aria-label={isFavorite ? `Unpin ${gate.id}` : `Pin ${gate.id}`}
          title={isFavorite ? 'Unpin from favorites' : 'Pin to favorites'}
        >
          <Icon name="star" size={11} />
        </button>
        <span className="gate-chip-label">{gate.label}</span>
        {gate.sub && <span className="gate-chip-sub">{gate.sub}</span>}
      </div>
    );
  };

  return (
    <aside className="gate-panel">
      <div className="panel-header">
        <span>Operations</span>
        <div className="panel-header-actions">
          <button type="button" className="panel-icon-btn" aria-label="Minimize operations panel" title="Minimize panel" onClick={() => togglePanel('showGatePanel')}><Icon name="panelMin" size={14} /></button>
          <button type="button" className="panel-icon-btn" aria-label="Grid view" title="Grid view"><Icon name="grid" size={14} /></button>
          <button type="button" className="panel-icon-btn" aria-label="List view" title="List view"><Icon name="list" size={14} /></button>
          <button type="button" className="panel-icon-btn" aria-label="More options" title="More"><Icon name="more" size={14} /></button>
        </div>
      </div>
      <div className="gate-search-wrap">
        <Icon name="search" size={14} />
        <input
          className="gate-search"
          type="text"
          placeholder="Search gates…"
          aria-label="Search operations"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className="panel-scroll">
        {(favoriteGates.length > 0 || recentGates.length > 0) && (
          <div className="gate-group utility-group" style={{ '--group-bg-top': gradients[0].top, '--group-bg-bottom': gradients[0].bottom }}>
            {favoriteGates.length > 0 && (
              <>
                <span className="gate-group-title">Favorites</span>
                <div className="gate-grid compact-grid">
                  {favoriteGates.map((gate, index) => renderGateChip(gate, gradients[0], index, true))}
                </div>
              </>
            )}
            {recentGates.length > 0 && (
              <>
                <span className="gate-group-title">Recent</span>
                <div className="gate-grid compact-grid">
                  {recentGates.map((gate, index) => renderGateChip(gate, gradients[1 % gradients.length], index, true))}
                </div>
              </>
            )}
          </div>
        )}
        {customOperations.length > 0 && (
          <div
            className="gate-group"
            style={{ '--group-bg-top': gradients[2 % gradients.length].top, '--group-bg-bottom': gradients[2 % gradients.length].bottom }}
          >
            <span className="gate-group-title">Custom operations</span>
            <div className="gate-grid">
              {customGateEntries.map((gate) => (
                <div
                  key={gate.id}
                  className="gate-chip custom-op-chip-wrap"
                  draggable
                  onDragStart={(event) => handleDragStart(event, gate)}
                  title={`${gate.label} — ${gate.qubits}-qubit custom operation`}
                >
                  <span className="gate-chip-label">{gate.label}</span>
                  <span className="gate-chip-sub">{gate.qubits}q</span>
                  <button
                    type="button"
                    className="gate-custom-action"
                    title="Rename custom operation"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleRenameCustomOperation(gate.operation);
                    }}
                  >
                    <Icon name="settings" size={10} />
                  </button>
                  <button
                    type="button"
                    className="gate-custom-action"
                    title="Delete custom operation"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleDeleteCustomOperation(gate.operation);
                    }}
                  >
                    <Icon name="trash" size={10} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        {filtered.map((group, groupIndex) => {
          const gradient = gradients[groupIndex % gradients.length];
          return (
            <div
              key={group.title}
              className="gate-group"
              style={{
                '--group-bg-top': gradient.top,
                '--group-bg-bottom': gradient.bottom,
              }}
            >
              <span className="gate-group-title">{group.title}</span>
              <div className="gate-grid">
                {group.gates.map((gate, i) => renderGateChip(gate, gradient, i))}
              </div>
            </div>
          )
        })}
      </div>
    </aside>
  );
}
