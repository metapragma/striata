import { DrawingPage } from "../../stage/Drawing";
import type { FirstModel } from "./math";
import { tones } from "./symbols";

/** The rows with the waiting and the work of each job, the times, and the areas for a click. */
export function Overlay({ model }: { readonly model: FirstModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
