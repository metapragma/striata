import { useLayoutEffect, useMemo, useRef } from "react";
import { BoxGeometry, BufferAttribute, Color, type InstancedMesh, Matrix4 } from "three";
import { useTokens } from "../design/tokens";
import type { Vec3 } from "../math/vec3";

export interface BoxItem {
  /** The middle of the box. */
  readonly center: Vec3;
  /** The lengths of the box along x, y and z. */
  readonly size: Vec3;
  /** A color as "#rrggbb", usually from the tokens. */
  readonly color: string;
  /** From 0 to 1. 0 or absent: the full color. 1: the color `fadeTo`. */
  readonly fade?: number;
  /** A color as "#rrggbb". Default: the color of the background. */
  readonly fadeTo?: string;
}

interface BoxesProps {
  readonly items: readonly BoxItem[];
}

/** Brightness of the faces of a box, in the order +x, -x, +y, -y, +z, -z, for the full shade. */
const FACE_SHADE = [0.78, 0.78, 0.6, 0.6, 1, 0.5] as const;
/** The count of boxes grows in blocks of this size, so that the mesh is not made again for each box. */
const BLOCK = 256;

/**
 * Many boxes with their edges along the axes, drawn in one call. Lines, tiles
 * and posts of a scene are all boxes. The colors are flat: a token color
 * reaches the screen unchanged, except on the sides of a box if the token
 * `--face-shade` is greater than 0.
 */
export function Boxes({ items }: BoxesProps) {
  const { color, faceShade } = useTokens();
  const mesh = useRef<InstancedMesh>(null);
  const capacity = Math.max(BLOCK, Math.ceil(items.length / BLOCK) * BLOCK);

  const geometry = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1);
    // A box has 4 corners for each of its 6 faces. All corners of a face get the same brightness.
    const shades = new Float32Array(24 * 3);
    FACE_SHADE.forEach((full, face) => {
      const shade = 1 - faceShade * (1 - full);
      shades.fill(shade, face * 12, face * 12 + 12);
    });
    box.setAttribute("color", new BufferAttribute(shades, 3));
    return box;
  }, [faceShade]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);

  useLayoutEffect(() => {
    const target = mesh.current;
    // A mesh has room for `capacity` boxes. A greater count gets a new mesh, and this effect runs again for it.
    if (target === null || items.length > capacity) {
      return;
    }
    const matrix = new Matrix4();
    const tone = new Color();
    const other = new Color();
    items.forEach((item, index) => {
      const [x, y, z] = item.center;
      const [sx, sy, sz] = item.size;
      matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
      target.setMatrixAt(index, matrix);
      other.set(item.fadeTo ?? color.bg);
      target.setColorAt(index, tone.set(item.color).lerp(other, item.fade ?? 0));
    });
    target.count = items.length;
    target.instanceMatrix.needsUpdate = true;
    if (target.instanceColor !== null) {
      target.instanceColor.needsUpdate = true;
    }
  }, [items, color.bg, capacity]);

  return (
    <instancedMesh
      key={capacity}
      ref={mesh}
      args={[undefined, undefined, capacity]}
      // The boxes move, so a fixed volume for the visibility test would be wrong.
      frustumCulled={false}
    >
      {/* A primitive: this component makes the geometry and removes it. */}
      <primitive object={geometry} attach="geometry" />
      <meshBasicMaterial vertexColors toneMapped={false} />
    </instancedMesh>
  );
}
