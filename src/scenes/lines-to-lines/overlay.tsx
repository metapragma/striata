import { DrawingPage } from "../../stage/Drawing";
import type { LinesModel } from "./math";
import { tones } from "./symbols";

/** The two modules, their hidden states with the lines, and the click areas. */
export function Overlay({ model }: { readonly model: LinesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
