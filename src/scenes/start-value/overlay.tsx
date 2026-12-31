import { DrawingPage } from "../../stage/Drawing";
import type { StartModel } from "./math";
import { tones } from "./symbols";

/** One row of cells, the two people at their next cell, and the areas for a click. */
export function Overlay({ model }: { readonly model: StartModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
