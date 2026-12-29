import katex, { type StrictFunction, type TrustContext } from "katex";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import "katex/dist/katex.min.css";

/** The one HTML extension that a formula can use: a symbol color class. See `tex.ts`. */
const SYMBOL_CLASS = /^sym-[1-3]$/;

function trust(context: TrustContext): boolean {
  return context.command === "\\htmlClass" && SYMBOL_CLASS.test(context.class);
}

/** \htmlClass is an extension of KaTeX. Accept that one extension without a warning. */
const strict: StrictFunction = (code) => (code === "htmlExtension" ? "ignore" : "warn");

/** TeX to HTML. A formula that KaTeX cannot read shows as red source text. */
export function renderTex(tex: string): string {
  return katex.renderToString(tex, {
    displayMode: true,
    output: "htmlAndMathml",
    throwOnError: false,
    strict,
    trust,
    maxExpand: 200,
    maxSize: 20,
  });
}

interface FormulaProps {
  readonly tex: string | null;
}

/** A formula is never drawn smaller than this part of its size. Below that, the box scrolls. */
const SMALLEST = 0.48;

/** Makes the formula smaller when it is wider than its box, so that all of it is in view. */
function fitToBox(box: HTMLElement): void {
  const formula = box.firstElementChild;
  if (!(formula instanceof HTMLElement)) {
    return;
  }
  // Measure the full size first: a scaled formula reports a smaller width.
  formula.style.transform = "";
  const room = box.clientWidth;
  const need = box.scrollWidth;
  if (room > 0 && need > room) {
    formula.style.transformOrigin = "left center";
    formula.style.transform = `scale(${Math.max(SMALLEST, room / need)})`;
  }
}

/**
 * Shows a formula. It renders again only when the TeX text changes. A formula
 * that is wider than its box is drawn smaller.
 */
export const Formula = memo(function Formula({ tex }: FormulaProps) {
  const html = useMemo(() => (tex === null ? "" : renderTex(tex)), [tex]);
  const box = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new formula must be measured again.
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) {
      return;
    }
    const refit = () => fitToBox(element);
    refit();
    // The fonts of the formula can arrive after the first layout. Then the formula has another width,
    // but the box has the same size, so the observer of the box does not see it.
    document.fonts?.addEventListener("loadingdone", refit);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refit);
    observer?.observe(element);
    return () => {
      document.fonts?.removeEventListener("loadingdone", refit);
      observer?.disconnect();
    };
  }, [html]);
  return (
    <div
      ref={box}
      className="formula"
      data-testid="formula"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the HTML comes from KaTeX, which escapes text, and `trust` allows only the symbol color classes.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
