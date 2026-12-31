import { DrawingPage } from "../../stage/Drawing";
import type { LogFirstModel } from "./math";
import { tones } from "./symbols";

/** The memory, the disk, the page and its note, and the areas for a click. */
export function Overlay({ model }: { readonly model: LogFirstModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
