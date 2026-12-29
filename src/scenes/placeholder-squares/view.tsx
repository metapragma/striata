import { DrawingBoxes } from "../../stage/Drawing";
import type { SquaresModel } from "./math";
import { tones } from "./symbols";

/** The cells. */
export function View({ model }: { readonly model: SquaresModel }) {
  return <DrawingBoxes drawing={model.drawing} tall={model.tall} tones={tones} />;
}
