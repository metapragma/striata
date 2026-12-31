import { DrawingPage } from "../../stage/Drawing";
import type { LoopModel } from "./math";
import { tones } from "./symbols";

/** The boxes as bars over time, the numbers of the table, the count, and the areas for a click. */
export function Overlay({ model }: { readonly model: LoopModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
