import { DrawingPage } from "../../stage/Drawing";
import type { SplitModel } from "./math";
import { tones } from "./symbols";

/** The machines, what a side says, and the areas for a click. */
export function Overlay({ model }: { readonly model: SplitModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
