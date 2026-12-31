import { DrawingPage } from "../../stage/Drawing";
import type { TemplateModel } from "./math";
import { tones } from "./symbols";

/** The types of a function as pairs of an input and a result, the lines of its code, and the type that covers all that fit. */
export function Overlay({ model }: { readonly model: TemplateModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
