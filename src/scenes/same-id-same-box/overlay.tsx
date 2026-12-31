import { DrawingPage } from "../../stage/Drawing";
import type { BoxModel } from "./math";
import { tones } from "./symbols";

/** The two tables, the boxes between them, the lines, and the rules to choose. */
export function Overlay({ model }: { readonly model: BoxModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
