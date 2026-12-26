/**
 * The two views of a flat drawing. A flat scene needs no drawing code of its
 * own: its `view.tsx` uses `DrawingBoxes`, and its `overlay.tsx` uses
 * `DrawingPage`. The scene has the stage option `camera: "flat"`.
 */
import { type ColorToken, useTokens } from "../design/tokens";
import type { Drawing, Label, Line } from "../math/drawing";
import { useControl } from "../ui/control";
import { Boxes } from "./Boxes";
import { Hit, Lines, Tag } from "./overlay";

interface DrawingProps<Tone extends string> {
  readonly drawing: Drawing<Tone>;
  /** The token of each tone. The formulas of the scene use the same table. */
  readonly tones: Readonly<Record<Tone, ColorToken>>;
}

/** The filled boxes of a flat drawing. */
export function DrawingBoxes<Tone extends string>({ drawing, tones }: DrawingProps<Tone>) {
  const { color } = useTokens();
  return (
    <Boxes
      items={drawing.boxes.map(({ at: [x, y], size: [width, height], level, tone, fade }) => ({
        // In a drawing, y goes down. On the stage, y goes up.
        center: [x, -y, level],
        size: [width, height, 0.001],
        color: color[tones[tone]],
        fade,
      }))}
    />
  );
}

/** The page part of a flat drawing: the lines, the text, and the areas for a click. */
export function DrawingPage<Tone extends string>({ drawing, tones }: DrawingProps<Tone>) {
  const control = useControl();
  const toneClass = (tone: Tone): string => `tone-${tones[tone]}`;
  const drawn = (lines: readonly Line<Tone>[]) =>
    lines.map((line) => ({ ...line, className: toneClass(line.tone) }));
  const texts = (labels: readonly Label<Tone>[]) =>
    labels.map((label) => (
      <Tag
        key={label.key}
        at={label.at}
        anchor={label.anchor}
        strength={label.strength}
        className={`tag-${label.style}${label.strong ? " tag-strong" : ""}`}
      >
        {label.parts.map((part, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text have a fixed order and no state.
          <span key={index} className={toneClass(part.tone)}>
            {part.text}
          </span>
        ))}
      </Tag>
    ));

  return (
    <>
      <Lines
        lines={drawn(drawing.lines)}
        dots={drawing.dots.map((dot) => ({ ...dot, className: toneClass(dot.tone) }))}
      />
      {drawing.areas
        // An area that can set nothing at this moment is not there: no pointer mark, no stop for the Tab key.
        .filter((area) => Object.keys(area.set).every((key) => control.offers(key)))
        .map((area) => (
          <Hit
            key={area.key}
            corners={area.corners}
            label={area.label}
            pressed={area.pressed}
            tabStop={area.tabStop}
            {...(area.thin ? { className: "hit-line" } : {})}
            onPress={() => control.set(area.set)}
          />
        ))}
      {texts(drawing.labels)}
      {drawing.moving !== undefined && (
        <>
          <Lines plates={drawing.moving.plates} lines={drawn(drawing.moving.lines)} />
          {texts(drawing.moving.labels)}
        </>
      )}
    </>
  );
}
