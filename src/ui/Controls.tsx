import { useId, useState } from "react";
import { type PlayerStore, usePlayer } from "../player/store";
import type {
  AnswerControl,
  ChoiceControl,
  Scene,
  SceneControl,
  SliderControl,
  ToggleControl,
} from "../scenes/types";
import { formatNumber } from "./format";

interface ControlsProps {
  readonly scene: Scene;
  readonly store: PlayerStore;
}

/**
 * The controls that the scene offers at this moment: sliders, switches and
 * choices for the parameters, and the question of the scene if it asks one.
 * A control follows the timeline until the person uses it.
 */
export function Controls({ scene, store }: ControlsProps) {
  const t = usePlayer(store, (player) => player.t);
  const overrides = usePlayer(store, (player) => player.overrides);
  const { takeControl, release, keepOnly, goOn, pause } = store.getState();
  // The values that the picture uses now.
  const { params, controls: offered, question } = scene.frame(t, overrides);
  // An answer is not control of the picture.
  const inControl = scene.controls.some(
    (control) => !scene.kept.includes(control.key) && Object.hasOwn(overrides, control.key),
  );
  const asked = scene.controls.find(
    (control): control is SceneControl & AnswerControl =>
      control.kind === "answer" && control.key === question?.key,
  );

  if (scene.controls.length === 0) {
    return null;
  }
  // A scene that only asks questions has nothing to give back.
  const canControl = scene.controls.some((control) => !scene.kept.includes(control.key));
  if (!canControl && asked === undefined) {
    return null;
  }

  return (
    <section className="controls" aria-label="Parameters">
      {asked !== undefined && question !== null && (
        <Ask
          // A new question starts with an empty field.
          key={asked.key}
          control={asked}
          answer={overrides[asked.key]}
          onEdit={pause}
          onAnswer={(value) => {
            if (value === null) {
              // The field is empty: a number from before goes. An answer in the picture stays.
              keepOnly(Object.keys(overrides).filter((key) => key !== asked.key));
              goOn(question.resumeAt);
            } else {
              goOn(question.resumeAt, { [asked.key]: value });
            }
          }}
          onShow={() => {
            // "Show me" is no answer. The number goes, and so does each part of an
            // answer that the person gave in the picture.
            const answer = scene.controls
              .filter(
                (control) =>
                  control.key === asked.key ||
                  (control.kind === "direct" &&
                    control.sticky === true &&
                    offered.includes(control.key)),
              )
              .map((control) => control.key);
            keepOnly(Object.keys(overrides).filter((key) => !answer.includes(key)));
            goOn(question.resumeAt);
          }}
        />
      )}
      {scene.controls
        .filter((control) => offered.includes(control.key))
        .map((control) => {
          const value = params[control.key] ?? control.initial;
          const onChange = (next: number) => takeControl(control.key, next);
          if (control.kind === "slider") {
            return <Slider key={control.key} control={control} value={value} onChange={onChange} />;
          }
          if (control.kind === "toggle") {
            return <Toggle key={control.key} control={control} value={value} onChange={onChange} />;
          }
          if (control.kind === "choice") {
            return <Choice key={control.key} control={control} value={value} onChange={onChange} />;
          }
          // An answer has its own form above. A direct control is set in the picture.
          return null;
        })}
      {/* Not `disabled`: a button that becomes disabled loses the focus of the keyboard. */}
      {canControl && (
        <>
          <button type="button" aria-disabled={!inControl} onClick={release}>
            Give control back
          </button>
          <p className="hint" data-testid="control-state" aria-live="polite">
            {inControl ? "You control the picture." : "The steps control the picture."}
          </p>
        </>
      )}
    </section>
  );
}

interface WidgetProps<C> {
  readonly control: C;
  readonly value: number;
  readonly onChange: (value: number) => void;
}

function Slider({ control, value, onChange }: WidgetProps<SliderControl>) {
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
      <output htmlFor={id}>{formatNumber(value, decimalsOf(control.step))}</output>
    </div>
  );
}

/** The count of decimals that shows every value of a slider with this step: 0 for 1, 2 for 0.01. At most 3. */
function decimalsOf(step: number): number {
  for (let decimals = 0; decimals < 3; decimals += 1) {
    const scaled = step * 10 ** decimals;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-9) {
      return decimals;
    }
  }
  return 3;
}

function Toggle({ control, value, onChange }: WidgetProps<ToggleControl>) {
  const on = value >= 0.5;
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={on}
        onChange={(event) => onChange(event.currentTarget.checked ? 1 : 0)}
      />
      <span>{control.label}</span>
    </label>
  );
}

function Choice({ control, value, onChange }: WidgetProps<ChoiceControl>) {
  const name = useId();
  const chosen = Math.round(value);
  return (
    <fieldset className="choice">
      <legend>{control.label}</legend>
      {control.options.map((option, index) => (
        <label key={option}>
          <input
            type="radio"
            name={name}
            checked={index === chosen}
            onChange={() => onChange(index)}
          />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface AskProps {
  readonly control: AnswerControl;
  /** The answer that the person gave before, if any. */
  readonly answer: number | undefined;
  /** The person starts to type. The scene must not go on by itself now. */
  readonly onEdit: () => void;
  /** The person answers with a number. Null: the field has no valid number, and the scene goes on. */
  readonly onAnswer: (value: number | null) => void;
  /** The person asks the scene to go on without an answer. */
  readonly onShow: () => void;
}

/**
 * The question of the scene: a field for a whole number or a button for each
 * possible answer, and a way to go on without an answer.
 */
function Ask({ control, answer, onEdit, onAnswer, onShow }: AskProps) {
  const id = useId();
  // The text in the field while the person types. It is not a part of the picture.
  const [text, setText] = useState(answer === undefined ? "" : String(answer));
  const typed = text.trim() === "" ? Number.NaN : Number(text);
  const valid = Number.isInteger(typed) && typed >= control.min && typed <= control.max;
  if (control.options !== undefined) {
    return (
      <fieldset className="ask" data-testid="ask">
        <legend>{control.label}</legend>
        <div className="ask-row">
          {control.options.map((option, index) => (
            <button
              key={option}
              type="button"
              className="primary"
              aria-pressed={answer === control.min + index}
              onClick={() => onAnswer(control.min + index)}
            >
              {option}
            </button>
          ))}
          <button type="button" onClick={onShow}>
            Show me
          </button>
        </div>
      </fieldset>
    );
  }
  return (
    <form
      className="ask"
      data-testid="ask"
      onSubmit={(event) => {
        event.preventDefault();
        onAnswer(valid ? typed : null);
      }}
    >
      <label htmlFor={id}>{control.label}</label>
      <div className="ask-row">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={control.min}
          max={control.max}
          step={1}
          value={text}
          onChange={(event) => {
            onEdit();
            setText(event.currentTarget.value);
          }}
        />
        <button type="submit" className="primary">
          Check
        </button>
        <button type="button" onClick={onShow}>
          Show me
        </button>
      </div>
    </form>
  );
}
