import { DrawingPage } from "../../stage/Drawing";
import type { OuterModel } from "./math";
import { tones } from "./symbols";

/** The rows of a left join, and the three stations that make them. */
export function Overlay({ model }: { readonly model: OuterModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
