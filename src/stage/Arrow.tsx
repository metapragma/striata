import { useMemo } from "react";
import { Quaternion, Vector3 } from "three";
import type { Vec3 } from "../math/vec3";
import { BEHIND, Stroke } from "./Stroke";

const ORIGIN: Vec3 = [0, 0, 0];
const HEAD_LENGTH = 0.28;
const HEAD_RADIUS = 0.09;
/** A cone points along +y before it is turned. */
const CONE_AXIS = new Vector3(0, 1, 0);

interface ArrowProps {
  readonly from?: Vec3;
  readonly to: Vec3;
  readonly color: string;
  /** True: another arrow at the same place covers this one. */
  readonly behind?: boolean;
}

/**
 * An arrow from one point to another point. The geometry here places the
 * shaft and the head. It is drawing, not the mathematics of a scene.
 */
export function Arrow({ from = ORIGIN, to, color, behind = false }: ArrowProps) {
  const [fx, fy, fz] = from;
  const [tx, ty, tz] = to;

  const parts = useMemo(() => {
    const start = new Vector3(fx, fy, fz);
    const end = new Vector3(tx, ty, tz);
    const direction = end.clone().sub(start);
    const length = direction.length();
    if (length < 1e-9) {
      return null;
    }
    direction.normalize();
    const headLength = Math.min(HEAD_LENGTH, length);
    const headBase = end.clone().addScaledVector(direction, -headLength);
    const headCenter = end.clone().addScaledVector(direction, -headLength / 2);
    return {
      shaft: [[fx, fy, fz], headBase.toArray()] as const satisfies readonly Vec3[],
      headCenter,
      headLength,
      turn: new Quaternion().setFromUnitVectors(CONE_AXIS, direction),
    };
  }, [fx, fy, fz, tx, ty, tz]);

  if (parts === null) {
    return null;
  }
  return (
    <group>
      <Stroke points={parts.shaft} color={color} behind={behind} />
      <mesh position={parts.headCenter} quaternion={parts.turn}>
        <coneGeometry args={[HEAD_RADIUS, parts.headLength, 24]} />
        <meshBasicMaterial color={color} {...(behind ? BEHIND : {})} />
      </mesh>
    </group>
  );
}
