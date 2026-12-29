/**
 * The 3D stage: canvas, camera, reference frame and camera control.
 *
 * This file and its neighbors are the only places that import the 3D
 * libraries. Scenes use the parts in this folder. A later change of the
 * renderer or of a library version then stays in this folder.
 */
import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { NoToneMapping, SRGBColorSpace } from "three";
import { StageContext, type StageElements } from "./context";
import { Ground } from "./Ground";

/** The point that the free camera looks at and turns about. */
const LOOK_AT: [number, number, number] = [0, 0, 1.2];

interface StageProps {
  /**
   * True while the picture changes on each display frame. The stage then draws
   * on each frame. If not, it draws only after a change, which saves power.
   */
  readonly animating?: boolean;
  /** "axes": a grid on the ground and the three axes. "none": the scene draws its own frame. */
  readonly frame?: "axes" | "none";
  /**
   * "free": a camera with perspective that the person turns freely.
   * "flat": a fixed camera without perspective that looks straight down. See `FlatCamera`.
   */
  readonly camera?: "free" | "flat";
  /** Page elements that lie on the picture: text, lines, and areas for a click. */
  readonly overlay?: ReactNode;
  readonly children: ReactNode;
}

export function Stage({
  animating = false,
  frame = "axes",
  camera = "free",
  overlay = null,
  children,
}: StageProps) {
  const container = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const elements = useMemo((): StageElements => ({ container, labels }), []);
  const flat = camera === "flat";

  return (
    <div className="stage" ref={container} data-testid="stage" data-camera={camera}>
      <Canvas
        // The picture depends on state, not on the clock. At rest, draw only after a change.
        // During playback, draw on each frame: drawing on demand then misses each second frame.
        frameloop={animating ? "always" : "demand"}
        dpr={[1, 2]}
        orthographic={flat}
        // The free camera follows the mathematical convention: z points up.
        camera={
          flat
            ? { position: [0, 0, 10], up: [0, 1, 0], near: 0.1, far: 100 }
            : { position: [6.5, -7.5, 5], up: [0, 0, 1], fov: 35, near: 0.1, far: 100 }
        }
        // No tone mapping: a token color reaches the screen unchanged.
        gl={{ antialias: true, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace }}
        style={{ touchAction: "none" }}
      >
        <StageContext value={elements}>
          {frame === "axes" && <Ground />}
          {children}
          <RedrawAfterContextRestore />
          {/* Damping would make the camera depend on history, not only on state. */}
          {flat ? (
            <FlatCamera />
          ) : (
            <OrbitControls makeDefault target={LOOK_AT} enableDamping={false} enablePan={false} />
          )}
        </StageContext>
      </Canvas>
      <div className="stage-labels" ref={labels} />
      {overlay !== null && <div className="stage-overlay">{overlay}</div>}
    </div>
  );
}

/** The height of a flat picture, in units of the scene. */
const FLAT_HEIGHT = 100;

/**
 * The camera of a flat picture. It looks straight down at the origin, with x to
 * the right and y up. One unit of the scene is one hundredth of the picture
 * height, as in the page elements that lie on the picture.
 */
function FlatCamera() {
  const camera = useThree((state) => state.camera);
  const pixels = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    // Without perspective, the zoom is the number of pixels for one unit.
    camera.zoom = pixels / FLAT_HEIGHT;
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, pixels, invalidate]);
  return null;
}

/**
 * The browser can drop the graphics context and give it back later. The
 * library then draws nothing by itself, so this part asks for one frame.
 */
function RedrawAfterContextRestore() {
  const canvas = useThree((state) => state.gl.domElement);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const redraw = () => invalidate();
    canvas.addEventListener("webglcontextrestored", redraw);
    return () => canvas.removeEventListener("webglcontextrestored", redraw);
  }, [canvas, invalidate]);
  return null;
}
