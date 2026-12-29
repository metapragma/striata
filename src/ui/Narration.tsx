import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Caption } from "./Caption";
import { Formula } from "./Formula";

interface NarrationProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * The name of the current step, its words, and its formula. A caption or a
 * formula that is in the picture shows here only on a phone. The style decides
 * that.
 */
export function Narration({ scene, store }: NarrationProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const playing = usePlayer(store, (player) => player.playing);
  const frame = scene.frame(t, overrides);
  const title = scene.steps[frame.stepIndex]?.title ?? null;
  const { caption, formula } = scene.stage;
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
      <p
        className={`caption${caption === "picture" ? " phone-only" : ""}`}
        data-testid="caption"
        aria-live="polite"
        aria-atomic="true"
      >
        <Caption frame={frame} playing={playing} />
      </p>
      <div className={formula === "picture" ? "phone-only" : undefined}>
        <Formula tex={frame.formula} />
      </div>
    </section>
  );
}
