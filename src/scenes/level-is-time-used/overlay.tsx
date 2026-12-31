import { DrawingPage } from "../../stage/Drawing";
import type { LevelModel } from "./math";
import { tones } from "./symbols";

/** The levels, the time that each job used, its state, and the areas for a click. */
export function Overlay({ model }: { readonly model: LevelModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
