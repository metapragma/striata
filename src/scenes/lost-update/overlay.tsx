import { DrawingPage } from "../../stage/Drawing";
import type { StockModel } from "./math";
import { tones } from "./symbols";

/** The stock over time, the work of Ada above it and of Ben below it, and the areas for a click. */
export function Overlay({ model }: { readonly model: StockModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
