import { DrawingPage } from "../../stage/Drawing";
import type { GapsModel } from "./math";
import { tones } from "./symbols";

/** The code, the two types with their rows, the lines between them, and the click areas. */
export function Overlay({ model }: { readonly model: GapsModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
