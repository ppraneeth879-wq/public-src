import { create } from 'zustand';
import algorithms from '../data/algorithms';

function safeReadArray(key) {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistArray(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage failures
  }
}

function normalizeString(value) {
  return String(value ?? '').toLowerCase();
}

function sortAlgorithms(list, sortBy, sortOrder) {
  const sorted = [...list].sort((a, b) => {
    const aValue = a?.[sortBy];
    const bValue = b?.[sortBy];

    if (typeof aValue === 'string' || typeof bValue === 'string') {
      const result = String(aValue ?? '').localeCompare(String(bValue ?? ''));
      return sortOrder === 'asc' ? result : -result;
    }

    if ((aValue ?? 0) < (bValue ?? 0)) return sortOrder === 'asc' ? -1 : 1;
    if ((aValue ?? 0) > (bValue ?? 0)) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  return sorted;
}

function filterAlgorithms(state) {
  let filtered = [...state.algorithms];
  const query = normalizeString(state.searchQuery).trim();

  if (query) {
    filtered = filtered.filter((algo) => {
      const haystack = [
        algo.name,
        algo.shortDescription,
        algo.longDescription,
        algo.category,
        algo.subcategory,
        algo.author,
        ...(algo.tags || []),
        ...(algo.practicalApplications || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }

  if (state.activeCategory !== 'All') {
    filtered = filtered.filter((algo) => algo.category === state.activeCategory);
  }

  if (state.activeDifficulty !== 'All') {
    filtered = filtered.filter((algo) => algo.difficulty === state.activeDifficulty);
  }

  return sortAlgorithms(filtered, state.sortBy, state.sortOrder);
}

const useAlgorithmStore = create((set, get) => ({
  algorithms: [],
  filteredAlgorithms: [],
  selectedAlgorithm: null,
  searchQuery: '',
  activeCategory: 'All',
  activeDifficulty: 'All',
  sortBy: 'name',
  sortOrder: 'asc',
  viewMode: 'grid',
  favorites: safeReadArray('favorites'),
  recentlyViewed: safeReadArray('recentlyViewed'),
  activeCodeTab: 'qiskit',
  comparisonList: [],
  isComparing: false,
  hasInitialized: false,

  initAlgorithms: () => {
    const state = get();
    if (state.hasInitialized) return;

    const seededAlgorithms = [...algorithms];
    const sorted = sortAlgorithms(seededAlgorithms, state.sortBy, state.sortOrder);

    set({
      algorithms: seededAlgorithms,
      filteredAlgorithms: sorted,
      selectedAlgorithm: sorted[0] || null,
      hasInitialized: true,
    });
  },

  setSearchQuery: (query) => {
    set({ searchQuery: query });
    get().applyFilters();
  },

  setActiveCategory: (category) => {
    set({ activeCategory: category });
    get().applyFilters();
  },

  setActiveDifficulty: (difficulty) => {
    set({ activeDifficulty: difficulty });
    get().applyFilters();
  },

  setSortBy: (field) => {
    set({ sortBy: field });
    get().applyFilters();
  },

  setSortOrder: (order) => {
    set({ sortOrder: order });
    get().applyFilters();
  },

  setViewMode: (mode) => set(() => ({ viewMode: mode })),

  selectAlgorithm: (id) =>
    set((state) => {
      const selected = state.algorithms.find((algo) => algo.id === id) || null;
      if (!selected) return {};

      const recentlyViewed = [id, ...state.recentlyViewed.filter((algoId) => algoId !== id)].slice(0, 10);
      persistArray('recentlyViewed', recentlyViewed);

      const codeTabs = Object.keys(selected.codeExamples || {});
      const nextCodeTab = codeTabs.includes(state.activeCodeTab)
        ? state.activeCodeTab
        : codeTabs[0] || 'qiskit';

      return {
        selectedAlgorithm: selected,
        recentlyViewed,
        activeCodeTab: nextCodeTab,
      };
    }),

  clearSelection: () => set(() => ({ selectedAlgorithm: null })),

  toggleFavorite: (id) =>
    set((state) => {
      const favorites = state.favorites.includes(id)
        ? state.favorites.filter((favId) => favId !== id)
        : [...state.favorites, id];

      persistArray('favorites', favorites);
      return { favorites };
    }),

  setActiveCodeTab: (tab) => set(() => ({ activeCodeTab: tab })),

  addToComparison: (id) =>
    set((state) => {
      if (state.comparisonList.includes(id)) return {};
      if (state.comparisonList.length >= 3) return {};
      return { comparisonList: [...state.comparisonList, id] };
    }),

  removeFromComparison: (id) =>
    set((state) => ({
      comparisonList: state.comparisonList.filter((algoId) => algoId !== id),
    })),

  toggleComparison: () =>
    set((state) => ({ isComparing: !state.isComparing })),

  clearComparison: () => set(() => ({ comparisonList: [] })),

  applyFilters: () =>
    set((state) => {
      const filteredAlgorithms = filterAlgorithms(state);

      let selectedAlgorithm = state.selectedAlgorithm;
      if (selectedAlgorithm) {
        const visible = filteredAlgorithms.find((algo) => algo.id === selectedAlgorithm.id);
        if (!visible) selectedAlgorithm = filteredAlgorithms[0] || null;
      } else {
        selectedAlgorithm = filteredAlgorithms[0] || null;
      }

      const availableTabs = Object.keys(selectedAlgorithm?.codeExamples || {});
      const activeCodeTab = availableTabs.includes(state.activeCodeTab)
        ? state.activeCodeTab
        : availableTabs[0] || 'qiskit';

      return {
        filteredAlgorithms,
        selectedAlgorithm,
        activeCodeTab,
      };
    }),
}));

export default useAlgorithmStore;