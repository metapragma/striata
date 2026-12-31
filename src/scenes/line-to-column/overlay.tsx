import { DrawingPage } from "../../stage/Drawing";
import type { TeachModel } from "./math";
import { tones } from "./symbols";

/** The two tables, the lines and the rows between them, and the click areas. */
export function Overlay({ model }: { readonly model: TeachModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
