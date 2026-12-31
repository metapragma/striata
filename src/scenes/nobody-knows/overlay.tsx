import { DrawingPage } from "../../stage/Drawing";
import type { NobodyModel } from "./math";
import { tones } from "./symbols";

/** The machines, the pasts of the desk, the time line, and the areas for a click. */
export function Overlay({ model }: { readonly model: NobodyModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
