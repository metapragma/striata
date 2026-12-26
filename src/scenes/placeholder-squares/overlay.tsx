import { DrawingPage } from "../../stage/Drawing";
import type { SquaresModel } from "./math";
import { tones } from "./symbols";

/** The lines, the text and the click areas. */
export function Overlay({ model }: { readonly model: SquaresModel }) {
  return <DrawingPage drawing={model.drawing} tones={tones} />;
}
