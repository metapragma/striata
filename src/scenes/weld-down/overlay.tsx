import { DrawingPage } from "../../stage/Drawing";
import type { WeldModel } from "./math";
import { tones } from "./symbols";

/** The two types as text and as tiles, and the click areas. */
export function Overlay({ model }: { readonly model: WeldModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
