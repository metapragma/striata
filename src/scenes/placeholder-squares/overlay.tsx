import { DrawingPage } from "../../stage/Drawing";
import type { SquaresModel } from "./math";
import { tones } from "./symbols";

/** The side of the square, the text and the click areas. */
export function Overlay({ model }: { readonly model: SquaresModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
