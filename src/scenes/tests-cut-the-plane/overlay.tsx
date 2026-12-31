import { DrawingPage } from "../../stage/Drawing";
import type { CutModel } from "./math";
import { tones } from "./symbols";

/** The runs, the cells, the program and the click areas. */
export function Overlay({ model }: { readonly model: CutModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
