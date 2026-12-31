import { DrawingPage } from "../../stage/Drawing";
import type { LevelModel } from "./math";
import { tones } from "./symbols";

/** The two looks of Ada, the shop, the wall between them, and the areas for a click. */
export function Overlay({ model }: { readonly model: LevelModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
