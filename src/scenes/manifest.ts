import type { Scene, SceneListing } from "./types";

/**
 * The list of all scenes. The app shows this list without loading any scene
 * code, and loads the code of one scene when the person opens it.
 *
 * Do not add a scene here. Each folder with a `listing.ts` and a `scene.ts` is in
 * the list by itself. A test finds a folder without one of the two files.
 */
export interface SceneEntry extends SceneListing {
  readonly load: () => Promise<Scene>;
}

const listings = import.meta.glob<SceneListing>("./*/listing.ts", {
  import: "listing",
  eager: true,
});
const scenes = import.meta.glob<Scene>("./*/scene.ts", { import: "scene" });

/** From the smallest place to the largest. At the same place, the id decides. */
export function inOrder(a: SceneListing, b: SceneListing): number {
  return a.place - b.place || (a.id < b.id ? -1 : 1);
}

export const manifest: readonly SceneEntry[] = Object.entries(listings)
  .flatMap(([path, listing]) => {
    const load = scenes[path.replace("listing.ts", "scene.ts")];
    return load === undefined ? [] : [{ ...listing, load }];
  })
  .sort(inOrder);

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
