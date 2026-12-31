import { DrawingPage } from "../../stage/Drawing";
import type { EndModel } from "./math";
import { tones } from "./symbols";

/** Terms in rows, with the steps between them. Each step goes down to the next row. */
export function Overlay({ model }: { readonly model: EndModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
