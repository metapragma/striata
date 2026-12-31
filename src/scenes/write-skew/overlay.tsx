import { DrawingPage } from "../../stage/Drawing";
import type { DoorModel } from "./math";
import { tones } from "./symbols";

/** The plane of all pairs of numbers, the moves of the two people, the two rows, and the areas for a click. */
export function Overlay({ model }: { readonly model: DoorModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
