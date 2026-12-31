import { DrawingPage } from "../../stage/Drawing";
import type { ColumnsModel } from "./math";
import { tones } from "./symbols";

/** The columns with their values, the count, and the click areas. */
export function Overlay({ model }: { readonly model: ColumnsModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
