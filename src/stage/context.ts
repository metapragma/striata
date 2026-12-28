import { createContext, type RefObject, use } from "react";

/** The page elements of a stage, for the parts that are in its canvas or on it. */
export interface StageElements {
  /** The element that holds the canvas. */
  readonly container: RefObject<HTMLDivElement | null>;
  /** The layer over the canvas that holds text labels. */
  readonly labels: RefObject<HTMLDivElement | null>;
  /** The stage option `tall`: the picture has a second form for a phone. */
  readonly tall: boolean;
  /** The form that this window shows. */
  readonly form: "wide" | "tall";
}

export const StageContext = createContext<StageElements | null>(null);

export function useStage(): StageElements {
  const elements = use(StageContext);
  if (elements === null) {
    throw new Error("This part works only inside a Stage.");
  }
  return elements;
}
