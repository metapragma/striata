import { DrawingPage } from "../../stage/Drawing";
import type { SameModel } from "./math";
import { tones } from "./symbols";

/** The rows, the pairs, the text and the click areas. */
export function Overlay({ model }: { readonly model: SameModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
