import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Formula } from "../ui/Formula";

interface PictureFormulaProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/** The formula of the moment on the picture, for a scene with the stage option `formula: "picture"`. */
export function PictureFormula({ scene, store }: PictureFormulaProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  return (
    <div className="picture-formula">
      <Formula tex={scene.frame(t, overrides).formula} />
    </div>
  );
}
