import type { Scene } from "./types";

/**
 * The list of all scenes. The app shows this list without loading any scene
 * code, and loads the code of one scene when the person opens it.
 *
 * To add a scene: make its folder, then add one entry here.
 */
export interface SceneEntry {
  /** Stable. Used in links and in saved progress. Must equal the id in the scene's definition. */
  readonly id: string;
  readonly title: string;
  readonly load: () => Promise<Scene>;
}

export const manifest: readonly SceneEntry[] = [
  {
    id: "btree-split",
    title: "B-tree: cut the full page",
    load: () => import("./btree-split/scene").then((module) => module.scene),
  },
  {
    id: "join-look-up",
    title: "Join: look it up",
    load: () => import("./join-look-up/scene").then((module) => module.scene),
  },
  {
    id: "serializable-mix",
    title: "Serializability: slide it apart",
    load: () => import("./serializable-mix/scene").then((module) => module.scene),
  },
  {
    id: "write-it-once",
    title: "Normalization: write it once",
    load: () => import("./write-it-once/scene").then((module) => module.scene),
  },
  {
    id: "cut-and-join",
    title: "Normalization: cut and join",
    load: () => import("./cut-and-join/scene").then((module) => module.scene),
  },
  {
    id: "when-to-cut",
    title: "Normalization: when to cut",
    load: () => import("./when-to-cut/scene").then((module) => module.scene),
  },
  {
    id: "price-of-a-cut",
    title: "Normalization: the price of a cut",
    load: () => import("./price-of-a-cut/scene").then((module) => module.scene),
  },
  {
    id: "placeholder-rotation",
    title: "Placeholder: rotate a vector",
    load: () => import("./placeholder-rotation/scene").then((module) => module.scene),
  },
  {
    id: "placeholder-squares",
    title: "Placeholder: odd numbers make a square",
    load: () => import("./placeholder-squares/scene").then((module) => module.scene),
  },
];

export function findEntry(id: string): SceneEntry | undefined {
  return manifest.find((entry) => entry.id === id);
}

/** Loads the code of a scene and checks that it is the scene that the manifest names. */
export async function loadScene(entry: SceneEntry): Promise<Scene> {
  const scene = await entry.load();
  if (scene.id !== entry.id || scene.title !== entry.title) {
    throw new Error(
      `The manifest entry "${entry.id}" ("${entry.title}") does not match its scene "${scene.id}" ("${scene.title}").`,
    );
  }
  return scene;
}
