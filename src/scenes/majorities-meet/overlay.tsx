import { DrawingPage } from "../../stage/Drawing";
import type { MeetModel } from "./math";
import { tones } from "./symbols";

/** The copies, what the reader got, and the areas for a click. */
export function Overlay({ model }: { readonly model: MeetModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
