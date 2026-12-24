import type { ComponentType, ReactElement } from "react";
import type { Easing } from "../timeline/easing";
import type { Overrides } from "../timeline/takeover";
import type { Step, Values } from "../timeline/timeline";

/**
 * Where a scene comes from. The book itself stays on local disk in `books/`
 * (ignored by git). The repository holds only this reference.
 */
export interface SourceRef {
  /** Key of the book, for example the file name in `books/` without extension. */
  readonly book: string;
  readonly chapter: string;
  readonly pages?: readonly [first: number, last: number];
}

/** A slider for a number in a range. */
export interface SliderControl {
  readonly kind: "slider";
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

/** A switch. The value is 0 (off) or 1 (on). */
export interface ToggleControl {
  readonly kind: "toggle";
  readonly label: string;
}

/** One of some options. The value is the index of the option. */
export interface ChoiceControl {
  readonly kind: "choice";
  readonly label: string;
  readonly options: readonly string[];
  /** True: the value is a setting of the person, not control of the picture. The person keeps it when control goes back. */
  readonly sticky?: boolean;
}

/**
 * A whole number that the person types as the answer to a question of the
 * scene. The label is the question in a few words. An answer does not count
 * as control of the picture, and the person keeps it when control goes back.
 */
export interface AnswerControl {
  readonly kind: "answer";
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

/**
 * A value that the person sets in the picture itself, for example with a
 * click on an object or with a drag. It has no part in the list of controls.
 */
export interface DirectControl {
  readonly kind: "direct";
  readonly min: number;
  readonly max: number;
  /** True: the value is part of an answer. The person keeps it when control goes back. */
  readonly sticky?: boolean;
}

/** A way for the person to take control of a parameter. */
export type Control = SliderControl | ToggleControl | ChoiceControl | AnswerControl | DirectControl;

export interface ParamSpec {
  readonly initial: number;
  /** Without a control, only the timeline can change the parameter. */
  readonly control?: Control;
  /**
   * True: the parameter is a whole number with a discrete meaning, such as an
   * index or a switch. The timeline does not move it smoothly. It has its new
   * value for the whole step, or for the whole beat in a step with beats.
   */
  readonly snap?: boolean;
}

/** Words that are fixed, or words that show numbers from the model. They must not calculate. */
export type Words<M> = string | ((model: M) => string);

/** A part of a step with its own motion and its own words. */
export interface Beat<P extends Values, M> {
  /** Seconds. Must be finite and greater than 0. */
  readonly duration: number;
  /** Values at the end of the beat. A key that is not given keeps its value. */
  readonly to?: Partial<P>;
  /** Default: easeInOut. */
  readonly ease?: Easing;
  /** One or two plain sentences that are shown during the beat. */
  readonly caption: Words<M>;
  /** TeX for the beat. Default: the formula of the step. */
  readonly formula?: (model: M) => string;
  /** The controls that the person can use during the beat. Default: the controls of the step. */
  readonly controls?: readonly (keyof P & string)[];
  /**
   * The scene asks a question in this beat: the name of an answer control.
   * The duration is the time that the scene waits for the answer.
   */
  readonly ask?: keyof P & string;
}

interface StepHead<P extends Values, M> {
  /** A few words that name the step in the list of steps. */
  readonly title?: string;
  /** TeX for the step. It can show numbers from the model, but must not calculate. */
  readonly formula?: (model: M) => string;
  /** The controls that the person can use during the step. Default: all controls of the scene. */
  readonly controls?: readonly (keyof P & string)[];
}

/** A step with one motion and one caption. */
export interface PlainStep<P extends Values, M> extends Step<P>, StepHead<P, M> {
  /** One or two plain sentences that are shown during the step. */
  readonly caption: Words<M>;
}

/** A step with some beats. Each beat has its own motion and its own caption. */
export interface BeatStep<P extends Values, M> extends StepHead<P, M> {
  readonly id: string;
  readonly beats: readonly Beat<P, M>[];
}

export type SceneStep<P extends Values, M> = PlainStep<P, M> | BeatStep<P, M>;

/** What the stage gives to a scene. */
export interface StageOptions {
  /** "axes": a grid on the ground and the x, y and z axes. "none": the scene draws its own frame. */
  readonly frame: "axes" | "none";
  /**
   * "free": a camera with perspective that the person turns freely.
   * "scene": a camera without perspective. The scene directs it with the
   * `Camera` part, so the camera is a part of the model.
   */
  readonly camera: "free" | "scene";
  /**
   * Where the formula shows. "words": below the caption. "picture": large, at
   * the top right of the picture. The scene must leave room for it there.
   * Default: "words".
   */
  readonly formula?: "words" | "picture";
}

/**
 * What the author of a scene writes.
 *
 * P: the parameters, all numbers. The timeline directs them, and the person
 *    can take control of those that have a control.
 * M: the model. Everything that the view draws, calculated by pure math.
 */
export interface SceneDefinition<P extends Values, M> {
  /** Stable. Used in links and in saved progress. Do not derive it from the folder name. */
  readonly id: string;
  readonly title: string;
  readonly source: SourceRef | null;
  readonly params: { readonly [K in keyof P]: ParamSpec };
  readonly steps: readonly SceneStep<P, M>[];
  /** Default: the axes and the free camera. */
  readonly stage?: StageOptions;
  /** Pure math: parameters in, model out. Lives in `math.ts`. */
  readonly model: (params: P) => M;
  /** Draws the 3D part of the model and nothing else. Lives in `view.tsx`. */
  readonly View: ComponentType<{ readonly model: M }>;
  /** Draws the page elements that lie on the picture: text, and areas for a click. Lives in `overlay.tsx`. */
  readonly Overlay?: ComponentType<{ readonly model: M }>;
}

/** A question that the scene asks at a moment. */
export interface Question {
  /** The answer control. */
  readonly key: string;
  /** The time at which the scene goes on. */
  readonly resumeAt: number;
}

/** Everything on the page for one moment. */
export interface Frame {
  readonly stepIndex: number;
  readonly params: Values;
  readonly caption: string;
  readonly formula: string | null;
  readonly view: ReactElement;
  readonly overlay: ReactElement | null;
  /** The keys of the controls that the person can use at this moment. */
  readonly controls: readonly string[];
  readonly question: Question | null;
}

export type SceneControl = Control & {
  readonly key: string;
  readonly initial: number;
};

/** A scene that the player can show. Made by `defineScene`. */
export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly source: SourceRef | null;
  /** Seconds. */
  readonly duration: number;
  readonly steps: readonly {
    readonly id: string;
    readonly start: number;
    readonly title: string | null;
  }[];
  readonly controls: readonly SceneControl[];
  /**
   * The keys of the values that are not control of the picture: answers and
   * settings. The person keeps them when control goes back to the steps.
   */
  readonly kept: readonly string[];
  readonly stage: StageOptions;
  /**
   * The picture as a pure function of time and of the values that the person
   * controls. The same arguments always give the same frame.
   */
  frame(t: number, overrides: Overrides): Frame;
}
