import { DrawingPage } from "../../stage/Drawing";
import type { JoinModel } from "./math";
import { tones } from "./symbols";

/** The rows, the lines, the text and the click areas. */
export function Overlay({ model }: { readonly model: JoinModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
