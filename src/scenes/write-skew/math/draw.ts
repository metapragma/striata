/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth } from "../../../math/motion";
import { arrowAlong } from "../../../math/outline";
import { areaOf, inMiddle, piece, pillsOf } from "../../../math/parts";
import { NOTE_IDS, NOTES, QUESTIONS, type Question, type Shot } from "./film";
import type { Form } from "./form";
import {
  CHECKS,
  type Check,
  DOORS,
  type Door,
  type Guards,
  isSame,
  keeps,
  MOST,
  type Night,
  PLACES,
  RULE,
  STARTS,
  sumOf,
} from "./night";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the questions. */
export const ANSWERS: Readonly<Record<Question, readonly string[]>> = {
  both: ["2", "3"],
  stops: ["Yes", "No"],
  again: ["Yes", "No"],
};
export const CHECK_NAMES: Readonly<Record<Check, string>> = {
  own: "Check one row",
  read: "Check both rows",
};
export const DOOR_NAMES: Readonly<Record<Door, string>> = {
  north: "North door",
  south: "South door",
};
/** The rule in words, and what the check says about a row. */
export const RULE_WORDS = `at least ${RULE}`;
const wordFor = (isTheSame: boolean): string => (isTheSame ? "same" : "changed");

/** The person of each door. */
const PERSON = { north: "Ada", south: "Ben" } as const satisfies Record<Door, Tone>;

/** The choice of the person in the last step. */
export interface Choice {
  readonly night: Night;
  readonly check: Check;
  /** The person has clicked it. Before the first click, the picture shows a usual choice. */
  readonly picked: { readonly start: boolean; readonly check: boolean };
}

/** A place with a surface of its own. */
interface Reached extends Omit<Soft, "outline"> {
  readonly at: Guards;
}

const nameOf = ({ north, south }: Guards): string => `place ${north} ${south}`;

