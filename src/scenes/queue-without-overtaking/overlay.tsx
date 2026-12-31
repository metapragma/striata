import { DrawingPage } from "../../stage/Drawing";
import type { QueueModel } from "./math";
import { tones } from "./symbols";

/** One row for each person over time, and the areas for a click. */
export function Overlay({ model }: { readonly model: QueueModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
