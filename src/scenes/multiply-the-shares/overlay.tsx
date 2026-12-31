import { DrawingPage } from "../../stage/Drawing";
import type { SharesModel } from "./math";
import { tones } from "./symbols";

/** A square with one dot for each pilot. Its two sides are the shares, so an area is a guess. */
export function Overlay({ model }: { readonly model: SharesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
