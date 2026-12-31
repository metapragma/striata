import { DrawingPage } from "../../stage/Drawing";
import type { SheetModel } from "./math";
import { tones } from "./symbols";

/** A table as one sheet that is cut into blocks, across or down. */
export function Overlay({ model }: { readonly model: SheetModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
