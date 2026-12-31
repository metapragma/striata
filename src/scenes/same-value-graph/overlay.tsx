import { DrawingPage } from "../../stage/Drawing";
import type { GraphModel } from "./math";
import { tones } from "./symbols";

/** Five lines of code in two orders. Beside each one, the values that it makes, from above to below. */
export function Overlay({ model }: { readonly model: GraphModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
