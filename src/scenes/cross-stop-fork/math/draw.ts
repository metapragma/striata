/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import {
  type Area,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined as joinedLayers, type Layer, lineAround } from "../../../math/layers";
import { mix, mixAll, smooth, staggered, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, type Pill, pillsOf } from "../../../math/parts";
import { IF_CODE, NOTE_IDS, NOTES, ONE_MOVE, RUNS, type Shot, SWAP } from "./film";
import type { BoxForm, Form, SwitchForm } from "./form";
import {
  type Allowed,
  codeOf,
  countOf,
  functionsOf,
  listOf,
  MOVES,
  type Move,
  movesOf,
  NAMES,
  type Name,
  type Picks,
  promiseOf,
  SIZES,
  type Size,
  SYSTEMS,
  stays,
  systemOf,
} from "./moves";
import type { Tone } from "./tones";

/** The answers to the question "how many functions stay?". */
export const ANSWERS = ["3", "2", "1"] as const;
/** How many functions stay in the film. */
const FOUR: Size = 2;

/** What the person has set in the last step. */
export interface Own {
  readonly allowed: Allowed;
  readonly size: Size;
}

interface Parts extends Layer<Tone> {
  readonly dots: readonly Dot<Tone>[];
}
const joined = (parts: readonly Partial<Parts>[]): Parts => ({
  ...joinedLayers<Tone>(parts),
  dots: parts.flatMap(({ dots }) => dots ?? []),
});

const ROUND = 0.18;
/** A line that stops ends at this part of its way. */
const STOPS = 0.42;

/** Code in the color of the text. Each name in it has its own color. */
const inColors = (code: string, tone: Paint<Tone>): readonly Part<Tone>[] =>
  code
    .split(/\b(a|b)\b/)
    .filter((text) => text !== "")
    .map((text) => ({ text, tone: NAMES.find((name) => name === text) ?? tone }));

/** One function on its way between two states. All numbers go from 0 to 1. */
interface State {
  readonly picks: Picks;
  readonly names?: readonly Name[];
  readonly strength: number;
  /** How much of the line to each place is there. */
  readonly reach: readonly number[];
  /** The light of the names. */
  readonly light: number;
  /** 1: this function needs a move that is forbidden. */
  readonly quiet: number;
  /** How well the code below it shows. */
  readonly code: number;
}

function drawFunction(key: string, box: BoxForm, state: State): Parts {
  const { at, half, side, row, tile, letter, wire: width } = box;
  const { picks, names = NAMES, strength, reach, light, quiet, code } = state;
  const yOf = (i: number, count: number): number => at[1] + (i - (count - 1) / 2) * row;
  const [left, right] = [at[0] - side, at[0] + side];
  const tileAt = (name: string, [x, y]: Place, tone: Tone, bright: number, shown: number) =>
    boxAt<Tone>(`${key} ${name}`, [x - tile / 2, y - tile / 2], [tile, tile], ROUND * tile, tone, {
      light: bright,
      strength: shown,
    });
  const starts = names.map((name, i) => ({ name, y: yOf(i, names.length) }));
  const startOf = (name: Name): Place => [
    left + tile / 2,
    starts.find((one) => one.name === name)?.y ?? at[1],
  ];
  const weak = strength * mix(1, 0.4, quiet);
  const all = Math.max(...reach);
  const parts = picks.map((name, i): Partial<Parts> => {
    const place: Place = [right, yOf(i, picks.length)];
    const part = reach[i] ?? 0;
    const there = weak * smooth(within(part, 0, 0.1));
    const { line, dots } = wire<Tone>(
      `${key} line ${i}`,
      startOf(name),
      [right - tile / 2, place[1]],
      { part, strength: there },
      name,
      { leaves: "sideways" },
    );
    const filled = strength * smooth(within(part, 0.85, 1));
    const bright = 1 - quiet;
    return {
      surfaces: [
        tileAt(`place ${i}`, place, "place", 1, strength),
        tileAt(`filled ${i}`, place, name, bright, filled),
      ],
      lines: [{ ...line, width }],
      dots: dots.slice(0, 1),
      labels: [
        inMiddle<Tone>(`${key} taken ${i}`, place, name, inkOn(bright), letter, {
          strength: afterOther(filled),
        }),
      ],
    };
  });
  // The line of a name that nobody takes stops on its way, with a short line across its end.
  const stopped = names
    .filter((name) => !picks.includes(name))
    .map((name): Partial<Parts> => {
      const from = startOf(name);
      const end = mix(from[0], right - tile / 2, STOPS * all);
      const there = weak * smooth(within(all, 0, 0.1));
      const across = 0.22 * tile * smooth(within(all, 0.7, 1));
      const line = (part: string, points: readonly Place[], shown: number): Line<Tone> => ({
        key: `${key} ${part} ${name}`,
        points,
        width,
        tone: name,
        strength: shown,
      });
      return {
        lines: [
          line("stops", [from, [end, from[1]]], there),
          line(
            "end",
            [
              [end, from[1] - across],
              [end, from[1] + across],
            ],
            across > 0 ? there : 0,
          ),
        ],
        dots: [
          { key: `${key} start ${name}`, at: from, radius: 0.75, tone: name, strength: there },
        ],
      };
    });
  return joined([
    {
      surfaces: [
        boxAt<Tone>(
          `${key} box`,
          [at[0] - half[0], at[1] - half[1]],
          [2 * half[0], 2 * half[1]],
          ROUND * tile + 1,
          "function",
          { strength: weak },
        ),
        ...starts.map(({ name, y }) => tileAt(`name ${name}`, [left, y], name, light, strength)),
      ],
      labels: [
        ...starts.map(({ name, y }) =>
          inMiddle<Tone>(`${key} name ${name}`, [left, y], name, inkOn(light), letter, {
            strength,
          }),
        ),
        typeset<Tone>(
          `${key} code`,
          shifted(at, 0, box.code.down),
          inColors(codeOf(picks), { from: "text", to: "muted", k: quiet }),
          "text",
          "note",
          { size: box.code.size, strength: strength * code },
        ),
      ],
    },
    ...parts,
    ...stopped,
  ]);
}

