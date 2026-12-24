import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Formula } from "./Formula";

interface NarrationProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * The name of the current step, its words, and its formula. A formula that is
 * in the picture shows here only on a narrow window. The style decides that.
 */
export function Narration({ scene, store }: NarrationProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const frame = scene.frame(t, overrides);
  const title = scene.steps[frame.stepIndex]?.title ?? null;
  return (
    <section
      className="narration"
      aria-label="Explanation"
      data-testid="narration"
      // The state that the page shows. The stage reports the state that it has drawn.
      data-stamp={stampOf(t, overrides)}
    >
      <p className="step-name">
        Step {frame.stepIndex + 1} of {scene.steps.length}
        {title !== null && `: ${title}`}
      </p>
      <p className="caption" data-testid="caption">
        {frame.caption}
      </p>
      <div className={scene.stage.formula === "picture" ? "narrow-formula" : undefined}>
        <Formula tex={frame.formula} />
      </div>
    </section>
  );
}
