import { DrawingPage } from "../../stage/Drawing";
import type { WhoModel } from "./math";
import { tones } from "./symbols";

/** The machines with their rows, the questions, and the areas for a question of the person. */
export function Overlay({ model }: { readonly model: WhoModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
