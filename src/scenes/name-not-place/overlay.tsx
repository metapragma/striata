import { DrawingPage } from "../../stage/Drawing";
import type { PointerModel } from "./math";
import { tones } from "./symbols";

/** A table between two indexes by name: the left one stores the page of a row, the right one its id. */
export function Overlay({ model }: { readonly model: PointerModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
