import { DrawingPage } from "../../stage/Drawing";
import type { ListsModel } from "./math";
import { tones } from "./symbols";

/** The rows, their box, the two lists, and the click areas. */
export function Overlay({ model }: { readonly model: ListsModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
