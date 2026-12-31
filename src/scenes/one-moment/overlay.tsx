import { DrawingPage } from "../../stage/Drawing";
import type { MomentModel } from "./math";
import { tones } from "./symbols";

/** The rows with the versions, the work of Ada and Ben, the line of Ben, and the areas for a click. */
export function Overlay({ model }: { readonly model: MomentModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
