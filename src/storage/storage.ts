/**
 * All saved data goes through this interface. It is asynchronous on purpose:
 * a server can replace the browser storage later, and the callers stay the same.
 */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Keeps data only as long as the page is open. Used in tests and as a fallback. */
export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => {
      data.set(key, value);
    },
    remove: async (key) => {
      data.delete(key);
    },
  };
}

/**
 * Keeps data in the browser's local storage. If the browser does not allow
 * that (private mode, full storage), reads give null and writes do nothing.
 */
export function browserStore(prefix: string): KeyValueStore {
  return {
    get: async (key) => {
      try {
        return globalThis.localStorage.getItem(prefix + key);
      } catch {
        return null;
      }
    },
    set: async (key, value) => {
      try {
        globalThis.localStorage.setItem(prefix + key, value);
      } catch {
        // Saved progress is a convenience. The app works without it.
      }
    },
    remove: async (key) => {
      try {
        globalThis.localStorage.removeItem(prefix + key);
      } catch {
        // See above.
      }
    },
  };
}
