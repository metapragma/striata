import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { cameraBasis, cameraPosition, type OrbitPose } from "../math/camera";

/** Far enough that no object of a scene is behind the camera. Without perspective, the distance changes nothing else. */
const DISTANCE = 200;

interface CameraProps {
  readonly pose: OrbitPose;
}

/**
 * Puts the camera of the stage in the pose that the model gives. Use it in a
 * scene with the stage option `camera: "scene"`. The camera is then a part of
 * the picture like every other part: a function of the model.
 *
 * The same pose gives the place of a point in the picture with `project` from
 * `src/math/camera.ts`, so text on the page can stay at a point of the scene.
 */
export function Camera({ pose }: CameraProps) {
  const camera = useThree((state) => state.camera);
  const viewHeight = useThree((state) => state.size.height);
  const invalidate = useThree((state) => state.invalidate);
  const [tx, ty, tz] = pose.target;
  const { yaw, pitch, height } = pose;

  useLayoutEffect(() => {
    const at: OrbitPose = { target: [tx, ty, tz], yaw, pitch, height };
    const [px, py, pz] = cameraPosition(at, DISTANCE);
    const [ux, uy, uz] = cameraBasis(yaw, pitch).up;
    camera.position.set(px, py, pz);
    camera.up.set(ux, uy, uz);
    camera.lookAt(tx, ty, tz);
    // Without perspective, the zoom is the number of pixels for one world unit.
    camera.zoom = viewHeight / height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, viewHeight, invalidate, tx, ty, tz, yaw, pitch, height]);

  return null;
}
