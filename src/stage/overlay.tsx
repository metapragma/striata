/**
 * Page elements that lie on the picture of a scene: text at a point, lines
 * between points, and an area for a click.
 *
 * A place in the picture is a pair of numbers from the middle of the picture,
 * x to the right and y down, in hundredths of the picture height. A scene
 * calculates such a place in its model. Text is page text, so it is sharp at
 * any size, and it grows and shrinks with the picture.
 */
import type { ReactNode } from "react";
import type { Place } from "../math/drawing";

function at([x, y]: Place): { left: string; top: string } {
  return { left: `calc(50% + ${x}cqh)`, top: `calc(50% + ${y}cqh)` };
}

interface TagProps {
  readonly at: Place;
  /** Which point of the text is at the place. Default: the middle. */
  readonly anchor?: "start" | "middle" | "end";
  /** From 0 (not visible) to 1. Default: 1. */
  readonly strength?: number;
  readonly className?: string;
  readonly children: ReactNode;
}

/** Text at a place in the picture. */
export function Tag({ at: place, anchor = "middle", strength = 1, className, children }: TagProps) {
  return (
    <span
      className={`tag tag-${anchor}${className === undefined ? "" : ` ${className}`}`}
      style={{ ...at(place), opacity: strength }}
    >
      {children}
    </span>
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
  /** Gives the line its color, for example `tone-sym-3`. */
  readonly className: string;
}

export interface DotItem {
  readonly key: string;
  readonly at: Place;
  /** In hundredths of the picture height. */
  readonly radius: number;
  readonly strength: number;
  /** True: only the outline of the dot. */
  readonly hollow: boolean;
  readonly className: string;
}

export interface PlateItem {
  readonly key: string;
  readonly corners: readonly Place[];
}

/** The width of the outline of a hollow dot, and of a plate. */
const OUTLINE = 0.4;
const PLATE_OUTLINE = 0.25;

/**
 * Lines and dots at places in the picture, for a flat drawing such as a graph.
 * They are drawn in the order of the lists, and the dots lie on the lines.
 * Put this part before the text, so that the text lies on the lines.
 *
 * A plate is a ground in the color of the background with a thin outline. It
 * lies below the lines of this part, and it hides what the page draws before
 * this part. Use it below a row of text that moves over other text.
 */
export function Lines({
  lines = [],
  dots = [],
  plates = [],
}: {
  readonly lines?: readonly LineItem[];
  readonly dots?: readonly DotItem[];
  readonly plates?: readonly PlateItem[];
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
      {ofOneStrength(lines).map(([strength, group]) => (
        // The strength is on the group: where lines of a group lie on each other, they do not add up.
        <g key={group[0]?.key} opacity={strength}>
          {group.map((line) => (
            <polyline
              key={line.key}
              className={line.className}
              points={pointList(line.points)}
              strokeWidth={line.width}
            />
          ))}
        </g>
      ))}
      {dots.map((dot) => (
        <circle
          key={dot.key}
          className={`${dot.className}${dot.hollow ? "" : " full"}`}
          cx={dot.at[0]}
          cy={dot.at[1]}
          r={dot.radius}
          strokeWidth={OUTLINE}
          opacity={dot.strength}
        />
      ))}
    </svg>
  );
}

function pointList(points: readonly Place[]): string {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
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
  readonly pressed?: boolean;
  /** False: the Tab key does not stop here. Default: true. */
  readonly tabStop?: boolean;
  readonly className?: string;
  readonly onPress: () => void;
}

/** An area of the picture that the person can click. It draws nothing but a light mark under the pointer. */
export function Hit({ corners, label, pressed, tabStop = true, className, onPress }: HitProps) {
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
      className={`hit${className === undefined ? "" : ` ${className}`}`}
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
