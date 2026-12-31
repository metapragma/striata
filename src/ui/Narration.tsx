import type { ReactNode } from "react";
import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Caption } from "./Caption";
import { Formula } from "./Formula";

interface NarrationProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
  /**
   * Links that a person needs at the first and at the last moment of the scene. They
   * show in place of the name of the step, but only in a small window: a large one has
   * them beside the title and beside the list of steps.
   */
  readonly before?: ReactNode;
  readonly after?: ReactNode;
}

/**
 * The name of the current step, its words, and its formula. A caption or a
 * formula that is in the picture shows here only on a phone. The style decides
 * that.
 */
export function Narration({ scene, store, before, after }: NarrationProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const playing = usePlayer(store, (player) => player.playing);
  const frame = scene.frame(t, overrides);
  const title = scene.steps[frame.stepIndex]?.title ?? null;
  const { caption, formula } = scene.stage;
  const links = t === 0 ? before : t >= scene.duration && after;
  return (
    <section
      className="narration"
      aria-label="Explanation"
      data-testid="narration"
      // The state that the page shows. The stage reports the state that it has drawn.
      data-stamp={stampOf(t, overrides)}
    >
      <p className="step-name">
        {links}
        <span>
          Step {frame.stepIndex + 1} of {scene.steps.length}
          {title !== null && `: ${title}`}
        </span>
      </p>
      <p
        className={`caption${caption === "picture" ? " phone-only" : ""}`}
        data-testid="caption"
        aria-live="polite"
        aria-atomic="true"
      >
        <Caption frame={frame} playing={playing} />
      </p>
      {scene.formulas && (
        <div className={`words-formula${formula === "picture" ? " phone-only" : ""}`}>
          <Formula tex={frame.formula} />
        </div>
      )}
    </section>
  );
}
