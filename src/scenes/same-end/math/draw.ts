/** The picture of a moment, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  type Line,
  type Place,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer as LayerOf, lineAround } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { roundedBox, startOfWay } from "../../../math/outline";
import { inMiddle, noteLines } from "../../../math/parts";
import { NOTE_IDS, NOTES, PAIRS, type PairId, type Shot } from "./film";
import type { Form } from "./form";
import {
  CHOICES,
  downFrom,
  GROUPS,
  type GroupId,
  NONE,
  numberOf,
  stepsLeft,
  stepsOf,
  type Term,
  TOPS,
  textOf,
  wayDown,
} from "./terms";
import type { Tone } from "./tones";

type Layer = LayerOf<Tone>;
/** The first and the second term that a person or the film looks at. */
type Side = "one" | "two";
const SIDES = ["one", "two"] as const satisfies readonly Side[];
/** A text for each of the two terms: the term, or its end. Null: there is none. */
export type Texts = Readonly<Record<Side, string | null>>;

/** A place in a group: how far it is from the middle, in places, and its row from the top. */
type Seat = readonly [column: number, row: number];
type Seats = ReadonlyMap<string, Seat>;

/** Each term is as many rows above the end as it has steps left. */
function seatsOf(tops: readonly Term[], hasRule = false): Seats {
  const terms = [...downFrom(tops, hasRule).values()];
  const high = Math.max(...terms.map(stepsLeft));
  return new Map(
    terms.map((term): readonly [string, Seat] => {
      const row = terms.filter((other) => stepsLeft(other) === stepsLeft(term));
      return [textOf(term), [row.indexOf(term) - (row.length - 1) / 2, high - stepsLeft(term)]];
    }),
  );
}

/** The first group with one top only, both groups, and both groups with the new rule. */
const ALONE = seatsOf(TOPS.first.slice(0, 1));
const FULL = { first: seatsOf(TOPS.first), second: seatsOf(TOPS.second) } as const;
const RULED = { first: seatsOf(TOPS.first, true), second: seatsOf(TOPS.second, true) } as const;

/** A term in the picture: the middle of its place, and how much of it is there. */
interface Placed {
  readonly term: Term;
  readonly at: Place;
  readonly strength: number;
}
type Picture = ReadonlyMap<string, Placed>;

/** How much of a term is there: the first ones come row by row, and others come with their group. */
function comes(shot: Shot, group: GroupId, text: string): number {
  const [, row = 0] = ALONE.get(text) ?? [];
  if (!FULL[group].has(text)) {
    return shot.rule;
  }
  if (group === "second") {
    return shot.second;
  }
  return ALONE.has(text) ? within(shot.rows, row - 1, row) : shot.full;
}

/** First the terms make room for the new ones, and then the new ones come. */
const moves = (part: number): number => smooth(within(part, 0, 0.6));

function pictureOf(form: Form, shot: Shot): Picture {
  const picture = new Map<string, Placed>();
  const { alone, both } = form;
  const [toFull, toRuled, toBoth] = [moves(shot.full), moves(shot.rule), moves(shot.second)];
  for (const group of GROUPS) {
    const k = group === "first" ? toBoth : 1;
    const middle = between(alone.at, both[group].at, k);
    const down = mix(alone.down, both[group].down, k);
    for (const [text, term] of downFrom(TOPS[group], true)) {
      const ruled = RULED[group].get(text) ?? [0, 0];
      const full = FULL[group].get(text) ?? ruled;
      const first = ALONE.get(text) ?? full;
      const [column, row] = between(between(first, full, toFull), ruled, toRuled);
      picture.set(text, {
        term,
        at: shifted(middle, column * form.across, row * down),
        strength: smooth(within(comes(shot, group, text), 0.6, 1)),
      });
    }
  }
  return picture;
}

function placeIn(picture: Picture, text: string): Place {
  const placed = picture.get(text);
  if (placed === undefined) {
    throw new Error(`There is no term ${text}.`);
  }
  return placed.at;
}

/** The steps: a line from each term down to each term that one step makes. */
function drawSteps(picture: Picture): readonly Line<Tone>[] {
  return [...picture].flatMap(([text, { term, at, strength }]) => {
    const usual = stepsOf(term).map(textOf);
    return stepsOf(term, true).map((next): Line<Tone> => {
      const other = picture.get(textOf(next));
      return {
        key: `step ${text}, ${textOf(next)}`,
        points: [at, placeIn(picture, textOf(next))],
        width: 0.35,
        // A step of the new rule is bright.
        tone: usual.includes(textOf(next)) ? "step" : "text",
        strength: Math.min(strength, other?.strength ?? 0),
      };
    });
  });
}

