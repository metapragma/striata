import { browserStore, type KeyValueStore } from "./storage";

/** How far the person is in a scene. */
export interface Progress {
  /** Seconds from the start of the scene's timeline. */
  readonly t: number;
}

export interface ProgressStore {
  load(sceneId: string): Promise<Progress | null>;
  save(sceneId: string, progress: Progress): Promise<void>;
}

export function createProgressStore(store: KeyValueStore): ProgressStore {
  const keyOf = (sceneId: string): string => `progress:${sceneId}`;
  return {
    async load(sceneId) {
      const text = await store.get(keyOf(sceneId));
      return text === null ? null : parseProgress(text);
    },
    async save(sceneId, progress) {
      await store.set(keyOf(sceneId), JSON.stringify({ t: progress.t }));
    },
  };
}

/** Saved text can be old or damaged, so nothing in it is trusted. */
export function parseProgress(text: string): Progress | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || !("t" in value)) {
    return null;
  }
  const { t } = value;
  return typeof t === "number" && Number.isFinite(t) && t >= 0 ? { t } : null;
}

let shared: ProgressStore | null = null;

/** The progress store of the app. The version in the prefix allows a later change of format. */
export function progressStore(): ProgressStore {
  shared ??= createProgressStore(browserStore("striata:v1:"));
  return shared;
}
