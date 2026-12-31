import type { ComponentType, ReactElement } from "react";
import type { Easing } from "../timeline/easing";
import type { Overrides } from "../timeline/takeover";
import type { Step, Values } from "../timeline/timeline";
import type { BookKey } from "./books";

/** The first and the last page. They are the same for one page. */
export type PageRange = readonly [first: number, last: number];

/**
 * Where a scene comes from. The book itself stays on local disk in `books/`
 * (ignored by git). The repository holds only this reference.
 */
export interface SourceRef {
  /** The key of the book in `books.ts`. */
  readonly book: BookKey;
  /** The number of the chapter first, then the sections: "14, section 14.3.3". */
  readonly chapter: string;
  /** One part of the book, or a list of parts. */
  readonly pages?: PageRange | readonly PageRange[];
}

/**
 * The facts of a scene that the app needs before it loads the scene. Lives in
 * `listing.ts` of the scene folder. The start page loads this file of every scene,
 * so the file imports nothing but this type. `scene.ts` takes the id, the title and
 * the source from here: `defineScene({ ...listing, ... })`.
 */
export interface SceneListing {
  /** Stable. Used in links and in saved progress. Do not derive it from the folder name. */
  readonly id: string;
  readonly title: string;
  /** The question that the scene answers, in one short sentence. */
  readonly question: string;
  /**
   * One book, or a list of books. The first chapter of each book is the place of the
   * scene on the start page. Null only for a sample scene. The start page does not
   * show a sample.
   */
  readonly source: SourceRef | readonly SourceRef[] | null;
  /**
   * The ids of the scenes that a person must see before this one. The start page puts
   * them before this scene in a chapter. A scene that is not built yet can be here too.
   */
  readonly first: readonly string[];
  /**
   * The order in a chapter, from the smallest number to the largest. Two scenes can have
   * the same number: then the id decides. So two new scenes never block each other.
   */
  readonly place: number;
  /** The length of the scene in whole seconds. A test compares it with the steps. */
  readonly seconds: number;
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
}

/**
 * A whole number that the person gives as the answer to a question of the
 * scene. The label is the question in a few words. An answer does not count
 * as control of the picture, and the person keeps it when control goes back.
 * A click area of the picture can give the answer too, and then the scene goes on.
 */
export interface AnswerControl {
  readonly kind: "answer";
  readonly label: string;
  readonly min: number;
  readonly max: number;
  /**
   * The possible answers in words, one for each number from `min` to `max`. The
   * person presses one of them. Without this list, the person types the number.
   */
  readonly options?: readonly string[];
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
   * "flat": a fixed camera without perspective, for a flat picture. One unit is
   * one hundredth of the picture height. See `src/math/drawing.ts`.
   */
  readonly camera: "free" | "flat";
  /**
   * Where the formula shows. "words": below the caption. "picture": large, at
   * the top of the picture, in the middle. The scene must leave room for it
   * there. On a phone, it is below the caption in both cases, because it is too
   * small in the picture.
   * Default: "words".
   */
  readonly formula?: "words" | "picture";
  /**
   * Where the caption shows. "words": beside the picture. "picture": as one
   * large sentence at the upper left of the picture, with at most about 35
   * letters. The scene must leave room for it there, and it cannot have the
   * formula in the picture too. The picture is then as wide as the page. On a
   * phone, the caption is below the picture in both cases.
   * Default: "words".
   */
  readonly caption?: "words" | "picture";
  /**
   * True: on a phone the picture is 4 wide and 5 high, so x goes from -40 to
   * 40. The model gives a second drawing for this form, and `DrawingBoxes` and
   * `DrawingPage` get it as `tall`. Only for a flat picture.
   */
  readonly tall?: boolean;
}

/**
 * What the author of a scene writes.
 *
 * P: the parameters, all numbers. The timeline directs them, and the person
 *    can take control of those that have a control.
 * M: the model. Everything that the view draws, calculated by pure math.
 */
export interface SceneDefinition<P extends Values, M>
  extends Pick<SceneListing, "id" | "title" | "source"> {
  readonly params: { readonly [K in keyof P]: ParamSpec };
  readonly steps: readonly SceneStep<P, M>[];
  /** Default: the axes and the free camera. */
  readonly stage?: StageOptions;
  /** Pure math: parameters in, model out. Lives in `math.ts`. */
  readonly model: (params: P) => M;
  /**
   * Draws the 3D part of the model, or the boxes of a flat drawing, and nothing
   * else. Lives in `view.tsx`. A scene without it has only page elements in its
   * picture. Then the page makes no canvas, and it needs no WebGL.
   */
  readonly View?: ComponentType<{ readonly model: M }>;
  /** Draws the page elements that lie on the picture: text, lines, and areas for a click. Lives in `overlay.tsx`. */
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
  /**
   * How the caption changes while the scene plays. `comes` goes from 0 to 1 at its
   * start, and `goes` goes from 1 to 0 at its end. Only the letters from `from` on
   * change: the words before them are also in the caption before or after this one.
   * A scene at rest shows all of the caption.
   */
  readonly change: { readonly from: number; readonly comes: number; readonly goes: number };
  readonly formula: string | null;
  readonly view: ReactElement | null;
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
  /** One for each book. Empty for a scene without a book. */
  readonly sources: readonly SourceRef[];
  /** Seconds. */
  readonly duration: number;
  readonly steps: readonly {
    readonly id: string;
    /** The moment to which the buttons go. In the last step, it is the first one that offers a control. */
    readonly start: number;
    /**
     * The first moment from `start` at which the picture stands still. A link goes there. After a
     * button, a film that stood runs to this moment and stands there again.
     */
    readonly still: number;
    /** The time at which the next step begins. */
    readonly end: number;
    readonly title: string | null;
  }[];
  readonly controls: readonly SceneControl[];
  /**
   * The keys of the values that are not control of the picture: the parts of
   * an answer. The person keeps them when control goes back to the steps.
   */
  readonly kept: readonly string[];
  readonly stage: StageOptions;
  /** True: the picture has a part on the canvas. See `View` in `SceneDefinition`. */
  readonly canvas: boolean;
  /**
   * True: the person needs more than the picture, because the scene has a formula
   * or a control that is not in the picture. The page keeps room for it in the window.
   */
  readonly more: boolean;
  /** True: a step or a beat has a formula. If not, the page keeps no room for one. */
  readonly formulas: boolean;
  /**
   * The picture as a pure function of time and of the values that the person
   * controls. The same arguments always give the same frame.
   */
  frame(t: number, overrides: Overrides): Frame;
}