/** Three lines from each top of the first group: the steps up go on, and nobody can draw them all. */
function drawUps({ size }: Form, { ups }: Shot, picture: Picture): Layer {
  const [out, up] = [0.17 * size[0], 0.6 * size[1]];
  const layers = TOPS.first.map((top): Partial<Layer> => {
    const [x, y] = shifted(placeIn(picture, textOf(top)), 0, -size[1] / 2);
    const key = `up ${textOf(top)}`;
    return {
      lines: [-1, 0, 1].map((i) => ({
        key: `${key} ${i}`,
        points: startOfWay(
          [
            [x, y],
            [x + i * out, y - up],
          ],
          smooth(within(ups, 0, 0.6)),
        ),
        width: 0.35,
        tone: "step",
        strength: ups > 0 ? 1 : 0,
      })),
      labels: [
        typeset<Tone>(key, [x, y - up - 0.22 * size[1]], "…", "text", "value", {
          size: 0.6 * size[1],
          strength: afterOther(ups),
        }),
      ],
    };
  });
  return joined(layers);
}

/** The way down from each term, as texts. The last one is its end. */
const WAYS_DOWN: ReadonlyMap<string, readonly string[]> = new Map(
  GROUPS.flatMap((group) =>
    [...downFrom(TOPS[group], true)].map(([text, term]) => [text, wayDown(term).map(textOf)]),
  ),
);
export const endOf = (text: string): string => WAYS_DOWN.get(text)?.at(-1) ?? text;

/** The way between the first two terms: up to a peak, and down to the term between the peaks. */
const ZIGZAG = {
  one: { term: "2×3 + 4 + x", peak: "2×3 + 2×2 + x" },
  two: { term: "1×6 + 4 + x", peak: "1×6 + 2×2 + x" },
  between: "6 + 2×2 + x",
  /** The term below both peaks. */
  below: "6 + 4 + x",
} as const;

/** What the picture says about two terms: their colors, their ways, and the colors of their ends. */
interface Look {
  readonly key: string;
  readonly terms: Texts;
  readonly ways: Readonly<Record<Side, readonly Place[]>>;
  /** The ends that the ways have found. Null: they do not go to an end. */
  readonly ends: Texts;
  readonly strength: number;
  /** How much of the ways is there, and how much the ends have their colors. */
  readonly grown: number;
  readonly found: number;
}

function looksOf(picture: Picture, shot: Shot, own: Texts): readonly Look[] {
  const at = (text: string): Place => placeIn(picture, text);
  const down = (one: string | null, two: string | null) => {
    const way = (text: string | null) =>
      text === null ? [] : (WAYS_DOWN.get(text) ?? []).map((next) => at(next));
    return {
      terms: { one, two },
      ways: { one: way(one), two: way(two) },
      ends: { one: one === null ? null : endOf(one), two: two === null ? null : endOf(two) },
    };
  };

  const { below } = ZIGZAG;
  const zigzag = ({ term, peak }: (typeof ZIGZAG)[Side]): readonly Place[] => [
    at(term),
    between(at(peak), at(below), shot.fold),
    between(at(ZIGZAG.between), at(below), shot.between),
    ...(shot.down > 0 ? [between(at(below), at(endOf(below)), shot.down)] : []),
  ];
  const [end, newEnd] = ["10 + x", "6 + (4 + x)"];
  const none: Texts = { one: null, two: null };
  const film: Readonly<Record<PairId, Pick<Look, "terms" | "ways" | "ends" | "found">>> = {
    // Two orders of the steps: the first step is another one, and the end is the same.
    orders: {
      terms: none,
      ways: {
        one: [at(ZIGZAG.one.peak), at(ZIGZAG.one.term), at(below), at(end)],
        two: [at(ZIGZAG.one.peak), at(ZIGZAG.between), at(below), at(end)],
      },
      ends: { one: end, two: end },
      found: smooth(within(shot.ways.orders, 0.95, 1)),
    },
    zigzag: {
      ...down(ZIGZAG.one.term, ZIGZAG.two.term),
      ways: { one: zigzag(ZIGZAG.one), two: zigzag(ZIGZAG.two) },
      found: smooth(within(shot.down, 0.85, 1)),
    },
    other: {
      ...down("6 + 2×2 + x", "6 + 1×5 + x"),
      found: smooth(within(shot.ways.other, 0.9, 1)),
    },
    ends: {
      terms: { one: end, two: newEnd },
      ways: { one: [at(end), at(below)], two: [at(newEnd), at(below)] },
      ends: none,
      found: 0,
    },
  };
  const looks = PAIRS.map(
    (id): Look => ({
      key: id,
      strength: smooth(shot.pairs[id]),
      grown: shot.ways[id],
      ...film[id],
    }),
  );
  return shot.free < 1
    ? looks
    : [{ key: "own", ...down(own.one, own.two), strength: 1, grown: 1, found: 1 }];
}

