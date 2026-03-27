import { create } from 'zustand';
import simulationProfiles from '../data/simulationProfiles';

const CUSTOM_STUDIES_KEY = 'quanta-simulation-custom-studies';

function round(value, digits = 4) {
  return Number(value.toFixed(digits));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function safeReadCustomStudies() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_STUDIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistCustomStudies(studies) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_STUDIES_KEY, JSON.stringify(studies));
  } catch {
    // ignore storage failures
  }
}

function generateMetric(metric, x, normalized, noiseProfile) {
  const noisePenalty = noiseProfile === 'ideal'
    ? 0
    : noiseProfile === 'light'
      ? 0.08
      : noiseProfile === 'device'
        ? 0.16
        : 0.28;

  switch (metric) {
    case 'successProbability':
      return round(Math.max(0, Math.sin(x / 2) ** 2 - noisePenalty * 0.4));

    case 'fidelityProxy':
      return round(Math.max(0, 0.88 - noisePenalty - 0.18 * Math.abs(Math.sin(x / 2))));

    case 'stabilityScore':
      return round(Math.max(0, 0.82 - noisePenalty * 0.7 + 0.1 * Math.cos(x + normalized)));

    case 'costProxy':
      return round(Math.max(0, 0.35 + 0.32 * Math.sin(x * 1.4) - noisePenalty * 0.3));

    default:
      return round(Math.max(0, 0.5 + 0.2 * Math.sin(x) - noisePenalty * 0.2));
  }
}

