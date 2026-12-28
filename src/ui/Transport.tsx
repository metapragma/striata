import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene } from "../scenes/types";
import { nextStop, previousStop } from "../timeline/stops";
import { formatNumber } from "./format";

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
  const { steps } = scene;
  const { stepIndex } = scene.frame(t, overrides);
  const starts = steps.map((step) => step.start);

  return (
    <section className="transport" aria-label="Playback">
      <div className="transport-buttons">
        <button type="button" onClick={() => seek(previousStop(starts, t))}>
          Previous step
        </button>
        <button type="button" className="primary" onClick={toggle}>
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={() => seek(nextStop(starts, t, duration))}>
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
          {formatNumber(t, 1)} s of {formatNumber(duration, 1)} s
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
