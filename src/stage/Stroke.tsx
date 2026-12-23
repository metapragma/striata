import { Line } from "@react-three/drei";
import { useMemo } from "react";
import { useTokens } from "../design/tokens";
import type { Vec3 } from "../math/vec3";

interface StrokeProps {
  /** The line goes through these points in order. Fewer than two points draw nothing. */
  readonly points: readonly Vec3[];
  readonly color: string;
  readonly dashed?: boolean;
}

/** A line with a constant width on screen. */
export function Stroke({ points, color, dashed = false }: StrokeProps) {
  const { lineWidth } = useTokens();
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
      lineWidth={lineWidth}
      dashed={dashed}
      dashSize={0.12}
      gapSize={0.08}
    />
  );
}
