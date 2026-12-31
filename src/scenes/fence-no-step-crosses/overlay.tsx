import { DrawingPage } from "../../stage/Drawing";
import type { FenceModel } from "./math";
import { tones } from "./symbols";

/** The board, the robot, the hole, the set and the click areas. */
export function Overlay({ model }: { readonly model: FenceModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
