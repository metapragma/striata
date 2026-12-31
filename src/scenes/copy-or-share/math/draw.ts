/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, unit, within } from "../../../math/motion";
import { besideBox } from "../../../math/outline";
import { areaOf, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { drawCode } from "./code";
import { NOTE_IDS, NOTES, type Shot, typesOf } from "./film";
import type { Form } from "./form";
import { type Known, type Program, RULES, type Rule, VALUES } from "./program";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The rule and the program of the last step. */
  readonly rule: Rule;
  readonly program: Program;
}

export const ANSWERS = ["Only Y", "Only X", "X and Y"] as const;
export const ANSWER = ["Copy what belongs only to log.", "Share what belongs to f."] as const;
const RULE_WORDS: Readonly<Record<Rule, string>> = {
  share: "One for all uses",
  own: "Copy Y",
  all: "Copy X and Y",
};

interface Parts {
  readonly surfaces: readonly Surface<Tone>[];
  readonly lines: readonly Line<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
const together = (parts: readonly Parts[]): Parts => ({
  surfaces: parts.flatMap(({ surfaces }) => surfaces),
  lines: parts.flatMap(({ lines }) => lines),
  labels: parts.flatMap(({ labels }) => labels),
});

/** A copy starts exactly over the original, so it can come there at once. */
const comes = (progress: number): number => smooth(within(progress, 0, 0.12));

/** A tile with a word. An arrow is a line, because the font of the picture has none. */
function tile(
  { tile: { height, text } }: Form,
  key: string,
  [x, y]: Place,
  width: number,
  word: string,
  tone: Tone,
  {
    light = 1,
    strength = 1,
    word: seen = 1,
  }: {
    readonly light?: number;
    readonly strength?: number;
    /** 0: another tile is on top of this one and hides its word. */
    readonly word?: number;
  },
): Parts {
  const ink = inkOn(light);
  const long = 0.62 * height;
  const [left, tip]: readonly Place[] = [
    [x - long / 2, y],
    [x + long / 2, y],
  ] as const;
  const side = (way: number): Place => [x + 0.16 * long, y + way * 0.26 * long];
  return {
    surfaces: [
      boxAt<Tone>(key, [x - width / 2, y - height / 2], [width, height], 0.18 * height, tone, {
        light,
        strength,
      }),
    ],
    lines:
      word === ARROW && left !== undefined && tip !== undefined
        ? [
            {
              key: `${key} arrow`,
              points: [left, tip, side(-1), tip, side(1)],
              width: 0.085 * long,
              tone: ink,
              strength: strength * seen,
            },
          ]
        : [],
    labels:
      word === ARROW
        ? []
        : [inMiddle<Tone>(`${key} word`, [x, y], word, ink, text, { strength: strength * seen })],
  };
}
const ARROW = "→";

/** How much of the word of a tile a person sees below the tiles on top of it, in the same column. */
const wordBelow = (
  { tile: { height } }: Form,
  y: number,
  onTop: readonly { readonly y: number; readonly strength: number }[],
): number =>
  onTop.reduce((seen, { y: other, strength }) => {
    const isFree = smooth(within(Math.abs(y - other) / height, 0.7, 0.95));
    return seen * (1 - strength * (1 - isFree));
  }, 1);

/** The tile of a type that the compiler knows. If it does not fit, it is bright. */
function knownTile(
  form: Form,
  key: string,
  at: Place,
  type: Known,
  strength: number,
  fails: number,
): Parts {
  const width = form.tile.known[type];
  const quiet = tile(form, key, at, width, type, "known", { light: 0, strength });
  const [ground] = tile(form, `${key} fails`, at, width, type, "clash", {
    strength: strength * fails,
  }).surfaces;
  return {
    ...quiet,
    surfaces: [...quiet.surfaces, ...(ground === undefined ? [] : [ground])],
    labels: quiet.labels.map((label) => ({
      ...label,
      parts: label.parts.map((part) => ({ ...part, tone: inkOn(fails) })),
    })),
  };
}

/** A block below tiles that are equal, from the outer edges of these tiles. */
function block(
  { tile: { height }, pad }: Form,
  key: string,
  [left, top]: Place,
  [right, bottom]: Place,
  strength: number,
): Surface<Tone> {
  return boxAt<Tone>(
    `block ${key}`,
    [left - pad, top - height / 2 - pad],
    [right - left + 2 * pad, bottom - top + height + 2 * pad],
    0.18 * height + pad,
    "block",
    { strength },
  );
}

/** The box around the tiles that belong only to `log`. */
function boxOf(
  { own, arrow, outer, tile: { height, letter }, room }: Form,
  key: string,
  y: number,
  withOuter: number,
  strength: number,
): Surface<Tone> {
  const left = own - letter / 2 - room;
  const right = mix(arrow, outer, withOuter) + letter / 2 + room;
  return boxAt<Tone>(
    `box ${key}`,
    [left, y - height / 2 - 0.6 * room],
    [right - left, height + 1.2 * room],
    0.18 * height + 0.6 * room,
    "ground",
    { strength },
  );
}

const TURN_PARTS = 10;
/**
 * A line to the type of `x`: from a tile to the right, and then up. The lines of the rows run side by side:
 * the line of a lower row is more to the right. It ends at the edge of the tile.
 */
function toOuter(
  { outer, apart, turn, line, tile: { height, letter } }: Form,
  key: string,
  [x, y]: Place,
  lane: number,
  end: number,
  strength: number,
): readonly Line<Tone>[] {
  const across = outer + (lane - 1) * apart;
  const radius = Math.min(turn, Math.abs(y - end));
  const corner = Array.from({ length: TURN_PARTS + 1 }, (_, i): Place => {
    const angle = (i / TURN_PARTS) * (Math.PI / 2);
    return [across - radius * (1 - Math.sin(angle)), y - radius * (1 - Math.cos(angle))];
  });
  const [half, up] = [letter / 2, height / 2];
  const [points] = besideBox(
    [[x, y], ...corner, [across, end]],
    [
      [outer - half, end - up],
      [outer + half, end + up],
    ],
  );
  return points === undefined ? [] : [{ key, points, width: line, tone: "outer", strength }];
}

/** The type of `log`: its input Y and its arrow, and the line to the type of its result. */
function typeOfLog(
  form: Form,
  key: string,
  y: number,
  lane: number,
  end: number,
  {
    light,
    strength,
    word,
    whole = strength,
  }: { light: number; strength: number; word: number; whole?: number },
): Parts {
  const { own, arrow, line, tile: size } = form;
  const half = size.letter / 2;
  const tiles = together([
    tile(form, `${key} Y`, [own, y], size.letter, "Y", "own", { light, strength, word }),
    tile(form, `${key} arrow`, [arrow, y], size.letter, ARROW, "own", {
      light,
      strength: whole,
      word,
    }),
  ]);
  return {
    ...tiles,
    lines: [
      ...tiles.lines,
      {
        key: `${key} input`,
        points: [
          [own + half, y],
          [arrow - half, y],
        ],
        width: line,
        tone: "own",
        strength: whole,
      },
      ...toOuter(form, `${key} result`, [arrow + half, y], lane, end, whole),
    ],
  };
}

/** The two calls with their values: each one has its own `y`, and both have the same `x`. */
function drawValues(form: Form, shot: Shot): Parts {
  const { own, rows, tile: size } = form;
  return together(
    ([0, 1] as const).map((i): Parts => {
      const at: Place = [own, rows[i + 2] ?? 0];
      const value = tile(form, `value ${i + 1}`, at, size.letter, VALUES[i], "own", {
        strength: shot.ys,
      });
      const from: Place = [own + size.letter / 2, at[1]];
      return {
        ...value,
        lines: toOuter(form, `value ${i + 1} x`, from, i + 1, rows[0], shot.x),
      };
    }),
  );
}

/** The blocks of the picture: they lie below all tiles. */
function drawBlocks(form: Form, shot: Shot, [first, second]: readonly [Known, Known]) {
  const { own, outer, rows, seam, tile: size } = form;
  const half = size.letter / 2;
  const [w1, w2] = [size.known[first], size.known[second]];
  const wide = [size.letter, w1, w2].map((_, i, all) => Math.max(...all.slice(0, i + 1)));
  const step = Math.min(Math.floor(shot.shared), 1);
  const done = shot.shared - step;
  const width = mix(wide[step] ?? 0, wide[step + 1] ?? 0, done);
  const bottom = mix(rows[step + 1] ?? 0, rows[step + 2] ?? 0, done);
  const textEnd = outer + half + seam + size.known.text;
  // How much of the two known types is at the one X.
  const intIsThere = smooth(within(shot.int, 0.9, 1));
  const isInt = shot.call * intIsThere;
  const isText = shot.need * smooth(within(shot.up, 0.9, 1));
  return [
    block(
      form,
      "one Y",
      [own - width / 2, rows[1]],
      [own + width / 2, bottom],
      smooth(within(shot.shared, 0, 0.25)),
    ),
    ...([w1, w2] as const).map((known, i) => {
      const y = rows[i + 2] ?? 0;
      return block(
        form,
        `Y ${i + 1}`,
        [own - half - seam - known, y],
        [own + half, y],
        shot.joined,
      );
    }),
    block(
      form,
      "one X",
      [outer - half - intIsThere * (seam + size.known.int), rows[0]],
      [mix(outer + half, textEnd, isText), rows[0]],
      Math.max(isInt, isText),
    ),
    block(form, "X 1", [outer - half, rows[2]], [textEnd, rows[2]], shot.joinedOuter),
  ];
}

/** The tiles of all types, their lines, and the value that goes to `trim`. */
function drawTypes(form: Form, { shot, program }: Moment): Parts {
  const { own, outer, rows, seam, tile: size } = form;
  const half = size.letter / 2;
  const types = typesOf(program);
  const { bright } = shot;
  const down = within(shot.copy, 0.25, 1);
  const copied = comes(down);
  const outerCopied = comes(shot.copyOuter);
  /** The value of `x` lies on the types on its way to `trim`. */
  const five = {
    y: mix(rows[0], rows[2], smooth(within(shot.run, 0.25, 0.8))),
    strength: smooth(within(shot.value, 0, 0.12)),
    // The letter below it goes away first.
    word: smooth(within(shot.value, 0.12, 0.25)),
  };
  /** The copies start below the original. The copy for the second use is below the one for the first use. */
  const copies = ([1, 0] as const).map((i) => {
    const at = (use: 0 | 1) => ({
      y: mix(rows[1], rows[use + 2] ?? 0, smooth(down)),
      outerY: mix(rows[0], rows[use + 2] ?? 0, shot.copyOuter),
    });
    const [here, first] = [at(i), at(0)];
    const isBelow = i === 1;
    return {
      i,
      ...here,
      word: wordBelow(form, here.y, [
        { y: rows[1], strength: 1 },
        ...(isBelow ? [{ y: first.y, strength: 1 }] : []),
      ]),
      outerWord: wordBelow(form, here.outerY, [
        { y: rows[0], strength: 1 },
        ...(isBelow ? [{ y: first.outerY, strength: 1 }] : []),
        five,
      ]),
    };
  });
  const boxes = [
    ...copies.map(({ i, y }) => boxOf(form, `use ${i + 1}`, y, shot.copyOuter, copied)),
    boxOf(form, "log", rows[1], 0, shot.box),
  ];
  const drawn = together([
    ...copies.map(({ i, y, outerY, word }) =>
      typeOfLog(form, `use ${i + 1}`, y, i + 1, outerY, {
        light: bright.uses,
        strength: copied,
        word,
      }),
    ),
    typeOfLog(form, "log", rows[1], 0, rows[0], {
      light: bright.log,
      strength: shot.types,
      word: 1,
      whole: shot.arrow,
    }),
    ...copies.map(({ i, outerY, outerWord }) =>
      tile(form, `use ${i + 1} X`, [outer, outerY], size.letter, "X", "outer", {
        light: bright.outer,
        strength: outerCopied,
        word: outerWord,
      }),
    ),
    drawOuter(form, shot, wordBelow(form, rows[0], [five])),
    ...([0, 1] as const).map((i) => {
      const width = size.known[types[i]];
      // First this tile makes room, and then the own Y of the use comes to its place.
      const x = own - smooth(within(shot.copy, 0, 0.35)) * (half + seam + width / 2);
      const at: Place = [x, rows[i + 2] ?? 0];
      return knownTile(form, `known ${i + 1}`, at, types[i], shot.known[i], shot.ownFails);
    }),
    knownTile(
      form,
      "trim needs text",
      [outer + half + seam + size.known.text / 2, mix(rows[2], rows[0], shot.up)],
      "text",
      shot.need,
      Math.max(shot.outerFails, shot.value * within(shot.run, 0.8, 1)),
    ),
    tile(form, "value 5", [outer, five.y], size.letter, "5", "outer", five),
  ]);
  return { ...drawn, surfaces: [...boxes, ...drawBlocks(form, shot, types), ...drawn.surfaces] };
}

/** The type of the 5 in the last row. On its way up to X, it goes over the lines of the other rows. */
function drawCall(form: Form, { call, int, outerFails }: Shot): Parts {
  const { outer, rows, seam, tile: size } = form;
  const x = outer - size.letter / 2 - seam - size.known.int / 2;
  return knownTile(form, "x is int", [x, mix(rows[4], rows[0], int)], "int", call, outerFails);
}

/** The tile of `x`: first the value, and then its type. */
function drawOuter(form: Form, { x, types, bright: { outer: light } }: Shot, word: number): Parts {
  const { outer, rows, tile: size } = form;
  const at: Place = [outer, rows[0]];
  const one = tile(form, "X", at, size.letter, "X", "outer", { light, strength: unit(x + types) });
  return {
    ...one,
    labels: [
      ...one.labels.map((label) => ({ ...label, strength: afterOther(types * word) })),
      inMiddle<Tone>("x word", at, "5", inkOn(light), size.text, { strength: afterOther(x) }),
    ],
  };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, rule, program } = moment;
  const code = drawCode(form, shot, program);
  const values = drawValues(form, shot);
  const types = drawTypes(form, moment);
  const call = drawCall(form, shot);
  const tones = { on: "dark", off: "text" } as const;
  const free = afterOther(shot.free);
  const answers = pillsOf<Tone>(form.pills, "answer", ANSWERS, afterOther(shot.ask), tones);
  const rules = pillsOf<Tone>(
    form.pills,
    "rule",
    RULES.map((name) => RULE_WORDS[name]),
    free,
    tones,
    (i) => RULES[i] === rule,
  );
  const trims = pillsOf<Tone>(
    { ...form.pills, ...form.trim },
    "trim",
    ["trim"],
    free,
    tones,
    () => program.trim,
  );
  const pills = [...answers, ...rules, ...trims];
  return {
    boxes: [],
    surfaces: visible([
      ...types.surfaces,
      ...values.surfaces,
      ...pills.map(
        ({ key, outline, strength, on }): Surface<Tone> => ({
          key,
          outline,
          tone: on ? "text" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible([...values.lines, ...types.lines, ...code.lines]),
    dots: [],
    labels: visible([
      ...code.labels,
      ...values.labels,
      ...types.labels,
      ...pills.map(({ text }) => text),
      ...answerLines(form, shot),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    moving: {
      plates: [],
      surfaces: visible(call.surfaces),
      lines: [],
      labels: visible(call.labels),
    },
    areas: [
      ...(shot.ask === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? [
            ...code.values.map(({ i, from, to }): Area => {
              const now = program.values[i];
              const next = 1 - VALUES.indexOf(now);
              return {
                key: `change value ${i + 1}`,
                corners: cornersOf(from, [to[0] - from[0], to[1] - from[1]]),
                label: `${i === 0 ? "First" : "Second"} use: the value ${now}. Change it to ${VALUES[next]}`,
                tabStop: true,
                set: { [i === 0 ? "first" : "second"]: next },
              };
            }),
            // A click on the rule of the steps does nothing while it is there.
            ...rules
              .filter(({ i, on }) => !(on && RULES[i] === FIRST_RULE))
              .map((pill) => areaOf(pill, { rule: pill.i }, pill.on)),
            ...trims.map((pill) => areaOf(pill, { trim: program.trim ? 0 : 1 }, pill.on)),
          ]
        : []),
    ],
  };
}

export const FIRST_RULE: Rule = "own";

/** The answer of the scene, at the place of the notes. */
function answerLines({ half, note, answer }: Form, shot: Shot): readonly Label<Tone>[] {
  return (note.line === null ? [ANSWER.join(" ")] : ANSWER).map((words, i) =>
    typeset<Tone>(`answer ${i}`, [-half, note.y + i * (note.line ?? 0)], words, "answer", "value", {
      size: answer,
      anchor: "start",
      strength: afterOther(shot.answer),
    }),
  );
}
