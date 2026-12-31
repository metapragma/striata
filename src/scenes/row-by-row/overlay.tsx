import { DrawingPage } from "../../stage/Drawing";
import type { PipelineModel } from "./math";
import { tones } from "./symbols";

/** The same rows in two orders of work, with one clock for both. */
export function Overlay({ model }: { readonly model: PipelineModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
