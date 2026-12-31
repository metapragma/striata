import { DrawingPage } from "../../stage/Drawing";
import type { PathModel } from "./math";
import { tones } from "./symbols";

/** The start, the blocks with their lines, and the areas for a click. */
export function Overlay({ model }: { readonly model: PathModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
