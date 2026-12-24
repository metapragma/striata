import { useLayoutEffect, useMemo, useRef } from "react";
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  InstancedBufferAttribute,
  type InstancedMesh,
  Matrix4,
  type WebGLProgramParametersWithUniforms,
} from "three";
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
  /**
   * From 0 to 1. 0 or absent: the box is solid. Above 0: the box is like
   * glass, and the objects behind it show through. 1: it cannot be seen.
   */
  readonly clear?: number;
}

interface BoxesProps {
  /**
   * The boxes that are like glass are drawn in the order of this list, after
   * all solid boxes. Give the ones that are far from the camera first.
   */
  readonly items: readonly BoxItem[];
}

/** Brightness of the faces of a box, in the order +x, -x, +y, -y, +z, -z, for the full shade. */
const FACE_SHADE = [0.78, 0.78, 0.6, 0.6, 1, 0.5] as const;
/** The count of boxes grows in blocks of this size, so that the mesh is not made again for each box. */
const BLOCK = 256;

/**
 * Many boxes with their edges along the axes, drawn in two calls: the solid
 * boxes, then the boxes that are like glass. Lines, tiles and posts of a scene
 * are all boxes. The colors are flat: a token color reaches the screen
 * unchanged, except on the sides of a box if the token `--face-shade` is
 * greater than 0.
 */
export function Boxes({ items }: BoxesProps) {
  const [solid, glass] = useMemo(
    () => [items.filter((item) => !isGlass(item)), items.filter(isGlass)],
    [items],
  );
  return (
    <>
      <Layer items={solid} glass={false} />
      <Layer items={glass} glass />
    </>
  );
}

function isGlass(item: BoxItem): boolean {
  return (item.clear ?? 0) > 0;
}

interface LayerProps {
  readonly items: readonly BoxItem[];
  readonly glass: boolean;
}

/** The boxes of one kind, as one mesh. */
function Layer({ items, glass }: LayerProps) {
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
    box.setAttribute(COVER, new InstancedBufferAttribute(new Float32Array(capacity).fill(1), 1));
    return box;
  }, [faceShade, capacity]);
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
    const cover = geometry.getAttribute(COVER);
    items.forEach((item, index) => {
      const [x, y, z] = item.center;
      const [sx, sy, sz] = item.size;
      matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
      target.setMatrixAt(index, matrix);
      other.set(item.fadeTo ?? color.bg);
      target.setColorAt(index, tone.set(item.color).lerp(other, item.fade ?? 0));
      cover.setX(index, 1 - (item.clear ?? 0));
    });
    target.count = items.length;
    target.instanceMatrix.needsUpdate = true;
    cover.needsUpdate = true;
    if (target.instanceColor !== null) {
      target.instanceColor.needsUpdate = true;
    }
  }, [items, color.bg, capacity, geometry]);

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
      {glass ? (
        // Glass hides nothing, so it writes no depth. The solid boxes in front of it still hide it.
        <meshBasicMaterial
          vertexColors
          toneMapped={false}
          transparent
          depthWrite={false}
          onBeforeCompile={coverEachBox}
        />
      ) : (
        <meshBasicMaterial vertexColors toneMapped={false} />
      )}
    </instancedMesh>
  );
}

/** The vertex attribute with one number for each box: how much of what is behind the box it covers. */
const COVER = "cover";

/** three.js has one opacity for a material. This adds one for each box. */
function coverEachBox(shader: WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>\nattribute float ${COVER};\nvarying float vCover;`,
    )
    .replace("#include <begin_vertex>", `#include <begin_vertex>\nvCover = ${COVER};`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vCover;")
    .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vCover;");
}
