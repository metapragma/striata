import { DrawingPage } from "../../stage/Drawing";
import type { AddressModel } from "./math";
import { tones } from "./symbols";

/** Two programs with their tables, the memory between them, the lines, and the addresses. */
export function Overlay({ model }: { readonly model: AddressModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
