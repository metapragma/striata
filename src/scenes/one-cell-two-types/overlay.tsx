import { DrawingPage } from "../../stage/Drawing";
import type { CellModel } from "./math";
import { tones } from "./symbols";

/** The code, the types and the lists of its lines, and the click areas. */
export function Overlay({ model }: { readonly model: CellModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
