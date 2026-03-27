import { lazy, Suspense } from 'react';
import { useUIStore } from '../stores/uiStore';
import ProbabilityHistogram from './ProbabilityHistogram';
import StateVectorTable from './StateVectorTable';
import AlgorithmLibraryPage from '../pages/AlgorithmLibraryPage';

const BlochSphere = lazy(() => import('./BlochSphere'));
const QSphere = lazy(() => import('./QSphere'));

const VIZ_TABS = [
  { id: 'probabilities', label: 'Probabilities' },
  { id: 'statevector', label: 'State Vector' },
  { id: 'bloch', label: 'Bloch Sphere' },
  { id: 'qsphere', label: 'Q-Sphere' },
  { id: 'algorithms', label: 'Algorithm Library' },
];

function ThreeLoading() {
  return (
    <div className="prob-empty">
      <div>Loading 3D visualization…</div>
    </div>
  );
}

export default function Visualizations() {
  const activeViz = useUIStore(s => s.activeViz);
  const setActiveViz = useUIStore(s => s.setActiveViz);

  return (
    <div className="viz-panel">
      <div className="viz-tabs">
        {VIZ_TABS.map(tab => (
          <button
            key={tab.id}
            className={`viz-tab ${activeViz === tab.id ? 'active' : ''}`}
            onClick={() => setActiveViz(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="viz-content">
        {activeViz === 'probabilities' && <ProbabilityHistogram />}
        {activeViz === 'statevector' && <StateVectorTable />}
        {activeViz === 'bloch' && (
          <Suspense fallback={<ThreeLoading />}>
            <BlochSphere />
          </Suspense>
        )}
        {activeViz === 'qsphere' && (
          <Suspense fallback={<ThreeLoading />}>
            <QSphere />
          </Suspense>
        )}
        {activeViz === 'algorithms' && <AlgorithmLibraryPage />}
      </div>
    </div>
  );
}
