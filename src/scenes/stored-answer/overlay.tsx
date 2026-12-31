import { DrawingPage } from "../../stage/Drawing";
import type { FeedModel } from "./math";
import { tones } from "./symbols";

/** The writers, the readers with their copies, and between them the lines with the trips of the posts. */
export function Overlay({ model }: { readonly model: FeedModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
