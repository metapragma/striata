import { DrawingPage } from "../../stage/Drawing";
import type { FlashModel } from "./math";
import { tones } from "./symbols";

/** The pages of the flash, the map with its lines, and the areas for a click. */
export function Overlay({ model }: { readonly model: FlashModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
