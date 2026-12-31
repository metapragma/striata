import { DrawingPage } from "../../stage/Drawing";
import type { SwitchModel } from "./math";
import { tones } from "./symbols";

/** The CPU, the piles with their notes, and the areas for a click. */
export function Overlay({ model }: { readonly model: SwitchModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
