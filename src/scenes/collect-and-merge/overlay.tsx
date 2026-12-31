import { DrawingPage } from "../../stage/Drawing";
import type { CollectModel } from "./math";
import { tones } from "./symbols";

/** Each row stands at its number. The top line is the memory, and each line below it is a sorted run. */
export function Overlay({ model }: { readonly model: CollectModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
