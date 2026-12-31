import { DrawingPage } from "../../stage/Drawing";
import type { StopModel } from "./math";
import { tones } from "./symbols";

/** The rows with the time of each program and of the kernel, the rings of the timer, and the areas for a click. */
export function Overlay({ model }: { readonly model: StopModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
