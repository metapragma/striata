import { DrawingPage } from "../../stage/Drawing";
import type { BufferModel } from "./math";
import { tones } from "./symbols";

/** A line for each block, with a bar for the time that the block is in the memory. */
export function Overlay({ model }: { readonly model: BufferModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
