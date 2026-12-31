import { DrawingPage } from "../../stage/Drawing";
import type { WalkModel } from "./math";
import { tones } from "./symbols";

/** The numbers on their pages, the list, the table, the lines, the counts and the buttons. */
export function Overlay({ model }: { readonly model: WalkModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
