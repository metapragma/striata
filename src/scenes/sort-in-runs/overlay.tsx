import { DrawingPage } from "../../stage/Drawing";
import type { SortModel } from "./math";
import { tones } from "./symbols";

/** Each row stands at its number. A line has one page of the table, or one sorted run. */
export function Overlay({ model }: { readonly model: SortModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
