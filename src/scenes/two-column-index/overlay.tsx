import { DrawingPage } from "../../stage/Drawing";
import type { PairModel } from "./math";
import { tones } from "./symbols";

/** The rows of a table as a week, and the same rows in the one line of an index. */
export function Overlay({ model }: { readonly model: PairModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
