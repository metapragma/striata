import { DrawingPage } from "../../stage/Drawing";
import type { NameModel } from "./math";
import { tones } from "./symbols";

/** The folders, the files, the lines between them, and the areas for a click. */
export function Overlay({ model }: { readonly model: NameModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
