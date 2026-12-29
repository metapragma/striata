/** The words of a text in a flat drawing: level, or on a bent way. */
import type { CSSProperties } from "react";
import { type ColorToken, cssColor } from "../design/tokens";
import type { Label, Paint, Part } from "../math/drawing";

/** The token of each tone of a drawing. */
export type Tones<Tone extends string> = Readonly<Record<Tone, ColorToken>>;

/** The CSS color of a tone, or of a color between two tones. */
export function colorOf<Tone extends string>(paint: Paint<Tone>, tones: Tones<Tone>): string {
  return typeof paint === "string"
    ? cssColor(tones[paint])
    : `color-mix(in oklab, ${cssColor(tones[paint.to])} ${paint.k * 100}%, ${cssColor(tones[paint.from])})`;
}

interface WordsProps<Tone extends string> {
  readonly label: Label<Tone>;
  readonly tones: Tones<Tone>;
}

export function Words<Tone extends string>({ label, tones }: WordsProps<Tone>) {
  return label.lean.length > 0 ? (
    <Leaning letters={lettersOf(label)} tones={tones} before={0} />
  ) : (
    label.parts.map((part, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have a fixed order and no state.
      <Word key={index} part={part} tones={tones} />
    ))
  );
}

interface WordProps<Tone extends string> {
  readonly part: Part<Tone>;
  readonly tones: Tones<Tone>;
}

/** A part of a text. The dot of its first i can have its own color. */
function Word<Tone extends string>({ part: { text, tone, dot }, tones }: WordProps<Tone>) {
  const color = colorOf(tone, tones);
  const i = text.indexOf("i");
  if (dot === undefined || i < 0) {
    return <span style={{ color }}>{text}</span>;
  }
  return (
    <span style={{ color }}>
      {text.slice(0, i)}
      <span className="dotted-i" style={{ "--dot": colorOf(dot, tones) } as CSSProperties}>
        i
      </span>
      {text.slice(i + 1)}
    </span>
  );
}

/** One letter of a text on a bent way. */
interface Letter<Tone extends string> {
  readonly part: Part<Tone>;
  readonly lean: number;
}

/** Each letter as its own part. Only the first i of a part keeps the color of its dot. */
function lettersOf<Tone extends string>({ parts, lean }: Label<Tone>): readonly Letter<Tone>[] {
  return parts
    .flatMap(({ text, tone, dot }) =>
      [...text].map((sign, i): Part<Tone> => {
        return dot !== undefined && i === text.indexOf("i")
          ? { text: sign, tone, dot }
          : { text: sign, tone };
      }),
    )
    .map((part, i) => ({ part, lean: lean[i] ?? 0 }));
}

/**
 * The letters of a text on a bent way. Each letter contains the next one. So a
 * letter starts where the letter before it ends, and it only adds the change of
 * the lean. The page then needs no width of a letter. A screen reader does not
 * read single letters: the row that the text comes from has the same words.
 */
function Leaning<Tone extends string>({
  letters: [first, ...rest],
  tones,
  before,
}: {
  readonly letters: readonly Letter<Tone>[];
  readonly tones: Tones<Tone>;
  readonly before: number;
}) {
  if (first === undefined) {
    return null;
  }
  return (
    <span
      className="leaning"
      aria-hidden="true"
      style={{ transform: `matrix(1, ${first.lean - before}, 0, 1, 0, 0)` }}
    >
      <Word part={first.part} tones={tones} />
      <Leaning letters={rest} tones={tones} before={first.lean} />
    </span>
  );
}
