import type { Frame } from "../scenes/types";

/** The words of a caption. The words that are new come softly. */
export function Caption({ frame: { caption, fresh } }: { readonly frame: Frame }) {
  return (
    <>
      <span>{caption.slice(0, fresh.from)}</span>
      <span style={{ opacity: fresh.strength }}>{caption.slice(fresh.from)}</span>
    </>
  );
}
