import { DrawingPage } from "../../stage/Drawing";
import type { CutModel } from "./math";
import { tones } from "./symbols";

/** The rows, the lines, the text and the click areas. */
export function Overlay({ model }: { readonly model: CutModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
