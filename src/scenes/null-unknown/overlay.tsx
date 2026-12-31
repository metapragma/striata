import { DrawingPage } from "../../stage/Drawing";
import type { NullModel } from "./math";
import { tones } from "./symbols";

/** Rows on three places: no, unknown and yes. The questions are beside them. */
export function Overlay({ model }: { readonly model: NullModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
