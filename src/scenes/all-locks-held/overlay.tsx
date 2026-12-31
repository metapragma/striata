import { DrawingPage } from "../../stage/Drawing";
import type { LockModel } from "./math";
import { tones } from "./symbols";

/** The rows with the locks and the steps, the lines through all locks of a person, and the areas for a click. */
export function Overlay({ model }: { readonly model: LockModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
