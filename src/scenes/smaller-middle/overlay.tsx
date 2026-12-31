import { DrawingPage } from "../../stage/Drawing";
import type { OrderModel } from "./math";
import { tones } from "./symbols";

/** Three tables with lines between equal numbers, and the rows of a join as strips beside them. */
export function Overlay({ model }: { readonly model: OrderModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