/** A text below a function. */
const below = (
  key: string,
  box: BoxForm,
  words: string,
  tone: Tone,
  strength: number,
  name = true,
) =>
  typeset<Tone>(key, shifted(box.at, 0, box.word.down), words, tone, name ? "name" : "note", {
    size: box.word.size,
    strength,
  });

/** The place of a function in the grid of all functions with the same number of places. */
function boxInGrid({ grids }: Form, size: Size, i: number): BoxForm {
  const { across, down, box } = grids[size];
  const at: Place = [across[i % across.length] ?? 0, down[Math.floor(i / across.length)] ?? 0];
  return { ...box, at };
}

/** The two other functions with one move are gone at this part of the way. Then the first one goes on. */
const GONE = 0.3;

/** The first function on its way: large, then one of three, then one of four. */
function firstBox(form: Form, first: number): BoxForm {
  const three: BoxForm = { ...form.three.box, at: form.three.at[0] };
  const i = functionsOf(FOUR).findIndex((picks) => codeOf(picks) === codeOf(SWAP));
  return first <= 1
    ? mixAll(form.large, three, first)
    : mixAll(three, boxInGrid(form, FOUR, i), within(first, 1 + GONE, 2));
}

/** The words for the moves of a function, for example "stop, fork". */
const saysMoves = (picks: Picks): string => {
  const moves = listOf(movesOf(picks));
  return moves.length === 0 ? "no move" : moves.join(", ");
};

/** The film with functions: one, then three, then four. */
function drawFilm(form: Form, shot: Shot): Parts {
  const { lines, first, stop, fork, others, forbidden, why } = shot;
  const four = afterOther(shot.four);
  const box = firstBox(form, first);
  const three = 1 - smooth(within(first, 1, 1 + GONE));
  const quietOf = (picks: Picks): number =>
    Math.max(0, ...listOf(movesOf(picks)).map((move) => forbidden[move]));
  const all = functionsOf(FOUR);
  const isSwap = (picks: Picks): boolean => codeOf(picks) === codeOf(SWAP);
  const rest = all.filter((picks) => !isSwap(picks));
  const oneMove = [
    { ...ONE_MOVE[0], come: stop, at: form.three.at[1] },
    { ...ONE_MOVE[1], come: fork, at: form.three.at[2] },
  ] as const;
  return joined([
    drawFunction("f", box, {
      picks: SWAP,
      strength: four,
      reach: lines,
      light: 1 - smooth(within(first, 1, 2)),
      quiet: quietOf(SWAP),
      code: 1,
    }),
    {
      labels: [below("move cross", box, "cross", "text", afterOther(first) * three)],
    },
    ...oneMove.map(({ move, come, at, picks, names }) => {
      const place: BoxForm = { ...form.three.box, at };
      const strength = three * smooth(within(come, 0, 0.35));
      const reach = within(come, 0.35, 0.9);
      const parts = drawFunction(`one ${move}`, place, {
        picks,
        names,
        strength,
        reach: picks.map(() => reach),
        light: 1,
        quiet: 0,
        code: 1,
      });
      const word = below(`move ${move}`, place, move, "text", three * smooth(within(come, 0.8, 1)));
      return { ...parts, labels: [...parts.labels, word] };
    }),
    ...rest.map((picks, i) => {
      const come = staggered(others, i, rest.length, 1.6);
      const reach = within(come, 0.35, 1);
      return drawFunction(`f ${codeOf(picks)}`, boxInGrid(form, FOUR, all.indexOf(picks)), {
        picks,
        strength: four * smooth(within(come, 0, 0.35)),
        reach: picks.map(() => reach),
        light: 0,
        quiet: quietOf(picks),
        code: 1,
      });
    }),
    {
      labels: all.map((picks, i) =>
        below(
          `why ${codeOf(picks)}`,
          boxInGrid(form, FOUR, i),
          saysMoves(picks),
          "muted",
          four * why,
          false,
        ),
      ),
    },
  ]);
}

