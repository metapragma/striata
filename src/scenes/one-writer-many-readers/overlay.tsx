import { DrawingPage } from "../../stage/Drawing";
import type { CopiesModel } from "./math";
import { tones } from "./symbols";

/** One row for each CPU, one column for each step, and the areas for a click. */
export function Overlay({ model }: { readonly model: CopiesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
