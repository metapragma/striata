import { memo } from "react";
import { useTokens } from "../design/tokens";
import type { Vec3 } from "../math/vec3";
import { Label } from "./Label";
import { Stroke } from "./Stroke";

const SIZE = 8;
const AXIS_LENGTH = 3.4;
const LABEL_OFFSET = 0.3;
const QUARTER_TURN = Math.PI / 2;

const ORIGIN: Vec3 = [0, 0, 0];

interface Axis {
  readonly name: string;
  readonly line: readonly Vec3[];
  readonly label: Vec3;
}

const AXES: readonly Axis[] = [
  { name: "x", line: [ORIGIN, [AXIS_LENGTH, 0, 0]], label: [AXIS_LENGTH + LABEL_OFFSET, 0, 0] },
  { name: "y", line: [ORIGIN, [0, AXIS_LENGTH, 0]], label: [0, AXIS_LENGTH + LABEL_OFFSET, 0] },
  { name: "z", line: [ORIGIN, [0, 0, AXIS_LENGTH]], label: [0, 0, AXIS_LENGTH + LABEL_OFFSET] },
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
