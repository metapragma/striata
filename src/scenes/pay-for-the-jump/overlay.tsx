import { DrawingPage } from "../../stage/Drawing";
import type { JumpModel } from "./math";
import { tones } from "./symbols";

/** The blocks on the disk, the jumps, the bars of the time, and the areas for a cut. */
export function Overlay({ model }: { readonly model: JumpModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
