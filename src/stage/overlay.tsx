/**
 * Page elements that lie on the picture of a scene: text at a point, an area
 * for a click, and a surface for a drag that turns the camera.
 *
 * A place in the picture is a pair of numbers from the middle of the picture,
 * x to the right and y down, in hundredths of the picture height. A scene
 * calculates such a place in its model, with `project` from
 * `src/math/camera.ts`. Text is page text, so it is sharp at any size, and it
 * grows and shrinks with the picture.
 */
import { type PointerEvent, type ReactNode, useRef } from "react";
import { together } from "../math/hull";

export type Place = readonly [x: number, y: number];

function at([x, y]: Place): { left: string; top: string } {
  return { left: `calc(50% + ${x}cqh)`, top: `calc(50% + ${y}cqh)` };
}

interface TagProps {
  readonly at: Place;
  /** Which point of the text is at the place. Default: the middle. */
  readonly anchor?: "start" | "middle" | "end";
  /** From 0 (not visible) to 1. Default: 1. */
  readonly strength?: number;
  readonly className?: string;
  readonly children: ReactNode;
}

/** Text at a place in the picture. */
export function Tag({ at: place, anchor = "middle", strength = 1, className, children }: TagProps) {
  return (
    <span
      className={`tag tag-${anchor}${className === undefined ? "" : ` ${className}`}`}
      style={{ ...at(place), opacity: strength }}
    >
      {children}
    </span>
  );
}

interface HitProps {
  /** The corners of the area, in order around it. */
  readonly corners: readonly Place[];
  /**
   * More outlines that belong to the area, each with its corners in order
   * around it. For example the posts that stand on a cell. The area is all the
   * outlines together.
   */
  readonly raised?: readonly (readonly Place[])[];
  /** What a click does, in words. A screen reader reads it. */
  readonly label: string;
  /** True or false for an area that works as a switch. */
  readonly pressed?: boolean;
  /** False: the Tab key does not stop here. Default: true. */
  readonly tabStop?: boolean;
  readonly className?: string;
  readonly onPress: () => void;
}

/** An area of the picture that the person can click. It draws nothing but a light mark under the pointer. */
export function Hit({
  corners,
  raised = [],
  label,
  pressed,
  tabStop = true,
  className,
  onPress,
}: HitProps) {
  const line = raised.length === 0 ? corners : together([corners, ...raised]);
  const xs = line.map(([x]) => x);
  const ys = line.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(Math.max(...xs) - left, 1e-6);
  const height = Math.max(Math.max(...ys) - top, 1e-6);
  const outline = line
    .map(([x, y]) => `${((x - left) / width) * 100}% ${((y - top) / height) * 100}%`)
    .join(", ");
  return (
    <button
      type="button"
      className={`hit${className === undefined ? "" : ` ${className}`}`}
      aria-label={label}
      aria-pressed={pressed}
      tabIndex={tabStop ? 0 : -1}
      style={{
        ...at([left, top]),
        width: `${width}cqh`,
        height: `${height}cqh`,
        clipPath: `polygon(nonzero, ${outline})`,
      }}
      onClick={onPress}
    />
  );
}

interface TurnProps {
  /** The angles of the camera now. The unit is the choice of the scene: degrees or radians. */
  readonly yaw: number;
  readonly pitch: number;
  /** A drag over the full height of the picture turns the camera by this angle, in the same unit. */
  readonly fullDrag: number;
  readonly yawRange: readonly [min: number, max: number];
  readonly pitchRange: readonly [min: number, max: number];
  /** Absent: the person cannot turn the camera at this moment. */
  readonly onTurn?: ((yaw: number, pitch: number) => void) | undefined;
  readonly children?: ReactNode;
}

/** A pointer that moves less than this many pixels makes a click, not a drag. */
const DRAG_START = 4;

interface Drag {
  readonly pointer: number;
  readonly x: number;
  readonly y: number;
  /** The angles when the drag became active. Before that, the timeline can still move the camera. */
  yaw: number;
  pitch: number;
  active: boolean;
}

function clamp(value: number, [min, max]: readonly [number, number]): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * A surface over the picture. A drag on it turns the camera: it reports the
 * new angles, and the scene decides what to do with them. The surface keeps
 * no angle itself, so the picture still depends only on the model.
 */
export function Turn({ yaw, pitch, fullDrag, yawRange, pitchRange, onTurn, children }: TurnProps) {
  const drag = useRef<Drag | null>(null);
  const active = onTurn !== undefined;

  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (active && event.button === 0) {
      drag.current = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        yaw,
        pitch,
        active: false,
      };
    }
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (from === null || from.pointer !== event.pointerId || onTurn === undefined) {
      return;
    }
    // The button went up outside the picture, so the surface got no event for it.
    if (event.pointerType === "mouse" && event.buttons % 2 === 0) {
      drag.current = null;
      return;
    }
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (!from.active) {
      if (Math.hypot(dx, dy) < DRAG_START) {
        return;
      }
      from.active = true;
      from.yaw = yaw;
      from.pitch = pitch;
      // From now on the surface gets all events of this pointer, so a button under it gets no click.
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const perPixel = fullDrag / Math.max(event.currentTarget.clientHeight, 1);
    onTurn(
      clamp(from.yaw - dx * perPixel, yawRange),
      clamp(from.pitch + dy * perPixel, pitchRange),
    );
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointer === event.pointerId) {
      drag.current = null;
    }
  };

  return (
    <div
      className={`turn${active ? " turn-on" : ""}`}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {children}
    </div>
  );
}
