import { DrawingPage } from "../../stage/Drawing";
import type { MovesModel } from "./math";
import { tones } from "./symbols";

/** The functions with their lines, the switches, the table of the systems, and the areas for a click. */
export function Overlay({ model }: { readonly model: MovesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
