import { DrawingPage } from "../../stage/Drawing";
import type { DisksModel } from "./math";
import { tones } from "./symbols";

/** One row of bits for each disk, and the number of 1s below each column. */
export function Overlay({ model }: { readonly model: DisksModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
