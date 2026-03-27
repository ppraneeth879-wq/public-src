import { create } from 'zustand';
import quantumTwins from '../data/quantumTwins';

const CUSTOM_TWINS_KEY = 'quanta-quantum-twins-custom';

function safeReadCustomTwins() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_TWINS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistCustomTwins(twins) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_TWINS_KEY, JSON.stringify(twins));
  } catch {
    // ignore storage failures
  }
}

function round(value, digits = 4) {
  return Number(value.toFixed(digits));
}

function generateMetric(metric, x, normalized, noiseProfile) {
  const noisePenalty =
    noiseProfile === 'ideal'
      ? 0
      : noiseProfile === 'light'
        ? 0.08
        : noiseProfile === 'device'
          ? 0.16
          : 0.26;

  switch (metric) {
    case 'successProbability':
      return round(Math.max(0, Math.sin(x / 2) ** 2 - noisePenalty * 0.35));

    case 'fidelityProxy':
      return round(Math.max(0, 0.9 - noisePenalty - 0.18 * Math.abs(Math.sin(x / 2))));

    case 'energyProxy':
      return round(Math.max(0, 0.2 + 0.55 * Math.cos(x * 0.8) - noisePenalty * 0.25));

    case 'stabilityScore':
      return round(Math.max(0, 0.82 - noisePenalty * 0.55 + 0.1 * Math.cos(x + normalized)));

    case 'costProxy':
      return round(Math.max(0, 0.38 + 0.28 * Math.sin(x * 1.3) - noisePenalty * 0.24));

    default:
      return round(Math.max(0, 0.5 + 0.22 * Math.sin(x) - noisePenalty * 0.2));
  }
}

function buildTwinRun(config) {
  const steps = Math.max(2, Math.min(200, Number(config.sweepSteps || 12)));
  const start = Number(config.sweepStart || 0);
  const end = Number(config.sweepEnd || 1);
  const delta = steps === 1 ? 0 : (end - start) / (steps - 1);

  const points = Array.from({ length: steps }, (_, index) => {
    const x = start + delta * index;
    const normalized = steps <= 1 ? 0 : index / (steps - 1);

    const score = generateMetric(config.metric, x, normalized, config.noiseProfile);
    const baseline = generateMetric(config.metric, x, normalized, 'ideal');

    return {
      step: index + 1,
      x: round(x),
      score,
      baseline,
      delta: round(score - baseline),
      ideal: baseline,
    };
  });

  const bestPoint = points.reduce((best, point) => {
    if (!best) return point;
    return point.score > best.score ? point : best;
  }, null);

  const distribution = ['000', '001', '010', '011', '100', '101']
    .map((state, index) => ({
      state,
      probability: round(Math.max(0.02, 0.28 - index * 0.03 + (bestPoint?.score || 0) * 0.18)),
    }));

  return {
    points,
    bestPoint,
    distribution,
    summary: {
      avg: round(points.reduce((sum, point) => sum + point.score, 0) / points.length),
      min: Math.min(...points.map((point) => point.score)),
      max: Math.max(...points.map((point) => point.score)),
      noiseImpact:
        config.noiseProfile === 'ideal'
          ? 'None'
          : config.noiseProfile === 'light'
            ? 'Low'
            : config.noiseProfile === 'device'
              ? 'Medium'
              : 'High',
    },
  };
}

const builtInTwins = quantumTwins;
const customTwins = safeReadCustomTwins();
const allTwins = [...builtInTwins, ...customTwins];
const initialTwin = allTwins[0] || null;

