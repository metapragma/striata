/**
 * The measures of the letters in the two fonts of a picture. With them, a model
 * knows where the letters of a text start and end, and where its baseline is.
 *
 * The numbers come from the font files: the width of a letter from the table
 * `hmtx`, its empty space from the box around its outline, and the baseline from
 * the table `hhea`. `e2e/fonts.spec.ts` compares them with the browser.
 * The browser moves some pairs of letters a little closer together, for example
 * "Ky". The numbers do not know this, so a text can be up to a fiftieth shorter.
 *
 * Pure: no graphics, no DOM.
 */

/** "picture": Newsreader, weight 330, optical size 72. "text": Hanken Grotesk, weight 430. */
export type Font = "picture" | "text";

/** All numbers are for the size 1. */
export interface Letter {
  /** From the start of the letter to the start of the next one. */
  readonly width: number;
  /** The empty space in this width, at the left and at the right of the letter. Below 0: it goes over its end. */
  readonly left: number;
  readonly right: number;
}

/**
 * How far the baseline is below the middle of a text, for the size 1: half of
 * the ascent minus the descent. Newsreader has 1470 and 530 of 2000, and Hanken
 * Grotesk has 1000 and 303 of 1000.
 */
export const BASELINE: Readonly<Record<Font, number>> = { picture: 0.235, text: 0.3485 };

/** The signs from the space to "~", in the order of their codes. Each number is a thousandth of the size. */
const FIRST_SIGN = 32;
const MEASURES: Readonly<Record<Font, Readonly<Record<keyof Letter, readonly number[]>>>> = {
  picture: {
    width: [
      234, 246, 300, 600, 600, 786, 739, 168, 264, 264, 382, 575, 204, 306, 214, 390, 600, 600, 600,
      600, 600, 600, 600, 600, 600, 600, 243, 256, 575, 575, 575, 464, 891, 720, 630, 706, 760, 650,
      586, 760, 798, 321, 368, 727, 602, 992, 774, 792, 610, 792, 662, 542, 694, 774, 704, 1004,
      721, 694, 634, 278, 390, 278, 575, 410, 500, 502, 568, 470, 582, 489, 349, 487, 574, 255, 233,
      552, 248, 866, 582, 564, 582, 566, 372, 408, 342, 564, 564, 794, 548, 558, 461, 285, 226, 284,
      575,
    ],
    left: [
      0, 66, 46, 3, 69, 33, 57, 46, 42, 28, 65, 82, 32, 57, 48, 29, 45, 100, 51, 78, 18, 74, 71, 78,
      58, 53, 63, 62, 72, 82, 85, 28, 41, -9, 32, 48, 32, 32, 32, 48, 32, 32, 8, 32, 32, 16, 26, 48,
      32, 48, 32, 41, 21, 16, -17, -11, -2, -10, 32, 96, 28, 12, 94, 0, 106, 43, -11, 39, 38, 39,
      11, 2, 0, 21, 3, 0, 1, 19, 19, 38, 15, 38, 19, 34, 20, -6, -8, -3, 2, -5, 30, 21, 97, 21, 81,
    ],
    right: [
      0, 64, 44, 4, 77, 33, 2, 44, 28, 42, 39, 82, 46, 57, 49, 28, 45, 75, 52, 86, 25, 82, 55, 58,
      59, 71, 63, 68, 85, 82, 72, 41, 25, -16, 42, 34, 49, 24, 14, 35, 32, 32, 20, -11, 12, 13, 27,
      48, 24, -50, -21, 49, 21, 18, -8, -8, -5, 1, 24, 12, 29, 96, 94, 0, 235, -10, 39, 17, 3, 24,
      -87, 0, 14, 17, 60, -10, 17, 15, 14, 38, 39, 1, 7, 41, -4, 2, 5, 2, -2, 1, 16, 22, 97, 21, 81,
    ],
  },
  text: {
    width: [
      260, 241, 341, 699, 560, 746, 687, 176, 228, 228, 398, 560, 240, 327, 240, 418, 560, 560, 560,
      560, 560, 560, 560, 560, 560, 560, 240, 240, 560, 560, 560, 516, 874, 641, 602, 705, 681, 584,
      564, 731, 679, 248, 552, 637, 496, 841, 677, 748, 555, 775, 599, 565, 587, 656, 658, 959, 644,
      604, 584, 262, 450, 262, 559, 414, 294, 541, 586, 518, 586, 540, 336, 515, 549, 228, 228, 535,
      266, 829, 549, 577, 586, 586, 409, 470, 348, 549, 522, 749, 522, 522, 472, 243, 259, 243, 560,
    ],
    left: [
      0, 69, 50, 52, 36, 50, 54, 50, 26, 2, 40, 41, 24, 40, 68, -44, 51, 107, 46, 25, 15, 35, 17,
      28, 36, 36, 68, 8, 24, 81, 38, 42, 60, 16, 78, 49, 78, 78, 78, 49, 78, 78, 27, 78, 78, 78, 78,
      49, 78, 49, 78, 37, 15, 71, 16, 22, 20, 11, 32, 59, 67, 6, 30, 4, 48, 48, 71, 48, 48, 48, 10,
      40, 71, 62, -25, 71, 69, 71, 71, 48, 71, 48, 71, 30, 10, 65, 22, 27, 26, 22, 37, 5, 96, 5, 67,
    ],
    right: [
      0, 69, 51, 53, 40, 50, 48, 50, 2, 26, 40, 40, 27, 39, 68, 35, 51, 182, 46, 36, 14, 36, 55, 32,
      36, 37, 68, 42, 38, 80, 24, 50, 59, 17, 50, 39, 50, 47, 28, 65, 77, 78, 71, 18, 16, 78, 77,
      50, 34, 50, 26, 44, 16, 72, 17, 22, 19, 11, 32, 6, -43, 59, 30, 4, 48, 65, 48, 40, 71, 48, -4,
      14, 65, 62, 61, 23, 24, 64, 65, 48, 48, 71, 19, 47, 34, 72, 23, 27, 26, 23, 41, 5, 96, 4, 65,
    ],
  },
};

/** The measures of the letters of one font, in the order of their codes. */
function lettersOf(font: Font): readonly Letter[] {
  const { width, left, right } = MEASURES[font];
  return width.map((of, i) => ({
    width: of / 1000,
    left: (left[i] ?? 0) / 1000,
    right: (right[i] ?? 0) / 1000,
  }));
}

const LETTERS: Readonly<Record<Font, readonly Letter[]>> = {
  picture: lettersOf("picture"),
  text: lettersOf("text"),
};
const ZERO = "0".charCodeAt(0) - FIRST_SIGN;
const NO_LETTER: Letter = { width: 0, left: 0, right: 0 };

/** The measures of one letter. A sign that is not in the list has the measures of the digit 0. */
export function letterOf(font: Font, sign: string): Letter {
  const letters = LETTERS[font];
  return letters[sign.charCodeAt(0) - FIRST_SIGN] ?? letters[ZERO] ?? NO_LETTER;
}
