import { useTokens } from "../../design/tokens";
import { Boxes } from "../../stage/Boxes";
import { Camera } from "../../stage/Camera";
import type { Model } from "./math";
import { tones } from "./symbols";

/** Draws the 3D part of the model: the camera, and boxes for the grid, the posts and the marks. */
export function View({ model }: { readonly model: Model }) {
  const { color } = useTokens();
  return (
    <>
      <Camera pose={model.camera} />
      <Boxes
        items={model.boxes.map((box) => ({
          center: box.center,
          size: box.size,
          color: color[tones[box.tone]],
          fade: box.fade,
          clear: box.clear,
          ...(box.toward === undefined ? {} : { fadeTo: color[tones[box.toward]] }),
        }))}
      />
    </>
  );
}
