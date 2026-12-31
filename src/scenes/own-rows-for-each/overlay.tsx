import { DrawingPage } from "../../stage/Drawing";
import type { WindowModel } from "./math";
import { tones } from "./symbols";

/** The table, and beside each row the numbers of its own set and their value. */
export function Overlay({ model }: { readonly model: WindowModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
