import { DrawingPage } from "../../stage/Drawing";
import type { PlugModel } from "./math";
import { tones } from "./symbols";

/** The shell and its copies, the screen and the file, and the areas for a click. */
export function Overlay({ model }: { readonly model: PlugModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
