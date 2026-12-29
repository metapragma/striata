import { useTokens } from "../../design/tokens";
import { Arrow } from "../../stage/Arrow";
import { Stroke } from "../../stage/Stroke";
import type { RotationModel } from "./math";
import { symbols } from "./symbols";

/** Draws the model and nothing else. All positions come from `math.ts`. */
export function View({ model }: { readonly model: RotationModel }) {
  const { color } = useTokens();
  return (
    <>
      <Arrow to={model.original} color={color.muted} behind />
      <Stroke points={model.circle} color={color.muted} dashed />
      <Stroke points={model.path} color={color[symbols.angle]} />
      <Arrow to={model.rotated} color={color[symbols.vector]} />
    </>
  );
}