function buildRunResult(config) {
  const steps = clamp(Number(config.sweepSteps || 12), 2, 200);
  const start = Number(config.sweepStart || 0);
  const end = Number(config.sweepEnd || 1);
  const delta = steps <= 1 ? 0 : (end - start) / (steps - 1);

  const points = Array.from({ length: steps }, (_, index) => {
    const x = start + delta * index;
    const normalized = steps <= 1 ? 0 : index / (steps - 1);

    const current = generateMetric(config.metric, x, normalized, config.noiseProfile);
    const ideal = generateMetric(config.metric, x, normalized, 'ideal');

    return {
      step: index + 1,
      x: round(x),
      score: current,
      ideal,
      deltaFromIdeal: round(ideal - current),
    };
  });

  const bestPoint = points.reduce((best, point) => {
    if (!best) return point;
    return point.score > best.score ? point : best;
  }, null);

  const distribution = ['000', '001', '010', '011', '100', '101', '110', '111']
    .slice(0, 6)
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
      noisePenalty:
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

const builtInStudies = simulationProfiles.starterStudies;
const customStudies = safeReadCustomStudies();
const allStudies = [...builtInStudies, ...customStudies];
const initialStudy = allStudies[0];

const useSimulationLabStore = create((set, get) => ({
  simulators: simulationProfiles.simulators,
  noiseProfiles: simulationProfiles.noiseProfiles,
  visualizations: simulationProfiles.visualizations,
  studyModes: simulationProfiles.studyModes,
  metricOptions: simulationProfiles.metricOptions,

  builtInStudies,
  customStudies,
  studies: allStudies,

  selectedStudyId: initialStudy?.id || null,
  selectedStudy: initialStudy || null,
  searchQuery: '',
  activeCategory: 'All',

  config: initialStudy
    ? {
        simulator: initialStudy.simulator,
        noiseProfile: initialStudy.noiseProfile,
        studyMode: initialStudy.studyMode,
        metric: initialStudy.metric,
        shots: initialStudy.shots,
        sweepStart: initialStudy.sweepStart,
        sweepEnd: initialStudy.sweepEnd,
        sweepSteps: initialStudy.sweepSteps,
        visualization: initialStudy.visualization,
      }
    : {
        simulator: 'statevector',
        noiseProfile: 'ideal',
        studyMode: 'single-run',
        metric: 'successProbability',
        shots: 1024,
        sweepStart: 0,
        sweepEnd: 1,
        sweepSteps: 12,
        visualization: 'distribution',
      },

  latestRun: null,
  recentRuns: [],

  customStudyDraft: {
    name: '',
    category: 'Custom',
    description: '',
    simulator: 'statevector',
    noiseProfile: 'ideal',
    studyMode: 'single-run',
    metric: 'successProbability',
    shots: 1024,
    sweepStart: 0,
    sweepEnd: 6.2832,
    sweepSteps: 16,
    visualization: 'distribution',
    tags: '',
  },

  selectStudy(studyId) {
    const study = get().studies.find((item) => item.id === studyId);
    if (!study) return;

    set({
      selectedStudyId: study.id,
      selectedStudy: study,
      config: {
        simulator: study.simulator,
        noiseProfile: study.noiseProfile,
        studyMode: study.studyMode,
        metric: study.metric,
        shots: study.shots,
        sweepStart: study.sweepStart,
        sweepEnd: study.sweepEnd,
        sweepSteps: study.sweepSteps,
        visualization: study.visualization,
      },
    });
  },

  setSearchQuery(query) {
    set({ searchQuery: query });
  },

  setActiveCategory(category) {
    set({ activeCategory: category });
  },

  updateConfig(patch) {
    set((state) => ({
      config: {
        ...state.config,
        ...patch,
      },
    }));
  },

  updateCustomStudyDraft(patch) {
    set((state) => ({
      customStudyDraft: {
        ...state.customStudyDraft,
        ...patch,
      },
    }));
  },

  resetCustomStudyDraft() {
    set({
      customStudyDraft: {
        name: '',
        category: 'Custom',
        description: '',
        simulator: 'statevector',
        noiseProfile: 'ideal',
        studyMode: 'single-run',
        metric: 'successProbability',
        shots: 1024,
        sweepStart: 0,
        sweepEnd: 6.2832,
        sweepSteps: 16,
        visualization: 'distribution',
        tags: '',
      },
    });
  },

  saveCustomStudy() {
    const { customStudyDraft, customStudies, builtInStudies } = get();
    const name = String(customStudyDraft.name || '').trim();
    if (!name) return { ok: false, error: 'Study name is required.' };

    const study = {
      id: `custom-study-${Date.now()}`,
      name,
      category: customStudyDraft.category || 'Custom',
      description: customStudyDraft.description || 'User-created simulation study.',
      simulator: customStudyDraft.simulator,
      noiseProfile: customStudyDraft.noiseProfile,
      studyMode: customStudyDraft.studyMode,
      metric: customStudyDraft.metric,
      shots: Number(customStudyDraft.shots),
      sweepStart: Number(customStudyDraft.sweepStart),
      sweepEnd: Number(customStudyDraft.sweepEnd),
      sweepSteps: Number(customStudyDraft.sweepSteps),
      visualization: customStudyDraft.visualization,
      tags: String(customStudyDraft.tags || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      isCustom: true,
    };

    const nextCustomStudies = [study, ...customStudies];
    persistCustomStudies(nextCustomStudies);

    const nextAll = [...builtInStudies, ...nextCustomStudies];

    set({
      customStudies: nextCustomStudies,
      studies: nextAll,
      selectedStudyId: study.id,
      selectedStudy: study,
      config: {
        simulator: study.simulator,
        noiseProfile: study.noiseProfile,
        studyMode: study.studyMode,
        metric: study.metric,
        shots: study.shots,
        sweepStart: study.sweepStart,
        sweepEnd: study.sweepEnd,
        sweepSteps: study.sweepSteps,
        visualization: study.visualization,
      },
    });

    get().resetCustomStudyDraft();
    return { ok: true, study };
  },

  runStudy() {
    const { selectedStudy, config, recentRuns } = get();
    const result = buildRunResult(config);

    const run = {
      id: `sim-run-${Date.now()}`,
      studyId: selectedStudy?.id || 'custom-run',
      studyName: selectedStudy?.name || 'Custom Simulation',
      createdAt: Date.now(),
      config: { ...config },
      ...result,
    };

    set({
      latestRun: run,
      recentRuns: [run, ...recentRuns].slice(0, 12),
    });
  },
}));

export default useSimulationLabStore;