/** The code with an if: both ways through it, side by side. */
function drawRuns(form: Form, { code, ways, runs }: Shot): Parts {
  const { at, code: place, size } = form.runs;
  return joined([
    {
      labels: [
        typeset<Tone>("if", place, inColors(IF_CODE, "text"), "text", "note", {
          size,
          anchor: "start",
          strength: afterOther(code),
        }),
      ],
    },
    ...RUNS.map(({ name, picks }, i) => {
      const box: BoxForm = { ...form.three.box, at: at[i] ?? [0, 0] };
      const strength = afterOther(ways);
      const parts = drawFunction(`run ${i}`, box, {
        picks,
        strength,
        reach: picks.map((_, line) => within(runs, line * 0.25, line * 0.25 + 0.75)),
        light: 1,
        quiet: 0,
        code: 0,
      });
      return {
        ...parts,
        labels: [...parts.labels, below(`way ${i}`, box, name, "text", strength)],
      };
    }),
  ]);
}

interface Switch {
  readonly move: Move;
  readonly outline: readonly Place[];
  readonly parts: Partial<Parts>;
}
/** The three switches. An allowed move is a filled box. A forbidden one has only a line, and its word is struck out. */
function drawSwitches(
  key: string,
  { at, size: [width, height], gap, word }: SwitchForm,
  forbidden: Readonly<Record<Move, number>>,
  strength: number,
): readonly Switch[] {
  return MOVES.map((move, i): Switch => {
    const corner: Place = [at[0] + i * (width + gap), at[1] - height / 2];
    const middle: Place = [corner[0] + width / 2, at[1]];
    const no = forbidden[move];
    const round = 0.24 * height;
    const text = typeset<Tone>(
      `${key} ${move}`,
      shifted(middle, 0, 0.3 * word),
      move,
      { from: "text", to: "muted", k: no },
      "value",
      { size: word, strength },
    );
    const reach = (width / 2 - 1.2) * smooth(no);
    return {
      move,
      outline: cornersOf(corner, [width, height]),
      parts: {
        surfaces: [
          boxAt<Tone>(`${key} ${move}`, corner, [width, height], round, "button", {
            strength: strength * (1 - no),
          }),
        ],
        lines: [
          lineAround<Tone>(
            `${key} ${move} edge`,
            corner,
            [width, height],
            0.22,
            "muted",
            strength * no,
            round,
          ),
          {
            key: `${key} ${move} no`,
            points: [
              [middle[0] - reach, middle[1]],
              [middle[0] + reach, middle[1]],
            ],
            width: 0.3,
            tone: "muted",
            strength: strength * smooth(within(no, 0, 0.2)),
          },
        ],
        labels: [text],
      },
    };
  });
}

/** 1 for each move that a setting forbids. */
const forbiddenIn = (allowed: Allowed): Readonly<Record<Move, number>> => ({
  cross: allowed.cross ? 0 : 1,
  stop: allowed.stop ? 0 : 1,
  fork: allowed.fork ? 0 : 1,
});

/** The five settings that have a name, one in each row. */
function drawTable({ table: form }: Form, { rows, table }: Shot): Parts {
  return joined(
    SYSTEMS.flatMap(({ name, allowed }, i): readonly Partial<Parts>[] => {
      const y = form.top + i * form.step;
      const strength = afterOther(table) * afterOther(within(rows - i, 0, 1));
      const { switches } = form;
      const text = (
        key: string,
        at: Form["table"]["name"],
        words: string,
        style: "name" | "note",
      ) =>
        typeset<Tone>(`${key} ${name}`, [at.x, y + at.down], words, "text", style, {
          size: at.size,
          anchor: "start",
          strength,
        });
      return [
        {
          labels: [
            text("system", form.name, name, "name"),
            text("promise", form.promise, promiseOf(allowed), "note"),
          ],
        },
        ...drawSwitches(
          `row ${name}`,
          { ...switches, at: shifted(switches.at, 0, y) },
          forbiddenIn(allowed),
          strength,
        ).map(({ parts }) => parts),
      ];
    }),
  );
}

