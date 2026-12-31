import { DrawingPage } from "../../stage/Drawing";
import type { WalkModel } from "./math";
import { tones } from "./symbols";

/** The two lists, the memory, the lines, and the choices of the person. */
export function Overlay({ model }: { readonly model: WalkModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
