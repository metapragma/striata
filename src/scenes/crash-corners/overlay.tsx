import { DrawingPage } from "../../stage/Drawing";
import type { CrashModel } from "./math";
import { tones } from "./symbols";

/** The memory and the disk, the eight disks after a crash, and the areas for a click. */
export function Overlay({ model }: { readonly model: CrashModel }) {
  return <DrawingPage drawing={model.drawing} tall={model.tall} tones={tones} />;
}
