import type { SceneListing } from "../scenes/types";
import type { Progress } from "../storage/progress";
import { formatLength } from "../ui/format";
import { sceneHref } from "./link";

interface SceneCardProps {
  readonly scene: SceneListing;
  /** What the person did with the scene, if this is known. */
  readonly progress?: Progress | undefined;
}

/**
 * A scene in a list: its title, its question, and its length or what is left of it.
 * A click on each part of it opens the scene.
 */
export function SceneCard({ scene, progress }: SceneCardProps) {
  return (
    <div className="scene-card" data-seen={progress?.seen === true ? "" : undefined}>
      <a href={sceneHref(scene.id)} data-scene-id={scene.id}>
        {scene.title}
      </a>
      <span className="muted">{lengthOf(scene, progress)}</span>
      <p>{scene.question}</p>
    </div>
  );
}

function lengthOf({ seconds }: SceneListing, progress: Progress | undefined): string {
  if (progress === undefined) {
    return formatLength(seconds);
  }
  return progress.seen ? "seen" : `${formatLength(seconds - progress.t)} left`;
}
