import { Html } from "@react-three/drei";
import type { ReactNode, RefObject } from "react";
import type { Vec3 } from "../math/vec3";
import { useStage } from "./context";

interface LabelProps {
  readonly at: Vec3;
  readonly children: ReactNode;
}

/**
 * Text on the page that stays at a point of the scene. It is page text, so it
 * is sharp at any zoom, and objects in the scene never hide it.
 */
export function Label({ at, children }: LabelProps) {
  const { labels } = useStage();
  return (
    <Html
      // The fixed layer is necessary: without it, this library version shows an empty label.
      portal={labels as RefObject<HTMLElement>}
      position={[at[0], at[1], at[2]]}
      center
      zIndexRange={[10, 0]}
    >
      {children}
    </Html>
  );
}
