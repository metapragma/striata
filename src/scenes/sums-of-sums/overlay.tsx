import { DrawingPage } from "../../stage/Drawing";
import type { TotalsModel } from "./math";
import { tones } from "./symbols";

/** The hours of each flight as squares, the walls between the machines, and the totals below them. */
export function Overlay({ model }: { readonly model: TotalsModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
