/**
 * Page elements that lie on the picture of a scene: text at a point, surfaces,
 * lines between points, and an area for a click.
 *
 * A place in the picture is a pair of numbers from the middle of the picture,
 * x to the right and y down, in hundredths of the picture height. A scene
 * calculates such a place in its model. Text is page text, so it is sharp at
 * any size, and it grows and shrinks with the picture.
 */
import type { ComponentPropsWithoutRef } from "react";
import { LABEL_STYLES, type Label, type Place } from "../math/drawing";
import { pointList, SoftSurface, type SurfaceItem } from "./SoftSurface";

function at([x, y]: Place): { left: string; top: string } {
  return { left: `calc(50% + ${x}cqh)`, top: `calc(50% + ${y}cqh)` };
}

interface TagProps extends ComponentPropsWithoutRef<"span"> {
  /** Gives the place, the font and the size. The words are the content of this part. */
  readonly label: Label<string>;
}

/** Text at a place in the picture. */
export function Tag({ label, className = "", ...more }: TagProps) {
  const { font, spacing } = LABEL_STYLES[label.style];
  return (
    <span
      className={`tag tag-${label.anchor} font-${font} ${className}`}
      style={{
        ...at(label.at),
        fontSize: `${label.size}cqh`,
        letterSpacing: `${spacing}em`,
        opacity: label.strength,
      }}
      {...more}
    />
  );
}

export interface LineItem {
  readonly key: string;
  /** The corners of the line, from its start to its end. A curve is a line with many corners. */
  readonly points: readonly Place[];
  /** In hundredths of the picture height. */
  readonly width: number;
  /** From 0 (not visible) to 1. */
  readonly strength: number;
  /** A CSS color. */
  readonly color: string;
}

export interface DotItem {
  readonly key: string;
  readonly at: Place;
  /** In hundredths of the picture height. */
  readonly radius: number;
  readonly strength: number;
  /** A CSS color. */
  readonly color: string;
}

export interface PlateItem {
  readonly key: string;
  readonly corners: readonly Place[];
}

/** The width of the outline of a plate. */
const PLATE_OUTLINE = 0.25;

/**
 * Surfaces, lines and dots at places in the picture. They are drawn in the order
 * of the lists. The lines lie on the surfaces, and the dots lie on the lines.
 * Put this part before the text, so that the text lies on all of them.
 *
 * A plate is a ground in the color of the background with a thin outline. It
 * lies below the surfaces and the lines of this part, and it hides what the page draws before
 * this part. Use it below a row of text that moves over other text.
 */
export function Lines({
  lines = [],
  dots = [],
  plates = [],
  surfaces = [],
}: {
  readonly lines?: readonly LineItem[];
  readonly dots?: readonly DotItem[];
  readonly plates?: readonly PlateItem[];
  readonly surfaces?: readonly SurfaceItem[];
}) {
  return (
    <svg className="lines" viewBox="-50 -50 100 100" aria-hidden="true">
      {plates.map((plate) => (
        <polygon
          key={plate.key}
          className="plate"
          points={pointList(plate.corners)}
          strokeWidth={PLATE_OUTLINE}
        />
      ))}
      {surfaces.map((surface) => (
        <SoftSurface key={surface.key} item={surface} />
      ))}
      {ofOneStrength(lines).map(([strength, group]) => (
        // The strength is on the group: where lines of a group lie on each other, they do not add up.
        <g key={group[0]?.key} opacity={strength}>
          {group.map((line) => (
            <polyline
              key={line.key}
              points={pointList(line.points)}
              strokeWidth={line.width}
              style={{ color: line.color }}
            />
          ))}
        </g>
      ))}
      {dots.map((dot) => (
        <circle
          key={dot.key}
          cx={dot.at[0]}
          cy={dot.at[1]}
          r={dot.radius}
          opacity={dot.strength}
          style={{ color: dot.color }}
        />
      ))}
    </svg>
  );
}

/** The lines in groups: lines that follow each other and have the same strength. */
function ofOneStrength(lines: readonly LineItem[]): (readonly [number, LineItem[]])[] {
  const groups: (readonly [number, LineItem[]])[] = [];
  for (const line of lines) {
    const last = groups.at(-1);
    if (last !== undefined && last[0] === line.strength) {
      last[1].push(line);
    } else {
      groups.push([line.strength, [line]]);
    }
  }
  return groups;
}

interface HitProps {
  /** The corners of the area, in order around it. */
  readonly corners: readonly Place[];
  /** What a click does, in words. A screen reader reads it. */
  readonly label: string;
  /** True or false for an area that works as a switch. */
  readonly pressed?: boolean | undefined;
  /** False: the Tab key does not stop here. Default: true. */
  readonly tabStop?: boolean;
  readonly onPress: () => void;
}

/** An area of the picture that the person can click. It draws nothing but a light mark under the pointer. */
export function Hit({ corners, label, pressed, tabStop = true, onPress }: HitProps) {
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(Math.max(...xs) - left, 1e-6);
  const height = Math.max(Math.max(...ys) - top, 1e-6);
  const outline = corners
    .map(([x, y]) => `${((x - left) / width) * 100}% ${((y - top) / height) * 100}%`)
    .join(", ");
  return (
    <button
      type="button"
      className="hit"
      aria-label={label}
      aria-pressed={pressed}
      tabIndex={tabStop ? 0 : -1}
      style={{
        ...at([left, top]),
        width: `${width}cqh`,
        height: `${height}cqh`,
        clipPath: `polygon(nonzero, ${outline})`,
      }}
      onClick={onPress}
    />
  );
}
