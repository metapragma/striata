import { DrawingPage } from "../../stage/Drawing";
import type { BakeryModel } from "./math";
import { tones } from "./symbols";

/** The bench, the line, the room with the table, the people, and the areas for a click. */
export function Overlay({ model }: { readonly model: BakeryModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
