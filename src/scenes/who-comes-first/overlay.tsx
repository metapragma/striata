import { DrawingPage } from "../../stage/Drawing";
import type { FirstModel } from "./math";
import { tones } from "./symbols";

/** The three grooves with the steps, the people with their arrows, and the areas for a click. */
export function Overlay({ model }: { readonly model: FirstModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
