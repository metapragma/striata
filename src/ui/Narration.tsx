import { stampOf } from "../player/stamp";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Formula } from "./Formula";

interface NarrationProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/** The words and the formula of the current step. */
export function Narration({ scene, store }: NarrationProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const frame = scene.frame(t, overrides);
  return (
    <section
      className="narration"
      aria-label="Explanation"
      data-testid="narration"
      // The state that the page shows. The stage reports the state that it has drawn.
      data-stamp={stampOf(t, overrides)}
    >
      <p className="caption" data-testid="caption">
        {frame.caption}
      </p>
      <Formula tex={frame.formula} />
    </section>
  );
}
