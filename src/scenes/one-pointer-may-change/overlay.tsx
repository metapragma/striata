import { DrawingPage } from "../../stage/Drawing";
import type { PointerModel } from "./math";
import { tones } from "./symbols";

/** The code, the pointers with their notes, the boxes, and the areas for a click. */
export function Overlay({ model }: { readonly model: PointerModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
