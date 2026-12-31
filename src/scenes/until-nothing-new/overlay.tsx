import { DrawingPage } from "../../stage/Drawing";
import type { ReachModel } from "./math";
import { tones } from "./symbols";

/** The list of cities, the table of flights, the lines between them, and the click areas. */
export function Overlay({ model }: { readonly model: ReachModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
