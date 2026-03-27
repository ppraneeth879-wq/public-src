import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import PlatformNav from '../components/PlatformNav';
import { Icon } from '../components/icons';
import useAlgorithmStore from '../stores/algorithmStore';
import { useCircuitStore } from '../stores/circuitStore';
import './AlgorithmLibraryPage.css';

function MetricCard({ label, value, hint }) {
  return (
    <div className="alg-metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

function SectionPill({ active, children, onClick }) {
  return (
    <button
      type="button"
      className={`alg-filter-pill ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function normalizeImportedGateId(gateId) {
  const value = String(gateId || '').trim();

  const map = {
    SWAP: 'Swap',
    swap: 'Swap',
    CNOT: 'CX',
    cnot: 'CX',
    measure: 'M',
    Measure: 'M',
    measure_all: 'M',
    RX: 'RX',
    RY: 'RY',
    RZ: 'RZ',
    Rx: 'Rx',
    Ry: 'Ry',
    Rz: 'Rz',
  };

  return map[value] || value;
}

function buildCircuitPayloadFromAlgorithm(algorithm) {
  const sourceGates = Array.isArray(algorithm?.circuitData?.gates)
    ? algorithm.circuitData.gates
    : [];

  const normalizedGates = sourceGates.map((gate) => {
    const normalizedGateId = normalizeImportedGateId(gate.gate);

    const qubits = Array.isArray(gate.qubits)
      ? gate.qubits.map(Number)
      : Number.isInteger(gate.qubit)
        ? [gate.qubit]
        : [0];

    return {
      gateId: normalizedGateId,
      qubits,
      col: Number.isInteger(gate.step) ? gate.step : 0,
      params: gate.params || {},
      customOpId: null,
    };
  });

  const highestQubitIndex = normalizedGates.reduce((max, gate) => {
    const gateMax = Math.max(...gate.qubits);
    return Math.max(max, gateMax);
  }, -1);

  const derivedQubitCount = highestQubitIndex + 1;
  const declaredQubitCount = Number(algorithm?.circuitData?.qubits || algorithm?.qubitCount || 0);
  const qubitCount = Math.max(1, declaredQubitCount, derivedQubitCount);

  return {
    numQubits: qubitCount,
    numClassical: qubitCount,
    qubits: Array.from({ length: qubitCount }, (_, index) => ({
      id: `q${index}`,
      label: `q[${index}]`,
      color: '#4589ff',
      role: 'data',
      locked: false,
    })),
    gates: normalizedGates,
    favoriteGateIds: [],
    recentGateIds: [],
    circuitNotes: [
      {
        id: `algo-note-${algorithm.id}`,
        col: 0,
        text: `Imported from Algorithm Library: ${algorithm.name}`,
      },
    ],
    bookmarks: [],
    customOperations: [],
  };
}

function AlgorithmCard({
  algorithm,
  isFavorite,
  isSelected,
  isCompared,
  onSelect,
  onToggleFavorite,
  onCompare,
  comparisonDisabled,
  registerCardRef,
}) {
  return (
    <article
      ref={(node) => registerCardRef(algorithm.id, node)}
      className={`alg-card ${isSelected ? 'selected' : ''}`}
    >
      <div className="alg-card-top">
        <div className="alg-card-title-wrap">
          <div className="alg-card-kicker">{algorithm.category}</div>
          <h3>{algorithm.name}</h3>
        </div>

        <div className="alg-card-actions">
          <button
            type="button"
            className={`alg-icon-btn ${isFavorite ? 'active' : ''}`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={() => onToggleFavorite(algorithm.id)}
          >
            <Icon name="star" size={14} />
          </button>

          <button
            type="button"
            className="alg-icon-btn"
            title="View details"
            onClick={() => onSelect(algorithm.id)}
          >
            <Icon name="info" size={14} />
          </button>
        </div>
      </div>

      <p className="alg-card-description">{algorithm.shortDescription}</p>

      <div className="alg-chip-row">
        <span className="alg-chip">{algorithm.difficulty}</span>
        <span className="alg-chip">{algorithm.qubitCount} qubits</span>
        <span className="alg-chip">{algorithm.gateDepth} depth</span>
        <span className="alg-chip">{algorithm.complexity?.speedup || 'Quantum'}</span>
      </div>

      <div className="alg-card-meta-grid">
        <div>
          <span>Author</span>
          <strong>{algorithm.author}</strong>
        </div>
        <div>
          <span>Year</span>
          <strong>{algorithm.year}</strong>
        </div>
        <div>
          <span>Gates</span>
          <strong>{algorithm.gateCount}</strong>
        </div>
        <div>
          <span>Subtype</span>
          <strong>{algorithm.subcategory}</strong>
        </div>
      </div>

      <div className="alg-tag-row">
        {algorithm.tags?.slice(0, 5).map((tag) => (
          <span key={tag} className="alg-tag">
            #{tag}
          </span>
        ))}
      </div>

      <div className="alg-card-footer">
        <button type="button" className="alg-secondary-btn" onClick={() => onSelect(algorithm.id)}>
          Open details
        </button>

        <button
          type="button"
          className={`alg-ghost-btn ${isCompared ? 'active' : ''}`}
          onClick={() => onCompare(algorithm.id)}
          disabled={comparisonDisabled}
        >
          {isCompared ? 'Remove compare' : 'Compare'}
        </button>
      </div>
    </article>
  );
}

function CodeTab({ title, active, onClick }) {
  return (
    <button
      type="button"
      className={`alg-code-tab ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      {title}
    </button>
  );
}

function CompareMetricRow({ label, algorithms, accessor }) {
  return (
    <div className="alg-compare-table-row">
      <div className="alg-compare-table-label">{label}</div>
      {algorithms.map((algo) => (
        <div key={`${algo.id}-${label}`} className="alg-compare-table-cell">
          {accessor(algo)}
        </div>
      ))}
    </div>
  );
}

export default function AlgorithmLibraryPage() {
  const navigate = useNavigate();
  const loadCircuit = useCircuitStore((state) => state.loadCircuit);

  const algorithms = useAlgorithmStore((state) => state.algorithms);
  const filteredAlgorithms = useAlgorithmStore((state) => state.filteredAlgorithms);
  const selectedAlgorithm = useAlgorithmStore((state) => state.selectedAlgorithm);
  const searchQuery = useAlgorithmStore((state) => state.searchQuery);
  const activeCategory = useAlgorithmStore((state) => state.activeCategory);
  const activeDifficulty = useAlgorithmStore((state) => state.activeDifficulty);
  const sortBy = useAlgorithmStore((state) => state.sortBy);
  const sortOrder = useAlgorithmStore((state) => state.sortOrder);
  const viewMode = useAlgorithmStore((state) => state.viewMode);
  const favorites = useAlgorithmStore((state) => state.favorites);
  const recentlyViewed = useAlgorithmStore((state) => state.recentlyViewed);
  const activeCodeTab = useAlgorithmStore((state) => state.activeCodeTab);
  const comparisonList = useAlgorithmStore((state) => state.comparisonList);

  const initAlgorithms = useAlgorithmStore((state) => state.initAlgorithms);
  const setSearchQuery = useAlgorithmStore((state) => state.setSearchQuery);
  const setActiveCategory = useAlgorithmStore((state) => state.setActiveCategory);
  const setActiveDifficulty = useAlgorithmStore((state) => state.setActiveDifficulty);
  const setSortBy = useAlgorithmStore((state) => state.setSortBy);
  const setSortOrder = useAlgorithmStore((state) => state.setSortOrder);
  const setViewMode = useAlgorithmStore((state) => state.setViewMode);
  const selectAlgorithm = useAlgorithmStore((state) => state.selectAlgorithm);
  const clearSelection = useAlgorithmStore((state) => state.clearSelection);
  const toggleFavorite = useAlgorithmStore((state) => state.toggleFavorite);
  const setActiveCodeTab = useAlgorithmStore((state) => state.setActiveCodeTab);
  const addToComparison = useAlgorithmStore((state) => state.addToComparison);
  const removeFromComparison = useAlgorithmStore((state) => state.removeFromComparison);
  const clearComparison = useAlgorithmStore((state) => state.clearComparison);

  const cardRefs = useRef({});

  useEffect(() => {
    initAlgorithms();
  }, [initAlgorithms]);

  const categories = useMemo(() => {
    const values = new Set(algorithms.map((item) => item.category));
    return ['All', ...Array.from(values)];
  }, [algorithms]);

  const difficulties = useMemo(() => {
    const values = new Set(algorithms.map((item) => item.difficulty));
    return ['All', ...Array.from(values)];
  }, [algorithms]);

  const favoriteAlgorithms = useMemo(
    () => algorithms.filter((algo) => favorites.includes(algo.id)),
    [algorithms, favorites],
  );

  const recentAlgorithms = useMemo(
    () =>
      recentlyViewed
        .map((id) => algorithms.find((algo) => algo.id === id))
        .filter(Boolean),
    [recentlyViewed, algorithms],
  );

  const comparisonAlgorithms = useMemo(
    () => comparisonList.map((id) => algorithms.find((algo) => algo.id === id)).filter(Boolean),
    [comparisonList, algorithms],
  );

  const selectedCode = selectedAlgorithm?.codeExamples?.[activeCodeTab] || '';

  const totalQubits = filteredAlgorithms.reduce((sum, algo) => sum + (algo.qubitCount || 0), 0);
  const avgQubits = filteredAlgorithms.length ? (totalQubits / filteredAlgorithms.length).toFixed(1) : '0.0';

  const handleLoadIntoComposer = (algorithm) => {
    if (!algorithm) return;
    const payload = buildCircuitPayloadFromAlgorithm(algorithm);
    loadCircuit(payload);
    navigate('/');
  };

  const handleFocusSelected = () => {
    if (!selectedAlgorithm) return;
    const node = cardRefs.current[selectedAlgorithm.id];
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  };

  const registerCardRef = (id, node) => {
    if (!node) return;
    cardRefs.current[id] = node;
  };

  return (
    <div className="algorithm-library-shell">
      <PlatformNav />

      <main className="algorithm-library-page">
        <aside className="algorithm-rail">
          <section className="alg-panel">
            <div className="alg-eyebrow">Algorithm Library</div>
            <h2>Discover quantum workflows</h2>
            <p>
              Browse canonical algorithms, inspect complexity, compare implementations,
              and review code examples across frameworks.
            </p>

            <div className="alg-rail-actions">
              <button
                type="button"
                className="alg-primary-btn"
                onClick={() => handleLoadIntoComposer(selectedAlgorithm)}
                disabled={!selectedAlgorithm}
              >
                <Icon name="folderOpen" size={14} />
                Load into composer
              </button>

              <button
                type="button"
                className="alg-secondary-btn"
                onClick={handleFocusSelected}
                disabled={!selectedAlgorithm}
              >
                Focus selected
              </button>

              <button type="button" className="alg-ghost-btn" onClick={clearSelection}>
                Clear selection
              </button>
            </div>
          </section>

          <section className="alg-panel">
            <div className="alg-section-heading">
              <h3>Categories</h3>
            </div>
            <div className="alg-filter-stack">
              {categories.map((category) => (
                <SectionPill
                  key={category}
                  active={activeCategory === category}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </SectionPill>
              ))}
            </div>
          </section>

          <section className="alg-panel">
            <div className="alg-section-heading">
              <h3>Difficulty</h3>
            </div>
            <div className="alg-filter-stack">
              {difficulties.map((difficulty) => (
                <SectionPill
                  key={difficulty}
                  active={activeDifficulty === difficulty}
                  onClick={() => setActiveDifficulty(difficulty)}
                >
                  {difficulty}
                </SectionPill>
              ))}
            </div>
          </section>

          <section className="alg-panel">
            <div className="alg-section-heading">
              <h3>Favorites</h3>
            </div>
            <div className="alg-mini-list">
              {favoriteAlgorithms.length === 0 ? (
                <div className="alg-empty-state">No favorite algorithms yet.</div>
              ) : (
                favoriteAlgorithms.map((algo) => (
                  <button
                    key={algo.id}
                    type="button"
                    className="alg-mini-item"
                    onClick={() => selectAlgorithm(algo.id)}
                  >
                    <span>{algo.name}</span>
                    <small>{algo.category}</small>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="alg-panel">
            <div className="alg-section-heading">
              <h3>Recently viewed</h3>
            </div>
            <div className="alg-mini-list">
              {recentAlgorithms.length === 0 ? (
                <div className="alg-empty-state">Your recently viewed algorithms appear here.</div>
              ) : (
                recentAlgorithms.map((algo) => (
                  <button
                    key={algo.id}
                    type="button"
                    className="alg-mini-item"
                    onClick={() => selectAlgorithm(algo.id)}
                  >
                    <span>{algo.name}</span>
                    <small>{algo.category}</small>
                  </button>
                ))
              )}
            </div>
          </section>
        </aside>

        <section className="algorithm-main">
          <section className="alg-hero-card">
            <div>
              <div className="alg-eyebrow">Catalog workspace</div>
              <h1>Algorithm Library & Catalog</h1>
              <p className="alg-hero-copy">
                Explore a curated collection of quantum algorithms with descriptions,
                circuit summaries, complexity profiles, implementation snippets, and practical use cases.
              </p>
            </div>

            <div className="alg-hero-metrics">
              <MetricCard label="Visible algorithms" value={filteredAlgorithms.length} hint="After active filters" />
              <MetricCard label="Categories" value={Math.max(categories.length - 1, 0)} hint="Distinct domains" />
              <MetricCard label="Favorites" value={favorites.length} hint="Saved locally" />
              <MetricCard label="Avg qubits" value={avgQubits} hint="Across visible items" />
            </div>
          </section>

          <section className="alg-toolbar-card">
            <div className="alg-search-wrap">
              <Icon name="search" size={15} />
              <input
                type="search"
                placeholder="Search algorithms, authors, tags, categories..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>

            <div className="alg-toolbar-controls">
              <label className="alg-select-field">
                <span>Sort by</span>
                <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                  <option value="name">Name</option>
                  <option value="year">Year</option>
                  <option value="qubitCount">Qubit count</option>
                  <option value="gateDepth">Gate depth</option>
                  <option value="gateCount">Gate count</option>
                  <option value="difficulty">Difficulty</option>
                </select>
              </label>

              <label className="alg-select-field">
                <span>Order</span>
                <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
                  <option value="asc">Ascending</option>
                  <option value="desc">Descending</option>
                </select>
              </label>

              <div className="alg-view-toggle">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'active' : ''}
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                >
                  <Icon name="grid" size={14} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'active' : ''}
                  onClick={() => setViewMode('list')}
                  title="List view"
                >
                  <Icon name="list" size={14} />
                </button>
              </div>
            </div>
          </section>

          {comparisonAlgorithms.length > 0 && (
            <>
              <section className="alg-compare-card">
                <div className="alg-section-heading">
                  <h3>Comparison tray</h3>
                  <button type="button" className="alg-ghost-btn" onClick={clearComparison}>
                    Clear
                  </button>
                </div>

                <div className="alg-compare-grid">
                  {comparisonAlgorithms.map((algo) => (
                    <div key={algo.id} className="alg-compare-item">
                      <div className="alg-compare-top">
                        <strong>{algo.name}</strong>
                        <button
                          type="button"
                          className="alg-icon-btn"
                          onClick={() => removeFromComparison(algo.id)}
                          title="Remove from comparison"
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                      <span>{algo.category}</span>
                      <div className="alg-compare-metrics">
                        <small>{algo.difficulty}</small>
                        <small>{algo.qubitCount} qubits</small>
                        <small>{algo.gateDepth} depth</small>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="alg-compare-table-card">
                <div className="alg-section-heading">
                  <h3>Detailed comparison</h3>
                  <span>Side-by-side metrics</span>
                </div>

                <div
                  className="alg-compare-table"
                  style={{ gridTemplateColumns: `180px repeat(${comparisonAlgorithms.length}, minmax(0, 1fr))` }}
                >
                  <div className="alg-compare-table-head alg-compare-table-corner">Metric</div>
                  {comparisonAlgorithms.map((algo) => (
                    <div key={algo.id} className="alg-compare-table-head">
                      {algo.name}
                    </div>
                  ))}

                  <CompareMetricRow label="Category" algorithms={comparisonAlgorithms} accessor={(algo) => algo.category} />
                  <CompareMetricRow label="Difficulty" algorithms={comparisonAlgorithms} accessor={(algo) => algo.difficulty} />
                  <CompareMetricRow label="Qubits" algorithms={comparisonAlgorithms} accessor={(algo) => algo.qubitCount} />
                  <CompareMetricRow label="Gate depth" algorithms={comparisonAlgorithms} accessor={(algo) => algo.gateDepth} />
                  <CompareMetricRow label="Gate count" algorithms={comparisonAlgorithms} accessor={(algo) => algo.gateCount} />
                  <CompareMetricRow label="Year" algorithms={comparisonAlgorithms} accessor={(algo) => algo.year} />
                  <CompareMetricRow label="Classical complexity" algorithms={comparisonAlgorithms} accessor={(algo) => algo.complexity?.classical || '—'} />
                  <CompareMetricRow label="Quantum complexity" algorithms={comparisonAlgorithms} accessor={(algo) => algo.complexity?.quantum || '—'} />
                  <CompareMetricRow label="Speedup" algorithms={comparisonAlgorithms} accessor={(algo) => algo.complexity?.speedup || '—'} />
                  <CompareMetricRow label="Applications" algorithms={comparisonAlgorithms} accessor={(algo) => (algo.practicalApplications || []).slice(0, 2).join(', ')} />
                </div>
              </section>
            </>
          )}

          <section className="alg-results-section">
            <div className="alg-section-heading">
              <h3>Catalog results</h3>
              <span>{filteredAlgorithms.length} items</span>
            </div>

            {filteredAlgorithms.length === 0 ? (
              <div className="alg-empty-card">
                <Icon name="search" size={18} />
                <h4>No algorithms found</h4>
                <p>Try clearing filters or using a broader search phrase.</p>
              </div>
            ) : (
              <div className={`alg-results-grid ${viewMode === 'list' ? 'list-mode' : ''}`}>
                {filteredAlgorithms.map((algorithm) => (
                  <AlgorithmCard
                    key={algorithm.id}
                    algorithm={algorithm}
                    isFavorite={favorites.includes(algorithm.id)}
                    isSelected={selectedAlgorithm?.id === algorithm.id}
                    isCompared={comparisonList.includes(algorithm.id)}
                    onSelect={selectAlgorithm}
                    onToggleFavorite={toggleFavorite}
                    onCompare={(id) => {
                      if (comparisonList.includes(id)) {
                        removeFromComparison(id);
                      } else {
                        addToComparison(id);
                      }
                    }}
                    comparisonDisabled={
                      !comparisonList.includes(algorithm.id) && comparisonList.length >= 3
                    }
                    registerCardRef={registerCardRef}
                  />
                ))}
              </div>
            )}
          </section>
        </section>

        <aside className="algorithm-detail">
          {!selectedAlgorithm ? (
            <div className="alg-detail-empty">
              <Icon name="info" size={18} />
              <h3>Select an algorithm</h3>
              <p>Choose an item from the catalog to inspect implementation details.</p>
            </div>
          ) : (
            <>
              <section className="alg-panel alg-detail-hero">
                <div className="alg-detail-topline">
                  <div>
                    <div className="alg-eyebrow">{selectedAlgorithm.category}</div>
                    <h2>{selectedAlgorithm.name}</h2>
                  </div>

                  <div className="alg-detail-actions">
                    <button
                      type="button"
                      className="alg-secondary-btn"
                      onClick={() => handleLoadIntoComposer(selectedAlgorithm)}
                    >
                      Load into composer
                    </button>

                    <button
                      type="button"
                      className={`alg-icon-btn ${favorites.includes(selectedAlgorithm.id) ? 'active' : ''}`}
                      onClick={() => toggleFavorite(selectedAlgorithm.id)}
                      title="Toggle favorite"
                    >
                      <Icon name="star" size={14} />
                    </button>
                  </div>
                </div>

                <p>{selectedAlgorithm.longDescription}</p>

                <div className="alg-detail-stats">
                  <div><span>Difficulty</span><strong>{selectedAlgorithm.difficulty}</strong></div>
                  <div><span>Qubits</span><strong>{selectedAlgorithm.qubitCount}</strong></div>
                  <div><span>Depth</span><strong>{selectedAlgorithm.gateDepth}</strong></div>
                  <div><span>Gates</span><strong>{selectedAlgorithm.gateCount}</strong></div>
                </div>
              </section>

              <section className="alg-panel">
                <div className="alg-section-heading">
                  <h3>Complexity</h3>
                </div>
                <div className="alg-detail-grid">
                  <div><span>Classical</span><strong>{selectedAlgorithm.complexity?.classical || '—'}</strong></div>
                  <div><span>Quantum</span><strong>{selectedAlgorithm.complexity?.quantum || '—'}</strong></div>
                  <div><span>Speedup</span><strong>{selectedAlgorithm.complexity?.speedup || '—'}</strong></div>
                  <div><span>Quantum space</span><strong>{selectedAlgorithm.complexity?.spaceQuantum || '—'}</strong></div>
                </div>
              </section>

              <section className="alg-panel">
                <div className="alg-section-heading">
                  <h3>Execution steps</h3>
                </div>
                <div className="alg-step-list">
                  {selectedAlgorithm.steps?.map((step) => (
                    <div key={step.stepNumber} className="alg-step-item">
                      <div className="alg-step-number">{step.stepNumber}</div>
                      <div>
                        <strong>{step.title}</strong>
                        <p>{step.description}</p>
                        <div className="alg-chip-row">
                          {step.gatesInvolved?.map((gate) => (
                            <span key={gate} className="alg-chip">
                              {gate}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="alg-panel">
                <div className="alg-section-heading">
                  <h3>Code examples</h3>
                </div>

                <div className="alg-code-tabs">
                  {Object.keys(selectedAlgorithm.codeExamples || {}).map((tab) => (
                    <CodeTab
                      key={tab}
                      title={tab}
                      active={activeCodeTab === tab}
                      onClick={() => setActiveCodeTab(tab)}
                    />
                  ))}
                </div>

                <pre className="alg-code-block">
                  <code>{selectedCode}</code>
                </pre>
              </section>

              <section className="alg-panel">
                <div className="alg-section-heading">
                  <h3>Applications</h3>
                </div>
                <div className="alg-bullet-list">
                  {selectedAlgorithm.practicalApplications?.map((item) => (
                    <div key={item} className="alg-bullet-item">
                      {item}
                    </div>
                  ))}
                </div>
              </section>

              <section className="alg-panel">
                <div className="alg-section-heading">
                  <h3>References</h3>
                </div>
                <div className="alg-reference-list">
                  {selectedAlgorithm.references?.map((ref) => (
                    <a
                      key={`${ref.title}-${ref.year}`}
                      className="alg-reference-item"
                      href={ref.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <strong>{ref.title}</strong>
                      <span>{ref.authors} · {ref.year}</span>
                    </a>
                  ))}
                </div>
              </section>
            </>
          )}
        </aside>
      </main>
    </div>
  );
}