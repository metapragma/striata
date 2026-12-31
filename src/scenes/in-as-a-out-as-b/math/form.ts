/** The places of the picture: a row for the CPU, below it the piles side by side, and below them the names. */
import { CAPTION, type Place } from "../../../math/drawing";
import type { ArrowForm } from "../../../math/outline";
import type { Program } from "./machine";

export interface Form {
  /** The middle of the pile of each program, and the width of a pile and of the CPU. */
  readonly x: Readonly<Record<Program, number>>;
  readonly width: number;
  /** The middle of the CPU, its height, and the baseline of its name. */
  readonly cpu: { readonly y: number; readonly high: number; readonly name: number };
  /** The top and the bottom of a pile. */
  readonly pile: readonly [top: number, bottom: number];
  /** The middle of the lowest note, and the way to the next one above it. */
  readonly floor: number;
  readonly next: number;
  readonly note: {
    readonly size: readonly [width: number, height: number];
    /** The space between an end of the note and its words. */
    readonly room: number;
    readonly word: number;
  };
  /** The names of the programs. They are buttons in some steps. */
  readonly names: {
    readonly y: number;
    readonly size: readonly [width: number, height: number];
    readonly word: number;
  };
  /** The arrow in the row of the CPU: its start beside the middle of the old pile, and its space to the CPU. */
  readonly arrow: { readonly start: number; readonly space: number; readonly form: ArrowForm };
  readonly radius: number;
  /** The first baseline of the notes at the bottom, and the way to the next line. Null: one line. */
  readonly text: { readonly at: Place; readonly line: number | null };
}

export const WIDE: Form = {
  x: { Music: -56.18, Game: 0, Mail: 56.18 },
  width: 51.2,
  cpu: { y: -17, high: 17, name: -27.4 },
  pile: [-3, 29],
  floor: 21.8,
  next: 12.4,
  note: { size: [46.8, 11], room: 4.6, word: 5.6 },
  names: { y: 36.6, size: [26, 8.4], word: 5.11 },
  arrow: { start: 12, space: 3, form: { width: 1.2, head: [4, 5] } },
  radius: 1.8,
  text: { at: [CAPTION[0], 48], line: null },
};

export const TALL: Form = {
  x: { Music: -26.2, Game: 0, Mail: 26.2 },
  width: 24.4,
  cpu: { y: -35.6, high: 14, name: -44.6 },
  pile: [-24, 6],
  floor: -0.8,
  next: 11,
  note: { size: [23, 9.6], room: 2, word: 3.6 },
  names: { y: 13.4, size: [20, 7.4], word: 4.4 },
  arrow: { start: 5, space: 1.8, form: { width: 0.9, head: [2.8, 3.8] } },
  radius: 1.5,
  text: { at: [-38.4, 28], line: 5 },
};