/** The ways of two terms lie side by side where both go the same way. */
function drawWays({ way: { width, aside } }: Form, looks: readonly Look[]): readonly Line<Tone>[] {
  return looks.flatMap(({ key, ways, strength, grown }) =>
    SIDES.map(
      (side): Line<Tone> => ({
        key: `way ${key} ${side}`,
        points: startOfWay(ways[side], grown).map((place) =>
          shifted(place, side === "one" ? -aside : aside, 0),
        ),
        width,
        tone: side,
        strength: grown > 0 && ways[side].length > 1 ? strength : 0,
      }),
    ),
  );
}

/** How much a term has each color: as one of the two terms, as an end, or as the end of both. */
function colorsOf(text: string, looks: readonly Look[]): Readonly<Record<Side | "answer", number>> {
  const most = (weights: readonly number[]): number => Math.max(0, ...weights);
  const isShared = ({ ends }: Look): boolean => ends.one !== null && ends.one === ends.two;
  const color = (side: Side): number =>
    most(
      looks.map((look) => {
        const asEnd = look.ends[side] === text && !isShared(look) ? look.found : 0;
        return look.strength * (look.terms[side] === text ? 1 : asEnd);
      }),
    );
  return {
    one: color("one"),
    two: color("two"),
    answer: most(
      looks.map((look) =>
        isShared(look) && look.ends.one === text ? look.strength * look.found : 0,
      ),
    ),
  };
}

/** A term in its pill. The pills lie on the lines, so a line can go from the middle to the middle. */
function drawTerm(
  { size, words }: Form,
  text: string,
  placed: Placed,
  looks: readonly Look[],
): Layer {
  const { at, strength } = placed;
  const corner = shifted(at, -size[0] / 2, -size[1] / 2);
  const round = size[1] / 2;
  const colors = colorsOf(text, looks);
  const { answer } = colors;
  const bright = Math.max(colors.one, colors.two, answer);
  return {
    surfaces: [
      boxAt<Tone>(`term ${text}`, corner, size, round, "term", { strength }),
      ...([...SIDES, "answer"] as const).map((tone) =>
        boxAt<Tone>(`${tone} ${text}`, corner, size, round, tone, {
          strength: strength * colors[tone],
        }),
      ),
    ],
    // If a chosen term is also the end of both, its own color is a line around it.
    lines: SIDES.map((side) =>
      lineAround<Tone>(
        `${side} ${text}`,
        corner,
        size,
        0.6,
        side,
        answer > 0 ? strength * colors[side] * answer : 0,
        round,
      ),
    ),
    labels: [inMiddle<Tone>(`words ${text}`, at, text, inkOn(bright), words, { strength })],
  };
}

export function draw(
  form: Form,
  shot: Shot,
  own: Texts,
  ownNote: readonly string[],
): Drawing<Tone> {
  const picture = pictureOf(form, shot);
  const looks = looksOf(picture, shot, own);
  const ups = drawUps(form, shot, picture);
  const terms = joined([...picture].map(([text, placed]) => drawTerm(form, text, placed, looks)));
  return {
    boxes: [],
    surfaces: [],
    lines: visible([...drawSteps(picture), ...ups.lines, ...drawWays(form, looks)]),
    dots: [],
    labels: visible([
      ...ups.labels,
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          form,
          id === "own" ? ownNote : NOTES[id],
          "text",
          afterOther(shot.notes[id]),
        ),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, picture, own) : [],
    moving: {
      plates: [],
      surfaces: visible(terms.surfaces),
      lines: visible(terms.lines),
      labels: visible(terms.labels),
    },
  };
}

/** Each term can be the first or the second one. A third click starts again. */
function areasOf({ size }: Form, picture: Picture, { one, two }: Texts): readonly Area[] {
  const round = size[1] / 2;
  return CHOICES.map((text, i) => {
    const isChosen = text === one || text === two;
    const now = { one: numberOf(one), two: numberOf(two) };
    const next = one !== null && two === null ? { ...now, two: i } : { one: i, two: NONE };
    return {
      key: `choose ${text}`,
      corners: roundedBox(placeIn(picture, text), size, [round, round, round, round]),
      label: `Choose ${text}`,
      tabStop: true,
      set: isChosen ? now : next,
      ...(isChosen ? { pressed: true } : {}),
    };
  });
}
