import { DrawingPage } from "../../stage/Drawing";
import type { ModulesModel } from "./math";
import { tones } from "./symbols";

/** The modules, the function with its two halves, and the click areas. */
export function Overlay({ model }: { readonly model: ModulesModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
