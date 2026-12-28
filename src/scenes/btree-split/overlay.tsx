import { DrawingPage } from "../../stage/Drawing";
import type { SplitModel } from "./math";
import { tones } from "./symbols";

/** The pages, the rows, the signs, the lines, and the click areas. */
export function Overlay({ model }: { readonly model: SplitModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
