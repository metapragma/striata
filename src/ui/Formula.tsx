import katex, { type StrictFunction, type TrustContext } from "katex";
import { memo, useMemo } from "react";
import "katex/dist/katex.min.css";

/** The one HTML extension that a formula can use: a symbol color class. See `tex.ts`. */
const SYMBOL_CLASS = /^sym-[1-9]$/;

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

/** Shows a formula. It renders again only when the TeX text changes. */
export const Formula = memo(function Formula({ tex }: FormulaProps) {
  const html = useMemo(() => (tex === null ? "" : renderTex(tex)), [tex]);
  return (
    <div
      className="formula"
      data-testid="formula"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: the HTML comes from KaTeX, which escapes text, and `trust` allows only the symbol color classes.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
