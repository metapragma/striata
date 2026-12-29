import { CAPTION, typeset } from "../math/drawing";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { Tag } from "../stage/overlay";
import { Caption } from "../ui/Caption";
import { Formula } from "../ui/Formula";

interface PictureWordsProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * The words of the moment that are on the picture: the caption, the formula, or
 * none of them. The stage options `caption` and `formula` decide that. On a
 * phone, the style hides this part, and `Narration` shows the same words.
 */
export function PictureWords({ scene, store }: PictureWordsProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const playing = usePlayer(store, (player) => player.playing);
  const frame = scene.frame(t, overrides);
  return (
    <>
      {scene.stage.caption === "picture" && (
        <Tag
          label={typeset("caption", CAPTION, frame.caption, "fg", "title", { anchor: "start" })}
          className="picture-caption"
          data-testid="caption"
          aria-live="polite"
          aria-atomic="true"
        >
          <Caption frame={frame} playing={playing} />
        </Tag>
      )}
      {scene.stage.formula === "picture" && (
        <div className="picture-formula">
          <Formula tex={frame.formula} />
        </div>
      )}
    </>
  );
}
