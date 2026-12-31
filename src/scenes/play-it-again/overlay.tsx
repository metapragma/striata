import { DrawingPage } from "../../stage/Drawing";
import type { PlayModel } from "./math";
import { tones } from "./symbols";

/** The log, the prices beside it, the results, and the areas for a click. */
export function Overlay({ model }: { readonly model: PlayModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
