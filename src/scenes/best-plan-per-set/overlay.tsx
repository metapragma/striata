import { DrawingPage } from "../../stage/Drawing";
import type { SearchModel } from "./math";
import { tones } from "./symbols";

/** One card for each set of tables, and beside them the cuts of one set. */
export function Overlay({ model }: { readonly model: SearchModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
