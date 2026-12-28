import { Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { useTokens } from "../design/tokens";
import type { Vec3 } from "../math/vec3";

interface StrokeProps {
  /** The line goes through these points in order. Fewer than two points draw nothing. */
  readonly points: readonly Vec3[];
  readonly color: string;
  readonly dashed?: boolean;
  /** True: another line at the same place covers this one. */
  readonly behind?: boolean;
}

/** Moves a line or a head a little away from the camera, but only for the question what covers what. */
export const BEHIND = {
  polygonOffset: true,
  polygonOffsetFactor: 8,
  polygonOffsetUnits: 8,
} as const;

/** In pixels. A thinner line is hard to see. */
const MIN_WIDTH = 1.5;

/** A line. Its width depends only on the height of the picture, not on the distance to the camera. */
export function Stroke({ points, color, dashed = false, behind = false }: StrokeProps) {
  const { lineWidth } = useTokens();
  const height = useThree((state) => state.size.height);
  const path = useMemo(
    () => points.map(([x, y, z]): [number, number, number] => [x, y, z]),
    [points],
  );

  if (path.length < 2) {
    return null;
  }
  return (
    <Line
      points={path}
      color={color}
      lineWidth={Math.max(MIN_WIDTH, (lineWidth * height) / 100)}
      dashed={dashed}
      dashSize={0.12}
      gapSize={0.08}
      {...(behind ? BEHIND : {})}
    />
  );
}
