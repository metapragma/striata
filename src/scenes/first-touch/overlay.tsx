import { DrawingPage } from "../../stage/Drawing";
import type { TouchModel } from "./math";
import { tones } from "./symbols";

/** A program with its table, the memory, the disk or the second program, the lines and the times. */
export function Overlay({ model }: { readonly model: TouchModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
