import { DrawingPage } from "../../stage/Drawing";
import type { FilterModel } from "./math";
import { tones } from "./symbols";

/** A row of cells. The numbers of each name stand over the cells that they fill. */
export function Overlay({ model }: { readonly model: FilterModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