export function draw(form: Form, shot: Shot, choice: Choice): Drawing<Tone> {
  const { plane, table } = form;
  const { night } = choice;
  const { start, middle } = night;
  const [wide, high] = plane.step;
  const x = (north: number): number => plane.zero[0] + north * wide;
  const y = (south: number): number => plane.zero[1] - south * high;
  const placeOf = ({ north, south }: Guards): Place => [x(north), y(south)];
  /** The surface of a place, or of a line of places. */
  const tile = ([left, low]: Place, [right, top]: Place = [left, low]): readonly Place[] =>
    piece(
      left - (wide - plane.gap) / 2,
      right + (wide - plane.gap) / 2,
      (low + top) / 2,
      low - top + high - plane.gap,
      plane.radius,
    );

  // A plan starts at the place that the person saw. A write goes on from the place of now.
  const saw = mix(start.north, night.saw.north, shot.again);
  const adaPlan: Guards = { ...start, north: start.north - 1 };
  const benPlan: Guards = { north: saw, south: start.south - 1 };
  const afterBen: Guards = { ...benPlan, north: middle.north };
  const [adaIs, benIs, benWrote] = [shot.plan.ada, shot.plan.ben, shot.wrote.ben].map(smooth) as [
    number,
    number,
    number,
  ];
  /** The picture compares the two changes, each one alone. */
  const alone = smooth(shot.alone);
  const adaLight = Math.max(smooth(shot.wrote.ada) * (1 - benWrote), alone);
  /** The night is over and the rule holds: its last place has the color of an answer. */
  const holds = smooth(shot.right);
  /** The places that the night has reached after the start, or can reach. A later one is above an earlier one. */
  const reached: readonly Reached[] = [
    { key: "Ada's plan", at: adaPlan, tone: "Ada", light: adaLight, strength: adaIs },
    { key: "Ben's plan", at: benPlan, tone: "Ben", light: alone, strength: benIs },
    { key: "after Ben", at: afterBen, tone: "Ben", light: 1 - alone, strength: benWrote },
    { key: "end", at: night.end, tone: "answer", light: 1, strength: holds },
  ];
  const startPlace: Reached = {
    key: "start",
    at: start,
    tone: "start",
    light: 1,
    strength: smooth(shot.start),
  };

  /** An arrow from the middle of a place to the side of the next one. */
  const arrow = (key: string, tone: Tone, from: Guards, to: Guards, grown: number): Soft => {
    const [first, last] = [placeOf(from), placeOf(to)];
    const [side, up] = form.clear;
    const isDown = tone === "Ben";
    const tail = isDown ? shifted(first, 0, up) : shifted(first, -side, 0);
    const tip = isDown
      ? shifted(last, 0, -(high - plane.gap) / 2)
      : shifted(last, (wide - plane.gap) / 2, 0);
    return {
      key,
      outline: arrowAlong([tail, between(tail, tip, grown)], form.arrow),
      tone,
      light: 1,
      strength: smooth(grown * 4),
    };
  };
  const arrows: readonly Soft[] = [
    arrow("Ada goes", "Ada", start, adaPlan, adaIs),
    arrow("Ben wants to go", "Ben", { ...start, north: saw }, benPlan, benIs),
    arrow("Ben goes", "Ben", { ...middle, south: start.south }, afterBen, benWrote),
  ];

  /** The number of a place. On a bright surface it is dark. */
  const sums = PLACES.map((guards): Label<Tone> => {
    const isStart = isSame(guards, start);
    // How much of the place is under another surface, and how bright this surface is.
    const covers = reached.filter(({ at }) => isSame(guards, at));
    const light = Math.max(0, ...covers.map((one) => one.strength * one.light));
    const covered = Math.max(0, ...covers.map(({ strength }) => strength));
    const quiet = keeps(guards) ? 0 : smooth(shot.rule) * (1 - covered);
    const tone: Paint<Tone> =
      inkOn(light) === "dark" ? "dark" : { from: "text", to: "muted", k: quiet };
    return inMiddle<Tone>(
      `sum ${nameOf(guards)}`,
      placeOf(guards),
      `${sumOf(guards)}`,
      tone,
      plane.size,
      { strength: smooth(isStart ? Math.max(shot.start, shot.sums) : shot.sums) },
    );
  });

  // The edge of the rule: a stair between the places that keep it and the other ones.
  const stair = Array.from({ length: RULE + 1 }, (_, i): readonly Place[] => {
    // With this number of guards at the north door, the rule needs at least the other ones at the south door.
    const low = y(RULE - i) + high / 2;
    const [left, right] = [x(i) - wide / 2, x(i) + wide / 2];
    return i === RULE
      ? [[left, low]]
      : [
          [left, low],
          [right, low],
        ];
  }).flat();
  const edge: Line<Tone> = {
    key: "edge",
    points: stair,
    width: form.edge,
    tone: "muted",
    strength: smooth(shot.rule),
  };

  // The table: what Ben saw, and what is there now.
  const wrote = { north: shot.wrote.ada, south: shot.wrote.ben };
  const cell = (
    key: string,
    place: Place,
    words: number,
    tone: Paint<Tone>,
    strength: number,
  ): Label<Tone> => inMiddle<Tone>(key, place, `${words}`, tone, table.size, { strength });
  /** A number that gives its place to another one. If both are equal, nothing moves. */
  const change = (
    key: string,
    place: Place,
    [before, after]: readonly [number, number],
    k: number,
    tones: readonly [Paint<Tone>, Paint<Tone>],
    shown: number,
  ): readonly Label<Tone>[] =>
    before === after && tones[0] === tones[1]
      ? [cell(`${key} before`, place, before, tones[0], shown)]
      : [
          cell(`${key} before`, place, before, tones[0], shown * afterOther(1 - k)),
          cell(`${key} after`, place, after, tones[1], shown * afterOther(k)),
        ];
  const good: Paint<Tone> = { from: "text", to: "answer", k: holds };
  /** How much of the sum of the start, after Ada, and after Ben shows. One is away before the next one comes. */
  const stage = [
    afterOther(1 - Math.max(wrote.north, wrote.south)),
    afterOther(wrote.north) * afterOther(1 - wrote.south),
    afterOther(wrote.south),
  ];
  const sawShown = smooth(shot.saw);
  const numbers: readonly Label<Tone>[] = [
    ...DOORS.flatMap((door) =>
      change(
        `now ${door}`,
        [table.now, table.rows[door]],
        [start[door], night.end[door]],
        wrote[door],
        ["text", PERSON[door]],
        smooth(shot[door]),
      ),
    ),
    ...[start, middle, night.end].map((guards, i) =>
      cell(
        `now all ${i}`,
        [table.now, table.rows.all],
        sumOf(guards),
        good,
        smooth(shot.start) * (stage[i] ?? 0),
      ),
    ),
    ...DOORS.flatMap((door) =>
      change(
        `saw ${door}`,
        [table.saw, table.rows[door]],
        [start[door], night.saw[door]],
        shot.again,
        ["text", "text"],
        sawShown,
      ),
    ),
    ...change(
      "saw all",
      [table.saw, table.rows.all],
      [sumOf(start), sumOf(night.saw)],
      shot.again,
      ["text", "text"],
      sawShown,
    ),
  ];

  // The frame around the rows that the check of Ben compares.
  const frameTop = mix(table.rows.south, table.rows.north, smooth(shot.wide)) - table.high / 2;
  const frameLow = table.rows.south + table.high / 2;
  const round = piece(
    table.ends[0],
    table.ends[1],
    (frameTop + frameLow) / 2,
    frameLow - frameTop,
    plane.radius,
  );
  const frame: Line<Tone> = {
    key: "frame",
    // A closed line repeats its first two corners.
    points: [...round, ...round.slice(0, 2)],
    width: form.edge,
    tone: "Ben",
    strength: smooth(shot.frame),
  };
  const words = DOORS.map((door): Label<Tone> => {
    const isTheSame = start[door] === middle[door];
    return inMiddle<Tone>(
      `check ${door}`,
      [table.word, table.rows[door]],
      wordFor(isTheSame),
      "Ben",
      table.wordSize,
      {
        anchor: "start",
        strength: smooth(shot.frame) * (door === "north" ? afterOther(shot.wide) : 1),
      },
    );
  });

  /** All places with the same number of guards at one door as the start. */
  const lineOf = (door: Door): Soft => {
    const [least, most] = [
      { ...start, [door === "north" ? "south" : "north"]: 0 },
      { ...start, [door === "north" ? "south" : "north"]: MOST },
    ];
    return {
      key: `line ${door}`,
      outline: tile(placeOf(least), placeOf(most)),
      tone: PERSON[door],
      light: 0,
      strength: smooth(shot[door]) * smooth(shot.lines),
    };
  };

  const small = LABEL_STYLES.note.size;
  /** The numbers of a door along its side of the plane. The one with the bright line of places is bright too. */
  const scale = (door: Door, i: number): Label<Tone> => {
    const place: Place = door === "north" ? [x(i), plane.north] : [plane.south, y(i)];
    const isHere = i === start[door];
    return inMiddle<Tone>(
      `${door} ${i}`,
      place,
      `${i}`,
      { from: "muted", to: PERSON[door], k: isHere ? smooth(shot[door]) * smooth(shot.lines) : 0 },
      plane.size * 0.86,
    );
  };

  /** In the last step, the sum of each start place has a line below it, as a link: a person can click it. */
  const marks = STARTS.map((guards): Line<Tone> => {
    const [middleX, middleY] = placeOf(guards);
    const mark = middleY + 0.5 * plane.size;
    return {
      key: `can start at ${nameOf(guards)}`,
      points: [
        [middleX - 0.3 * plane.size, mark],
        [middleX + 0.3 * plane.size, mark],
      ],
      width: form.edge / 2,
      tone: "muted",
      strength: shot.buttons,
    };
  });

  const inPills = { on: "dark", off: "text" } as const;
  const asked = QUESTIONS.map((key) => ({
    key,
    pills: pillsOf<Tone>(form.pills, key, ANSWERS[key], afterOther(shot.asks[key]), inPills),
  }));
  const checks = pillsOf<Tone>(
    form.pills,
    "way",
    CHECKS.map((check) => CHECK_NAMES[check]),
    shot.buttons,
    inPills,
    (i) => CHECKS[i] === choice.check,
  );
  const pills = [...asked.flatMap((one) => one.pills), ...checks];
  const header = (key: string, at: number, text: string, strength: number): Label<Tone> =>
    typeset<Tone>(key, [at, table.head], text, "muted", "note", { strength });

  return {
    boxes: [],
    surfaces: visible([
      ...PLACES.map(
        (guards): Soft => ({
          key: nameOf(guards),
          outline: tile(placeOf(guards)),
          tone: "empty",
          light: 0,
          strength: keeps(guards) ? 1 : 1 - smooth(shot.rule),
        }),
      ),
      ...DOORS.map(lineOf),
      ...[startPlace, ...reached].map(
        ({ at, ...more }): Soft => ({ ...more, outline: tile(placeOf(at)) }),
      ),
      ...arrows,
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]).filter(({ outline }) => outline.length > 0),
    lines: visible([
      ...marks,
      edge,
      frame,
      {
        key: "sum line",
        points: [
          [table.name, table.line],
          [table.now + table.size * 0.5, table.line],
        ],
        width: form.edge / 2,
        tone: "muted",
        strength: smooth(shot.start),
      },
    ]),
    dots: [],
    labels: visible([
      ...DOORS.map((door) =>
        typeset<Tone>(
          `side ${door}`,
          plane.names[door],
          `${DOOR_NAMES[door]}, ${PERSON[door]}`,
          PERSON[door],
          "note",
          { anchor: "start" },
        ),
      ),
      ...DOORS.flatMap((door) => Array.from({ length: MOST + 1 }, (_, i) => scale(door, i))),
      ...sums,
      ...DOORS.map((door) =>
        inMiddle<Tone>(
          door,
          [table.name, table.rows[door]],
          DOOR_NAMES[door],
          PERSON[door],
          table.nameSize,
          { anchor: "start", strength: smooth(shot[door]) },
        ),
      ),
      inMiddle<Tone>("all", [table.name, table.rows.all], "In all", "text", table.nameSize, {
        anchor: "start",
        strength: smooth(shot.start),
      }),
      typeset<Tone>(
        "rule",
        [table.word, table.rows.all + 0.33 * small],
        RULE_WORDS,
        "muted",
        "note",
        { anchor: "start", strength: smooth(shot.rule) },
      ),
      typeset<Tone>("rows", [table.name, table.head], "Row", "muted", "note", {
        anchor: "start",
        strength: smooth(shot.north),
      }),
      header("now", table.now, "Now", smooth(shot.north)),
      header("both saw", table.saw, "Both saw", sawShown * afterOther(1 - shot.onlyBen)),
      header("Ben saw", table.saw, "Ben saw", sawShown * afterOther(shot.onlyBen)),
      ...numbers,
      ...words,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...asked.flatMap(({ key, pills: own }) =>
        shot.asks[key] === 1 ? own.map((pill) => areaOf(pill, { [key]: pill.i + 1 })) : [],
      ),
      ...(shot.buttons === 1
        ? [
            ...STARTS.map(
              (guards, i): Area => ({
                key: nameOf(guards),
                corners: tile(placeOf(guards)),
                label: `Start with ${guards.north} at the north door and ${guards.south} at the south door`,
                pressed: isSame(guards, start) && choice.picked.start,
                tabStop: true,
                set: { start: i + 1 },
              }),
            ),
            ...checks.map((pill) =>
              areaOf(pill, { check: pill.i + 1 }, pill.on && choice.picked.check),
            ),
          ]
        : []),
    ],
  };
}
