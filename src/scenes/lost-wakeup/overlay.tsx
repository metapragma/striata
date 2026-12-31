import { DrawingPage } from "../../stage/Drawing";
import type { WakeModel } from "./math";
import { tones } from "./symbols";

/** The table and the bench over time, the way of Ada between them, the moment of Ben, and the areas for a click. */
export function Overlay({ model }: { readonly model: WakeModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
