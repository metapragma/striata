import { DrawingPage } from "../../stage/Drawing";
import type { SendModel } from "./math";
import { tones } from "./symbols";

/** The two banks and the messages between them. */
export function Overlay({ model }: { readonly model: SendModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
