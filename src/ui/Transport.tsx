import { useRef } from "react";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { previousStop } from "../timeline/stops";
import { useFocusAfterRemoval } from "./focus";
import { formatNumber } from "./format";

/** A space as wide as a digit. With it, the time has the same width at each moment, so nothing beside it moves. */
const FIGURE_SPACE = "\u2007";

interface TransportProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/** Play, stop, go to a step, and scrub. */
export function Transport({ scene, store }: TransportProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const duration = usePlayer(store, (player) => player.duration);
  const playing = usePlayer(store, (player) => player.playing);
  const { toggle, seek, pause } = store.getState();
  const play = useRef<HTMLButtonElement>(null);
  useFocusAfterRemoval(play);
  const { steps } = scene;
  const { stepIndex } = scene.frame(t, overrides);
  const starts = steps.map((step) => step.start);
  const end = formatNumber(duration, 1);

  return (
    <section className="transport" aria-label="Playback">
      <div className="transport-buttons">
        <button type="button" onClick={() => seek(previousStop(starts, t))}>
          Previous step
        </button>
        <button ref={play} type="button" className="primary" onClick={toggle}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={() => seek(starts[stepIndex + 1] ?? duration)}>
          Next step
        </button>
        <ol className="steps" aria-label="Steps">
          {steps.map((step, index) => (
            <li key={step.id}>
              <button
                type="button"
                aria-label={`Step ${index + 1}: ${step.id}`}
                aria-current={index === stepIndex ? "step" : undefined}
                data-step-id={step.id}
                data-start={step.start}
                data-end={step.end}
                onClick={() => seek(step.start)}
              >
                {index + 1}
              </button>
            </li>
          ))}
        </ol>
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
