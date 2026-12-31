import { type CSSProperties, useId } from "react";
import type { Place } from "../math/drawing";
import { mix, smooth } from "../math/motion";

/**
 * The change of lightness that the light makes on a bright surface. The quiet
 * form of a color has a smaller one. A color without a quiet form has none at
 * `light` 0, so an empty place stays flat.
 */
const LIGHT = 0.028;
const QUIET_SHARE = 0.7;
/** The places between the middle of the light (0) and its end (1) that have an exact color. */
const STOPS = [0, 0.2, 0.4, 0.6, 0.8, 1];

export interface SurfaceItem {
  readonly key: string;
  readonly outline: readonly Place[];
  /** The outline that the light lies on. Default: `outline`. */
  readonly whole?: readonly Place[];
  /** From the first x to the second one, the surface becomes weaker until it is gone. */
  readonly fades?: readonly [from: number, to: number];
  /** From 0 (the quiet color) to 1 (the full color). */
  readonly light: number;
  readonly strength: number;
  /** CSS colors. */
  readonly color: string;
  readonly quiet: string;
}

/**
 * A soft surface with one light from the upper left. The light only makes the
 * color a little lighter there, and a little darker at the other end.
 */
export function SoftSurface({ item }: { readonly item: SurfaceItem }) {
  const id = useId();
  const { outline, whole = outline, fades, light, strength, color, quiet } = item;
  if (outline.length === 0) {
    return null;
  }
  const xs = whole.map(([x]) => x);
  const ys = whole.map(([, y]) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const amount = LIGHT * mix(quiet === color ? 0 : QUIET_SHARE, 1, light);
  const colors = { "--full": color, "--quiet": quiet, "--light": light } as CSSProperties;
  return (
    <g className="soft-surface" opacity={strength} style={colors}>
      <radialGradient
        id={id}
        gradientUnits="userSpaceOnUse"
        cx={left + 0.32 * width}
        cy={top}
        r={0.9 * Math.max(width, height)}
        fx={left + 0.22 * width}
        fy={top - 0.4 * height}
      >
        {STOPS.map((k) => (
          <stop
            key={k}
            offset={k}
            style={{ "--shine": amount * (1.1 - 2.6 * k * k) } as CSSProperties}
          />
        ))}
      </radialGradient>
      {fades !== undefined && (
        // Only the opacity of the mask counts, and not its color.
        <mask
          id={`${id}-end`}
          maskUnits="userSpaceOnUse"
          x={left}
          y={top}
          width={width}
          height={height}
          style={{ maskType: "alpha" }}
        >
          <linearGradient
            id={`${id}-weaker`}
            gradientUnits="userSpaceOnUse"
            x1={fades[0]}
            x2={fades[1]}
            y1={0}
            y2={0}
          >
            {STOPS.map((k) => (
              <stop key={k} offset={k} stopOpacity={1 - smooth(k)} />
            ))}
          </linearGradient>
          <rect x={left} y={top} width={width} height={height} fill={`url(#${id}-weaker)`} />
        </mask>
      )}
      <polygon
        points={pointList(outline)}
        fill={`url(#${id})`}
        mask={fades === undefined ? undefined : `url(#${id}-end)`}
      />
    </g>
  );
}

/** Places as the text that an SVG shape reads. */
export function pointList(places: readonly Place[]): string {
  return places.map(([x, y]) => `${x},${y}`).join(" ");
}
