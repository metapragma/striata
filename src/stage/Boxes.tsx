import { useLayoutEffect, useRef } from "react";
import { Color, type InstancedMesh, Matrix4 } from "three";
import type { Vec3 } from "../math/vec3";

export interface BoxItem {
  /** The middle of the box. */
  readonly center: Vec3;
  /** The lengths of the box along x, y and z. */
  readonly size: Vec3;
  /** A color as "#rrggbb", usually from the tokens. */
  readonly color: string;
}

interface BoxesProps {
  readonly items: readonly BoxItem[];
}

/** The count of boxes grows in blocks of this size, so that the mesh is not made again for each box. */
const BLOCK = 256;

/**
 * Many boxes with their edges along the axes, drawn in one call. The cells of
 * a grid and the lines around them are all boxes. The colors are flat: a token
 * color reaches the screen unchanged.
 */
export function Boxes({ items }: BoxesProps) {
  const mesh = useRef<InstancedMesh>(null);
  const capacity = Math.max(BLOCK, Math.ceil(items.length / BLOCK) * BLOCK);

  useLayoutEffect(() => {
    const target = mesh.current;
    // A mesh has room for `capacity` boxes. A greater count gets a new mesh, and this effect runs again for it.
    if (target === null || items.length > capacity) {
      return;
    }
    const matrix = new Matrix4();
    const tone = new Color();
    items.forEach((item, index) => {
      const [x, y, z] = item.center;
      const [sx, sy, sz] = item.size;
      matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
      target.setMatrixAt(index, matrix);
      target.setColorAt(index, tone.set(item.color));
    });
    target.count = items.length;
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor !== null) {
      target.instanceColor.needsUpdate = true;
    }
  }, [items, capacity]);

  return (
    <instancedMesh
      key={capacity}
      ref={mesh}
      args={[undefined, undefined, capacity]}
      // The boxes move, so a fixed volume for the visibility test would be wrong.
      frustumCulled={false}
    >
      <boxGeometry />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
