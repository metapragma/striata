import { DrawingPage } from "../../stage/Drawing";
import type { FunctionModel } from "./math";
import { tones } from "./symbols";

/** The code, the block with its box, the value that leaves, its type, and the areas for a click. */
export function Overlay({ model }: { readonly model: FunctionModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
