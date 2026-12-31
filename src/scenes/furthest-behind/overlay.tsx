import { DrawingPage } from "../../stage/Drawing";
import type { FairModel } from "./math";
import { tones } from "./symbols";

/** One bar of counted time for each job, and the areas for a click. */
export function Overlay({ model }: { readonly model: FairModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
