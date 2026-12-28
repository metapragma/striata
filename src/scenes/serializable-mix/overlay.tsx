import { DrawingPage } from "../../stage/Drawing";
import type { MixModel } from "./math";
import { tones } from "./symbols";

/** The two grooves, the steps in them, the prices, and the areas for a swap. */
export function Overlay({ model }: { readonly model: MixModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
