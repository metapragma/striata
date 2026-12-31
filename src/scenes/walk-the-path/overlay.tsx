import { DrawingPage } from "../../stage/Drawing";
import type { PathModel } from "./math";
import { tones } from "./symbols";

/** The names of the path with what the disk has read for them, the disk, and the areas for a click. */
export function Overlay({ model }: { readonly model: PathModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
