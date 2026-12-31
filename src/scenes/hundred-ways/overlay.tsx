import { DrawingPage } from "../../stage/Drawing";
import type { WaysModel } from "./math";
import { tones } from "./symbols";

/** The keys that are left after each question, and the pages with these questions. */
export function Overlay({ model }: { readonly model: WaysModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
