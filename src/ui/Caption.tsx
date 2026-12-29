import type { Frame } from "../scenes/types";

interface CaptionProps {
  readonly frame: Frame;
  /** Only a scene that plays brings new words in softly. At rest, a person must read all of them. */
  readonly playing: boolean;
}

/** The words of a caption. The words that are new come softly while the scene plays. */
export function Caption({ frame: { caption, fresh }, playing }: CaptionProps) {
  return (
    <>
      <span>{caption.slice(0, fresh.from)}</span>
      <span style={{ opacity: playing ? fresh.strength : 1 }}>{caption.slice(fresh.from)}</span>
    </>
  );
}
