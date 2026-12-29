import { addAfterEffect, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useStage } from "./context";

interface FrameProbeProps {
  /** Identifies the state that the scene around this probe shows. */
  readonly stamp: string;
}

/**
 * Reports which state is on screen. Put it next to the view, in the same
 * component, so that both change in the same update.
 *
 * After a frame is drawn, the stage element gets `data-drawn="<stamp>"`. A
 * screenshot test waits until `data-drawn` equals `data-stamp`: then the
 * picture on screen is the picture of the state that the page shows.
 */
export function FrameProbe({ stamp }: FrameProbeProps) {
  const { container } = useStage();
  const invalidate = useThree((state) => state.invalidate);
  const committed = useRef(stamp);
  const drawing = useRef(false);

  useLayoutEffect(() => {
    // The scene graph now holds this state. Ask for a frame, also if no 3D property changed.
    committed.current = stamp;
    invalidate();
  }, [stamp, invalidate]);

  useFrame(() => {
    drawing.current = true;
  });

  useLayoutEffect(
    () =>
      addAfterEffect(() => {
        if (drawing.current) {
          drawing.current = false;
          container.current?.setAttribute("data-drawn", committed.current);
        }
      }),
    [container],
  );

  return null;
}

/**
 * The same report for a picture without a canvas. The page draws all of it, so
 * it is on screen when the page has changed.
 */
export function PageProbe({ stamp }: FrameProbeProps) {
  const { container } = useStage();
  useEffect(() => container.current?.setAttribute("data-drawn", stamp), [container, stamp]);
  return null;
}
