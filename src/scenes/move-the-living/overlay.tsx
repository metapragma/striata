import { DrawingPage } from "../../stage/Drawing";
import type { MovesModel } from "./math";
import { tones } from "./symbols";

/** The pages of the SSD, and the pages for twelve new words. */
export function Overlay({ model }: { readonly model: MovesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
