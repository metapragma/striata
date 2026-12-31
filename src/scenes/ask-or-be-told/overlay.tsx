import { DrawingPage } from "../../stage/Drawing";
import type { HoursModel } from "./math";
import { tones } from "./symbols";

/** One hour as two strips, or twelve such hours as rows, and the areas for a click. */
export function Overlay({ model }: { readonly model: HoursModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
