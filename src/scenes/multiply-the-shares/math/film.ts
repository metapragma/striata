/** The shots of the scene, in order. The timeline goes from shot to shot. */
import { filmOf, lit, shotsFrom } from "../../../math/film";
import { mixAll, within } from "../../../math/motion";

/** The short texts below the picture. */
export const NOTES = {
  need: "For few rows it uses an index. For many, it reads all.",
  row: "Each pilot is one row: one base and one language.",
  share: "The technical word for such a share is selectivity.",
  cross: "The two strips cross in 4 of the 100 places.",
  blind: "It did not look at the rows. It knows only the shares.",
  mix: "In Oslo, in Lima and in Kyiv, 20% speak Norwegian.",
  free: "Independent: the base says nothing about the language.",
  corner: "20 pilots are in Oslo, and 20 speak Norwegian.",
  upper: "At most 20: there are only 20 pilots in Oslo.",
  lower: "At least 0: all 20 can speak another language.",
  who: "One in Oslo gets Norwegian. One in Lima gets Spanish.",
  same: "Oslo still has 20 pilots, and 20 speak Norwegian.",
  more: "In 15 of them, one in Oslo gets Norwegian.",
  most: "All 20 in Oslo speak Norwegian. More is not possible.",
  nobody: "Nobody in Oslo speaks Spanish now.",
  depend: "Most pilots speak the language of their base.",
  both: "So a guess can be too low or too high.",
  way: "It uses an index, but there are many rows.",
  many: "One count for each pair. But there are many pairs.",
} as const;
export type NoteId = keyof typeof NOTES;
export const NOTE_IDS = Object.keys(NOTES) as readonly NoteId[];

export interface Shot {
  /** The place of the field in the list of the languages. The base is Oslo in the whole film. */
  readonly language: number;
  /** How bright the two strips are, and how much of them is there. */
  readonly strips: {
    readonly base: number;
    readonly language: number;
    readonly light: number;
  };
  /** The words of the second condition. They go and come when the language changes. */
  readonly condition: number;
  /** The two shares in the words at the side. */
  readonly shares: { readonly base: number; readonly language: number };
  /** The area of the guess, and its number. */
  readonly area: number;
  readonly guess: number;
  /** The pilots, and the ones that match both conditions. */
  readonly dots: number;
  readonly found: number;
  readonly rows: number;
  /** The first swap, and then the other ones. */
  readonly first: number;
  readonly others: number;
  /** The way of the two pilots of the first swap, as a line. */
  readonly trail: number;
  readonly notes: Readonly<Record<NoteId, number>>;
  /** 1: the picture of the person. It is there at once, and its note comes softly. */
  readonly own: number;
  readonly ownNote: number;
}

const note = (id: NoteId): Partial<Shot> => ({ notes: lit(NOTE_IDS, [id]) });
const strips = (base: number, language: number, light = 1): Partial<Shot> => ({
  strips: { base, language, light },
});

const START: Shot = {
  language: 0,
  strips: { base: 0, language: 0, light: 1 },
  condition: 1,
  shares: { base: 0, language: 0 },
  area: 0,
  guess: 0,
  dots: 0,
  found: 0,
  rows: 0,
  first: 0,
  others: 0,
  trail: 0,
  notes: lit(NOTE_IDS, []),
  own: 0,
  ownNote: 0,
};

/** Another field comes when the strip, the area and the numbers of the one before are away. */
function between(before: Shot, after: Shot, k: number): Shot {
  const mixed = mixAll(before, after, k);
  if (before.language === after.language && before.own === after.own) {
    return mixed;
  }
  const now = k < 0.5 ? before : after;
  const there = k < 0.5 ? 1 - within(k, 0, 0.5) : within(k, 0.5, 1);
  return {
    ...mixed,
    language: now.language,
    own: now.own,
    condition: there,
    strips: { ...mixed.strips, language: now.strips.language * there },
    shares: { ...mixed.shares, language: now.shares.language * there },
    area: now.area * there,
    guess: now.guess * there,
    found: now.found * there,
    rows: now.rows * there,
  };
}

/** All shots, in order. In between, `between` mixes two of them. */
export const FILM = filmOf(
  shotsFrom(START, { notes: START.notes }, [
    ["query", {}],
    ["need", note("need")],

    ["square", note("row")],
    ["base", { ...strips(1, 0), shares: { base: 1, language: 0 }, ...note("share") }],
    ["language", { ...strips(1, 1), shares: { base: 1, language: 1 }, ...note("share") }],
    ["area", { area: 1, ...note("cross") }],
    ["guess", { guess: 1, ...note("blind") }],

    ["pilots", { ...strips(1, 1, 0.35), dots: 1 }],
    ["mix", note("mix")],
    ["right", { found: 1, rows: 1, ...note("free") }],

    ["must", note("corner")],
    ["upper", note("upper")],
    ["lower", note("lower")],
    ["swap", { first: 1, trail: 1, ...note("who") }],
    ["five", note("same")],
    ["swaps", { others: 1, trail: 0, ...note("more") }],
    ["low", note("most")],
    ["cost", note("way")],

    ["spanish", { language: 1, rows: 0 }],
    ["none", { rows: 1, ...note("nobody") }],
    ["link", note("depend")],
    ["hidden", note("both")],
    ["pairs", note("many")],

    ["try", { language: 0, own: 1, ownNote: 1 }],
  ]),
  between,
);
