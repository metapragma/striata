import { DrawingPage } from "../../stage/Drawing";
import type { GroupModel } from "./math";
import { tones } from "./symbols";

/** The rows, the groups, the text and the click areas. */
export function Overlay({ model }: { readonly model: GroupModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
