import { memo } from "react";
import { useTokens } from "../design/tokens";
import type { Vec3 } from "../math/vec3";
import { Label } from "./Label";
import { Stroke } from "./Stroke";

const SIZE = 8;
/** The x and the y axis end at the edge of the grid. The z axis is shorter: a caption can be above it. */
const FLAT_AXIS = SIZE / 2;
const UP_AXIS = 3.4;
const LABEL_OFFSET = 0.3;
const QUARTER_TURN = Math.PI / 2;

const ORIGIN: Vec3 = [0, 0, 0];

interface Axis {
  readonly name: string;
  readonly line: readonly Vec3[];
  readonly label: Vec3;
}

/** The y axis goes away from the camera, so its name needs a longer step to be free of the line. */
const AXES: readonly Axis[] = [
  { name: "x", line: [ORIGIN, [FLAT_AXIS, 0, 0]], label: [FLAT_AXIS + LABEL_OFFSET, 0, 0] },
  { name: "y", line: [ORIGIN, [0, FLAT_AXIS, 0]], label: [0, FLAT_AXIS + 2 * LABEL_OFFSET, 0] },
  { name: "z", line: [ORIGIN, [0, 0, UP_AXIS]], label: [0, 0, UP_AXIS + LABEL_OFFSET] },
];

/** The reference frame: a grid on the plane z = 0 and the three axes with their names. */
export const Ground = memo(function Ground() {
  const { color } = useTokens();
  return (
    <group>
      {/* A grid helper lies in the plane y = 0. The turn puts it in the plane z = 0. */}
      <gridHelper args={[SIZE, SIZE, color.grid, color.grid]} rotation={[QUARTER_TURN, 0, 0]} />
      {AXES.map((axis) => (
        <group key={axis.name}>
          <Stroke points={axis.line} color={color.axis} />
          <Label at={axis.label}>
            <span className="axis-label">{axis.name}</span>
          </Label>
        </group>
      ))}
    </group>
  );
});
