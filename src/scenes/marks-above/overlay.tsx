import { DrawingPage } from "../../stage/Drawing";
import type { MarksModel } from "./math";
import { tones } from "./symbols";

/** The boxes in boxes, the marks and the locks of the two people, and the areas for a click. */
export function Overlay({ model }: { readonly model: MarksModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
