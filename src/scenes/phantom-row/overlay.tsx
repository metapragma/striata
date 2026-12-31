import { DrawingPage } from "../../stage/Drawing";
import type { ShopModel } from "./math";
import { tones } from "./symbols";

/** The line of prices with the rows and the locks, the new row of Ben, the row of times, and the areas for a click. */
export function Overlay({ model }: { readonly model: ShopModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
