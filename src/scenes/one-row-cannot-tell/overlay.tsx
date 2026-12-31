import { DrawingPage } from "../../stage/Drawing";
import type { NeverModel } from "./math";
import { tones } from "./symbols";

/** The rows, the text and the click areas. */
export function Overlay({ model }: { readonly model: NeverModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
