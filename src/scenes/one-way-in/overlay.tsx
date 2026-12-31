import { DrawingPage } from "../../stage/Drawing";
import type { DocumentModel } from "./math";
import { tones } from "./symbols";

/** The two tables, the documents, the list, and the questions of the person. */
export function Overlay({ model }: { readonly model: DocumentModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
