import { DrawingPage } from "../../stage/Drawing";
import type { WiresModel } from "./math";
import { tones } from "./symbols";

/** The function with its wires, the values, and the click areas. */
export function Overlay({ model }: { readonly model: WiresModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
