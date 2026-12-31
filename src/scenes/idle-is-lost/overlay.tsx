import { DrawingPage } from "../../stage/Drawing";
import type { IdleModel } from "./math";
import { tones } from "./symbols";

/** The time of the disk and of the requests. */
export function Overlay({ model }: { readonly model: IdleModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