const useQuantumTwinStore = create((set, get) => ({
  twins: allTwins,
  builtInTwins,
  customTwins,
  selectedTwinId: initialTwin?.id || null,
  compareTwinId: allTwins[1]?.id || null,
  latestRunMap: {},

  twinDraft: {
    name: '',
    category: 'Custom',
    description: '',
    simulator: 'statevector',
    noiseProfile: 'ideal',
    metric: 'successProbability',
    shots: 1024,
    sweepStart: 0,
    sweepEnd: 3.1416,
    sweepSteps: 12,
    visualization: 'compare',
    branchOf: null,
    tags: '',
  },

  selectTwin(twinId) {
    set({ selectedTwinId: twinId });
  },

  setCompareTwin(twinId) {
    set({ compareTwinId: twinId });
  },

  runTwin(twinId) {
    const twin = get().twins.find((item) => item.id === twinId);
    if (!twin) return;

    const run = {
      id: `run-${Date.now()}`,
      twinId: twin.id,
      twinName: twin.name,
      createdAt: Date.now(),
      config: {
        simulator: twin.simulator,
        noiseProfile: twin.noiseProfile,
        metric: twin.metric,
        shots: twin.shots,
        sweepStart: twin.sweepStart,
        sweepEnd: twin.sweepEnd,
        sweepSteps: twin.sweepSteps,
        visualization: twin.visualization,
      },
      ...buildTwinRun(twin),
    };

    set((state) => ({
      latestRunMap: {
        ...state.latestRunMap,
        [twin.id]: run,
      },
    }));
  },

  cloneTwin(twinId) {
    const twin = get().twins.find((item) => item.id === twinId);
    if (!twin) return;

    const clone = {
      ...twin,
      id: `custom-twin-${Date.now()}`,
      name: `${twin.name} Variant`,
      description: `${twin.description} (cloned variant)`,
      branchOf: twin.id,
      isCustom: true,
    };

    const nextCustomTwins = [clone, ...get().customTwins];
    persistCustomTwins(nextCustomTwins);

    set((state) => ({
      customTwins: nextCustomTwins,
      twins: [...state.builtInTwins, ...nextCustomTwins],
      selectedTwinId: clone.id,
    }));
  },

  updateTwinField(twinId, patch) {
    set((state) => {
      const updateEntry = (entry) => (entry.id === twinId ? { ...entry, ...patch } : entry);
      const updatedBuiltIn = state.builtInTwins.map(updateEntry);
      const updatedCustom = state.customTwins.map(updateEntry);

      persistCustomTwins(updatedCustom);

      return {
        builtInTwins: updatedBuiltIn,
        customTwins: updatedCustom,
        twins: [...updatedBuiltIn, ...updatedCustom],
      };
    });
  },

  updateTwinDraft(patch) {
    set((state) => ({
      twinDraft: {
        ...state.twinDraft,
        ...patch,
      },
    }));
  },

  resetTwinDraft() {
    set({
      twinDraft: {
        name: '',
        category: 'Custom',
        description: '',
        simulator: 'statevector',
        noiseProfile: 'ideal',
        metric: 'successProbability',
        shots: 1024,
        sweepStart: 0,
        sweepEnd: 3.1416,
        sweepSteps: 12,
        visualization: 'compare',
        branchOf: null,
        tags: '',
      },
    });
  },

  saveTwinDraft() {
    const draft = get().twinDraft;
    const name = String(draft.name || '').trim();
    if (!name) return { ok: false, error: 'Twin name is required.' };

    const twin = {
      id: `custom-twin-${Date.now()}`,
      name,
      category: draft.category || 'Custom',
      description: draft.description || 'Custom quantum twin.',
      simulator: draft.simulator,
      noiseProfile: draft.noiseProfile,
      metric: draft.metric,
      shots: Number(draft.shots),
      sweepStart: Number(draft.sweepStart),
      sweepEnd: Number(draft.sweepEnd),
      sweepSteps: Number(draft.sweepSteps),
      visualization: draft.visualization,
      branchOf: draft.branchOf || null,
      tags: String(draft.tags || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      isCustom: true,
    };

    const nextCustomTwins = [twin, ...get().customTwins];
    persistCustomTwins(nextCustomTwins);

    set((state) => ({
      customTwins: nextCustomTwins,
      twins: [...state.builtInTwins, ...nextCustomTwins],
      selectedTwinId: twin.id,
      twinDraft: {
        name: '',
        category: 'Custom',
        description: '',
        simulator: 'statevector',
        noiseProfile: 'ideal',
        metric: 'successProbability',
        shots: 1024,
        sweepStart: 0,
        sweepEnd: 3.1416,
        sweepSteps: 12,
        visualization: 'compare',
        branchOf: null,
        tags: '',
      },
    }));

    return { ok: true, twin };
  },
}));

export default useQuantumTwinStore;