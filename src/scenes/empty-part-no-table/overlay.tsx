import { DrawingPage } from "../../stage/Drawing";
import type { PartsModel } from "./math";
import { tones } from "./symbols";

/** The pages, the entries, the directory, the address and the numbers of entries. */
export function Overlay({ model }: { readonly model: PartsModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
