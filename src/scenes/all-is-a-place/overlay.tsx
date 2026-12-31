import { DrawingPage } from "../../stage/Drawing";
import type { CubeModel } from "./math";
import { tones } from "./symbols";

/** A sheet with numbers for each day, and in each direction one more place for the sum of all. */
export function Overlay({ model }: { readonly model: CubeModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
