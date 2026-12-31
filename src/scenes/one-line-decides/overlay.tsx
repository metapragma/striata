import { DrawingPage } from "../../stage/Drawing";
import type { OneLineModel } from "./math";
import { tones } from "./symbols";

/** The log, the pages, the results, and the areas for a click. */
export function Overlay({ model }: { readonly model: OneLineModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
