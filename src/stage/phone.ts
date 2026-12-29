import { useSyncExternalStore } from "react";

/** An upright phone, or a window as narrow as one. `base.css` uses the same condition for the page. */
export const PHONE = "(max-width: 39.99rem)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on a phone. A scene with the stage option `tall` then shows the tall form of its picture. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches);
}
