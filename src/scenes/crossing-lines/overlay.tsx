import { DrawingPage } from "../../stage/Drawing";
import type { IndexModel } from "./math";
import { tones } from "./symbols";

/** The file between its two indexes, the lines, the blocks that a question reads, and the bills. */
export function Overlay({ model }: { readonly model: IndexModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
