import { DrawingPage } from "../../stage/Drawing";
import type { CopyModel } from "./math";
import { tones } from "./symbols";

/** The code, the tiles of the types, their lines, and the click areas. */
export function Overlay({ model }: { readonly model: CopyModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
