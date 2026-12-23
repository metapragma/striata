import { useId } from "react";
import { type PlayerStore, usePlayer } from "../player/store";
import type { Scene, SceneControl } from "../scenes/types";
import { formatNumber } from "./format";

interface ControlsProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * Sliders for the parameters that the person can take control of. A slider
 * follows the timeline until the person moves it.
 */
export function Controls({ scene, store }: ControlsProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const { takeControl, release } = store.getState();
  const { controls } = scene;
  // The values that the picture uses now.
  const { params } = scene.frame(t, overrides);
  const inControl = Object.keys(overrides).length > 0;

  if (controls.length === 0) {
    return null;
  }

  return (
    <section className="controls" aria-label="Parameters">
      {controls.map((control) => (
        <Slider
          key={control.key}
          control={control}
          value={params[control.key] ?? control.initial}
          onChange={(value) => takeControl(control.key, value)}
        />
      ))}
      <button type="button" disabled={!inControl} onClick={release}>
        Give control back
      </button>
      <p className="hint" data-testid="control-state" aria-live="polite">
        {inControl ? "You control the picture." : "The steps control the picture."}
      </p>
    </section>
  );
}

interface SliderProps {
  readonly control: SceneControl;
  readonly value: number;
  readonly onChange: (value: number) => void;
}

function Slider({ control, value, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{control.label}</label>
      <input
        id={id}
        type="range"
        min={control.min}
        max={control.max}
        step={control.step}
        value={value}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
      <output htmlFor={id}>{formatNumber(value, 2)}</output>
    </div>
  );
}
