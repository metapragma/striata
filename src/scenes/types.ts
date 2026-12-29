import type { ComponentType, ReactElement } from "react";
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

/** A slider that lets the person take control of a parameter. */
export interface Control {
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export interface ParamSpec {
  readonly initial: number;
  /** Without a control, only the timeline can change the parameter. */
  readonly control?: Control;
}

export interface SceneStep<P extends Values, M> extends Step<P> {
  /** One or two plain sentences that are shown during the step. */
  readonly caption: string;
  /** TeX for the step. It can show numbers from the model, but must not calculate. */
  readonly formula?: (model: M) => string;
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
  /** Pure math: parameters in, model out. Lives in `math.ts`. */
  readonly model: (params: P) => M;
  /** Draws the model and nothing else. Lives in `view.tsx`. */
  readonly View: ComponentType<{ readonly model: M }>;
}

/** Everything on the page for one moment. */
export interface Frame {
  readonly stepIndex: number;
  readonly params: Values;
  readonly caption: string;
  readonly formula: string | null;
  readonly view: ReactElement;
}

export interface SceneControl extends Control {
  readonly key: string;
  readonly initial: number;
}

/** A scene that the player can show. Made by `defineScene`. */
export interface Scene {
  readonly id: string;
  readonly title: string;
  readonly source: SourceRef | null;
  /** Seconds. */
  readonly duration: number;
  readonly steps: readonly { readonly id: string; readonly start: number }[];
  readonly controls: readonly SceneControl[];
  /**
   * The picture as a pure function of time and of the values that the person
   * controls. The same arguments always give the same frame.
   */
  frame(t: number, overrides: Overrides): Frame;
}