/** The number of the functions that stay. */
const countLabel = ({ count }: Form, words: number, strength: number): Label<Tone> =>
  inMiddle<Tone>("count", count.at, `${words}`, "answer", count.size, {
    anchor: "start",
    strength,
  });

/** The last step: all functions with this number of places, and the setting of the person. */
function drawOwn(form: Form, { allowed, size }: Own, strength: number) {
  const { name, promise } = form.system;
  const switches = drawSwitches("own", form.switches, forbiddenIn(allowed), strength);
  const sizes = pillsOf<Tone>(
    form.sizes,
    "size",
    SIZES.map((one) => `${one} ${one === 1 ? "place" : "places"}`),
    strength,
    { on: "dark", off: "text" },
    (i) => SIZES[i] === size,
  );
  const text = (key: string, at: typeof name, words: string, style: "name" | "note") =>
    typeset<Tone>(key, [at.x, at.down], words, "text", style, {
      size: at.size,
      anchor: "start",
      strength,
    });
  const parts = joined([
    ...functionsOf(size).flatMap((picks, i): readonly Partial<Parts>[] => {
      const box = boxInGrid(form, size, i);
      return [
        drawFunction(`own ${codeOf(picks)}`, box, {
          picks,
          strength,
          reach: picks.map(() => 1),
          light: 0,
          quiet: stays(allowed, picks) ? 0 : 1,
          code: 1,
        }),
        {
          labels: [
            below(`own why ${codeOf(picks)}`, box, saysMoves(picks), "muted", strength, false),
          ],
        },
      ];
    }),
    ...switches.map((one) => one.parts),
    {
      labels: [
        countLabel(form, countOf(allowed, size), strength),
        text("own system", name, systemOf(allowed) ?? "no common name", "name"),
        // The column is small, so the order has its own line.
        ...`each name ${promiseOf(allowed)}`
          .split(", ")
          .map((words, i) =>
            text(
              `own promise ${i}`,
              { ...promise, down: promise.down + 1.3 * i * promise.size },
              words,
              "note",
            ),
          ),
      ],
    },
  ]);
  return { parts, switches, sizes };
}

export function draw(form: Form, shot: Shot, own: Own, isFree: boolean): Drawing<Tone> {
  const { asks, count, forbidden, notes, switches } = shot;
  const yours = drawOwn(form, own, afterOther(shot.own));
  // While a switch moves, the number of the functions is away.
  const settled = Math.min(...MOVES.map((move) => Math.abs(2 * forbidden[move] - 1)));
  const now: Allowed = {
    cross: forbidden.cross < 0.5,
    stop: forbidden.stop < 0.5,
    fork: forbidden.fork < 0.5,
  };
  const left = countOf(now, FOUR);
  const answers = pillsOf<Tone>(form.answers, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "text",
  });
  const pills: readonly Pill<Tone>[] = [...answers, ...yours.sizes];
  const parts = joined([
    ...(shot.four > 0 ? [drawFilm(form, shot)] : []),
    ...drawSwitches("film", form.switches, forbidden, afterOther(switches)).map((one) => one.parts),
    ...(shot.table > 0 ? [drawTable(form, shot)] : []),
    ...(shot.code > 0 ? [drawRuns(form, shot)] : []),
    yours.parts,
    {
      labels: [
        countLabel(form, left, afterOther(count) * smooth(settled)),
        typeset<Tone>(
          "count words",
          form.words.at,
          left === 1
            ? "function stays"
            : left < functionsOf(FOUR).length
              ? "functions stay"
              : "functions",
          "text",
          "name",
          { size: form.words.size, anchor: "start", strength: afterOther(count) * smooth(settled) },
        ),
      ],
    },
  ]);
  return {
    boxes: [],
    surfaces: visible([
      ...parts.surfaces,
      ...pills.map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(parts.lines),
    dots: visible(parts.dots),
    labels: visible([
      ...parts.labels,
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(notes[id])),
      ),
    ]),
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(isFree ? areasOf(yours, own) : []),
    ],
  };
}

/** A click on a switch forbids a move, or allows it again. A click on a pill sets the number of places. */
const areasOf = (
  { switches, sizes }: Pick<ReturnType<typeof drawOwn>, "switches" | "sizes">,
  { allowed, size }: Own,
): readonly Area[] => [
  ...switches.map(
    ({ move, outline }): Area => ({
      key: `switch ${move}`,
      corners: outline,
      label: allowed[move] ? `Forbid the ${move}` : `Allow the ${move}`,
      tabStop: true,
      set: { [move]: allowed[move] ? 0 : 1 },
    }),
  ),
  ...sizes.map((pill) => {
    const one = SIZES[pill.i] ?? 1;
    return areaOf(pill, { places: one }, one === size && one !== FOUR);
  }),
];
