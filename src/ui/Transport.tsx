import { useRef } from "react";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import type { Stop } from "../timeline/playback";
import { previousStop } from "../timeline/stops";
import { useFocusAfterRemoval } from "./focus";
import { formatNumber } from "./format";

/** A space as wide as a digit. With it, the time has the same width at each moment, so nothing beside it moves. */
const FIGURE_SPACE = "\u2007";

interface TransportProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
  /** Where the person goes from the end of the scene. The title shows if there is room for it. */
  readonly after: { readonly name: string; readonly href: string; readonly title?: string };
}

/** For a person whose system asks for less motion, a step starts with its first motion done. */
function withoutMotion({ start, still }: Stop): Stop {
  const less = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { start: less ? still : start, still };
}

/** Play, stop, go to a step, and scrub. At the end, "Next step" leads to the next scene. */
export function Transport({ scene, store, after }: TransportProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const duration = usePlayer(store, (player) => player.duration);
  const playing = usePlayer(store, (player) => player.playing);
  const { toggle, seek, pause } = store.getState();
  const go = (stop: Stop) => store.getState().goTo(withoutMotion(stop));
  const play = useRef<HTMLButtonElement>(null);
  const forward = useRef<HTMLAnchorElement>(null);
  const atEnd = t >= duration;
  // "Next step" goes away at the end, and the link in its place gets the focus.
  useFocusAfterRemoval(atEnd ? forward : play);
  const { steps } = scene;
  const { stepIndex } = scene.frame(t, overrides);
  const theEnd = { start: duration, still: duration };
  const end = formatNumber(duration, 1);

  return (
    <section className="transport" aria-label="Playback">
      <div className="transport-buttons">
        <button type="button" onClick={() => go(previousStop(steps, t))}>
          Previous step
        </button>
        <button ref={play} type="button" className="primary" onClick={toggle}>
          {playing ? "Pause" : "Play"}
        </button>
        {atEnd ? (
          <a ref={forward} className="button forward" href={after.href}>
            {after.name}
          </a>
        ) : (
          <button
            type="button"
            className="forward"
            onClick={() => go(steps[stepIndex + 1] ?? theEnd)}
          >
            Next step
          </button>
        )}
        <ol className="steps" aria-label="Steps">
          {steps.map((step, index) => (
            <li key={step.id}>
              <button
                type="button"
                aria-label={`Step ${index + 1}: ${step.id}`}
                aria-current={index === stepIndex ? "step" : undefined}
                data-step-id={step.id}
                data-start={step.start}
                data-still={step.still}
                data-end={step.end}
                onClick={() => go(step)}
              >
                {index + 1}
              </button>
            </li>
          ))}
        </ol>
        {atEnd && after.title !== undefined && (
          <span className="transport-after">
            <span>Next: {after.title}</span>
          </span>
        )}
        <span className="transport-status" data-testid="status">
          {formatNumber(t, 1).padStart(end.length, FIGURE_SPACE)} s of {end} s
        </span>
      </div>
      <input
        type="range"
        className="scrubber"
        aria-label="Time in seconds"
        min={0}
        max={duration}
        step="any"
        value={t}
        onChange={(event) => {
          pause();
          seek(event.currentTarget.valueAsNumber);
        }}
      />
    </section>
  );
}
