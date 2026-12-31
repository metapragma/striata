import { DrawingPage } from "../../stage/Drawing";
import type { FinalModel } from "./math";
import { tones } from "./symbols";

/** The lists of the machines, the votes, and the areas for a click. */
export function Overlay({ model }: { readonly model: FinalModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
