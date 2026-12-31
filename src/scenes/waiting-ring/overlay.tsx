import { DrawingPage } from "../../stage/Drawing";
import type { WaitModel } from "./math";
import { tones } from "./symbols";

/** The things, the people between them with their two arms, the levels, and the areas for a click. */
export function Overlay({ model }: { readonly model: WaitModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
