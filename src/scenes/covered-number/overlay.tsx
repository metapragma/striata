import { DrawingPage } from "../../stage/Drawing";
import type { SumModel } from "./math";
import { tones } from "./symbols";

/** The two lengths, the machine that adds them, the two results, and the click areas. */
export function Overlay({ model }: { readonly model: SumModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
