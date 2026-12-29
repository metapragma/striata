/**
 * The 3D stage: canvas, camera, reference frame and camera control.
 *
 * This file and its neighbors are the only places that import the 3D
 * libraries. Scenes use the parts in this folder. A later change of the
 * renderer or of a library version then stays in this folder.
 */
import { OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NoToneMapping, SRGBColorSpace } from "three";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { StageContext, type StageElements } from "./context";
import { Ground } from "./Ground";
import { usePhone } from "./phone";

/**
 * The point that the free camera looks at and turns about. It is above the
 * origin, so that a caption at the top of the picture is over the z axis.
 */
const LOOK_AT: [number, number, number] = [0, 0, 1.6];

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
  /** True: on a phone the picture is 4 wide and 5 high. */
  readonly tall?: boolean;
  /** Page elements that lie on the picture: text, lines, and areas for a click. */
  readonly overlay?: ReactNode;
  /** What the canvas shows. Null: the picture is only the overlay, and there is no canvas. */
  readonly children: ReactNode;
}

export function Stage({
  animating = false,
  frame = "axes",
  camera = "free",
  tall = false,
  overlay = null,
  children,
}: StageProps) {
  const container = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const form = usePhone() && tall ? "tall" : "wide";
  const elements = useMemo((): StageElements => ({ container, labels, tall, form }), [tall, form]);
  const flat = camera === "flat";
  const [fault, setFault] = useState<string | null>(null);

  const canvas = children !== null && (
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
          : { position: [7.6, -8.8, 6.2], up: [0, 0, 1], fov: 35, near: 0.1, far: 100 }
      }
      // No tone mapping: a token color reaches the screen unchanged.
      gl={{ antialias: true, toneMapping: NoToneMapping, outputColorSpace: SRGBColorSpace }}
      // A finger turns the free camera. On a flat picture, it scrolls the page.
      style={{ touchAction: flat ? "auto" : "none" }}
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
  );

  return (
    <>
      <div
        className="stage"
        ref={container}
        data-testid="stage"
        data-camera={camera}
        data-form={form}
      >
        {/* Without WebGL, the canvas throws an error. The words, the text of the picture and the playback part stay. */}
        <ErrorBoundary fallback={() => null} onError={setFault}>
          {canvas}
        </ErrorBoundary>
        <div className="stage-labels" ref={labels} />
        {overlay !== null && (
          <StageContext value={elements}>
            <div className="stage-overlay">{overlay}</div>
          </StageContext>
        )}
      </div>
      {fault !== null && <NoCanvas reason={fault} />}
    </>
  );
}

/** In place of the canvas. It is below the picture, because the text of the picture still shows. */
function NoCanvas({ reason }: { readonly reason: string }) {
  const hasWebGL = useMemo(
    () => document.createElement("canvas").getContext("webgl2") !== null,
    [],
  );
  return (
    <p className="message" role="alert">
      {hasWebGL
        ? `A part of this picture has an error. ${reason}`
        : "This browser cannot draw a part of this picture. The part needs WebGL."}
    </p>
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
