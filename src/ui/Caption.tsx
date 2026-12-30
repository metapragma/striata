import { useState } from "react";
import type { Frame } from "../scenes/types";

interface CaptionProps {
  readonly frame: Frame;
  /** The words change softly only while the scene plays. At rest, a person must read all of them. */
  readonly playing: boolean;
}

/** The words of a caption. While the scene plays, they come and go softly. */
export function Caption({ frame: { caption, change }, playing }: CaptionProps) {
  // The caption that stood at rest. It does not go away and come again when the scene plays on.
  const [stood, setStood] = useState<string | null>(null);
  const stands = !playing || stood === caption;
  if (stood !== (stands ? caption : null)) {
    setStood(stands ? caption : null);
  }
  const comes = stands ? 1 : change.comes;
  return (
    <>
      <span>{caption.slice(0, change.from)}</span>
      <span
        className={playing ? undefined : "at-rest"}
        style={{ opacity: playing ? comes * change.goes : 1 }}
      >
        {caption.slice(change.from)}
      </span>
    </>
  );
}
