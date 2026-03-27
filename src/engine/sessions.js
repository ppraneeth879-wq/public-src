const SESSION_STORAGE_KEY = 'quanta.vs.sessions.v1';
const LAST_SESSION_KEY = 'quanta.vs.lastSessionId';

function safeJSONParse(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function getStorage() {
  if (typeof window === 'undefined') return null;
  return window.localStorage;
}

function toSessionName(name, title) {
  const trimmed = String(name || '').trim();
  if (trimmed) return trimmed;
  const fallback = String(title || '').trim();
  return fallback || 'Untitled session';
}

export function readSessions() {
  const storage = getStorage();
  if (!storage) return [];
  const parsed = safeJSONParse(storage.getItem(SESSION_STORAGE_KEY) || '[]', []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((entry) => entry && typeof entry === 'object' && entry.id)
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export function writeSessions(sessions) {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(sessions));
  } catch (error) {
    console.error('Unable to persist sessions to local storage.', error);
    throw new Error('Unable to save session to browser storage.');
  }
}

export function saveSessionSnapshot(snapshot, options = {}) {
  const nowIso = new Date().toISOString();
  const sessions = readSessions();
  const requestedId = options.id || null;
  const resolvedName = toSessionName(options.name, snapshot?.title);

  if (requestedId) {
    const existing = sessions.find((entry) => entry.id === requestedId);
    if (!existing) {
      // If the requested session no longer exists, create a new one instead of failing silently.
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const session = {
        id,
        name: resolvedName,
        createdAt: nowIso,
        updatedAt: nowIso,
        ...snapshot,
      };
      const next = [session, ...sessions];
      writeSessions(next);
      setLastSessionId(id);
      return session;
    }

    const next = sessions.map((entry) => {
      if (entry.id !== requestedId) return entry;
      return {
        ...entry,
        ...snapshot,
        name: resolvedName,
        updatedAt: nowIso,
      };
    });
    writeSessions(next);
    setLastSessionId(requestedId);
    return next.find((entry) => entry.id === requestedId) || null;
  }

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const session = {
    id,
    name: resolvedName,
    createdAt: nowIso,
    updatedAt: nowIso,
    ...snapshot,
  };
  const next = [session, ...sessions];
  writeSessions(next);
  setLastSessionId(id);
  return session;
}

export function deleteSessionById(id) {
  const sessions = readSessions();
  const next = sessions.filter((entry) => entry.id !== id);
  writeSessions(next);
  const last = getLastSessionId();
  if (last === id) {
    clearLastSessionId();
  }
  return next;
}

export function getSessionById(id) {
  return readSessions().find((entry) => entry.id === id) || null;
}

export function setLastSessionId(id) {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(LAST_SESSION_KEY, id);
}

export function getLastSessionId() {
  const storage = getStorage();
  if (!storage) return null;
  return storage.getItem(LAST_SESSION_KEY);
}

export function clearLastSessionId() {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(LAST_SESSION_KEY);
}
