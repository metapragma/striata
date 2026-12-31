import { DrawingPage } from "../../stage/Drawing";
import type { RestModel } from "./math";
import { tones } from "./symbols";

/** The code, the records with their places, the lines between them, and the click areas. */
export function Overlay({ model }: { readonly model: RestModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
