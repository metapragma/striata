import { DrawingPage } from "../../stage/Drawing";
import type { SpinModel } from "./math";
import { tones } from "./symbols";

/** One row for each CPU, or for each way to wait, and the areas for a click. */
export function Overlay({ model }: { readonly model: SpinModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
