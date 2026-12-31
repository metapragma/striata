import { DrawingPage } from "../../stage/Drawing";
import type { FreeModel } from "./math";
import { tones } from "./symbols";

/** The programs with their boxes in memory, and the areas for a click. */
export function Overlay({ model }: { readonly model: FreeModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
