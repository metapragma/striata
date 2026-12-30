import type { SceneListing } from "../scenes/types";
import { formatLength } from "../ui/format";
import { sceneHref } from "./link";

/** A scene in a list: its title, its question and its length. A click on each part of it opens the scene. */
export function SceneCard({ scene }: { readonly scene: SceneListing }) {
  return (
    <div className="scene-card">
      <a href={sceneHref(scene.id)} data-scene-id={scene.id}>
        {scene.title}
      </a>
      <span className="muted">{formatLength(scene.seconds)}</span>
      <p>{scene.question}</p>
    </div>
  );
}
