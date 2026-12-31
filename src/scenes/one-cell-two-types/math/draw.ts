/** The picture of a moment, in one of the two forms. */
import { cornersOf } from "../../../math/cards";
import {
  type Area,
  between,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  lineBelow,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { emptyPlace, fieldTile, wordsAt } from "../../../math/fields";
import { afterOther } from "../../../math/film";
import { joined, type Layer } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { answerLines, areaOf, HALF, noteLines, pillsOf } from "../../../math/parts";
import { blend } from "../../../math/recovery/parts";
import { COLUMNS, type Column, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import {
  FIRST_PROGRAM,
  judge,
  listsOf,
  needsOf,
  type Program,
  RULES,
  type Rule,
  VALUES,
  type Value,
} from "./program";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  readonly rule: Rule;
  readonly program: Program;
}

export const ANSWERS = ["Nothing", "The 5", "A text"] as const;
export const ANSWER = ["It is wrong if all uses share", "one thing that can change."] as const;
export const FIRST_RULE: Rule = "one";
const RULE_WORDS: Readonly<Record<Rule, string>> = {
  one: "One type for all",
  each: "A type for each use",
};
const HEADS: Readonly<Record<Column, string>> = { types: "elements", lists: "list" };

type Parts = Partial<Layer<Tone>>;
/** The two uses of the list: line 2 and line 3. */
const USES = [1, 2] as const;
type Use = (typeof USES)[number];
interface OnItsWay {
  readonly at: Place;
  readonly strength: number;
}

/** A copy starts exactly below the original, so it can come there at once. */
const comes = (progress: number): number => smooth(within(progress, 0, 0.05));

const placeOf = ({ column, rows }: Form, name: Column, line: 0 | Use): Place => [
  column[name][0],
  rows[line],
];
/** The edge of a column, at the side of the other one. */
const edgeOf = ({ column }: Form, name: Column): number =>
  column[name][0] + ((name === "types" ? 1 : -1) * column[name][1]) / 2;

/** A tile from line 1 down over more lines. `down`: how many, from 0 to 2. */
function highTile(form: Form, name: Column, down: number): readonly [at: Place, height: number] {
  const [first, second, third] = form.rows;
  const bottom = down < 1 ? mix(first, second, down) : mix(second, third, down - 1);
  return [[form.column[name][0], (first + bottom) / 2], bottom - first + form.height];
}
/** How much of the row of a use a high tile covers. */
const covers = (down: number, use: Use): number => smooth(within(down, use - 0.2, use));

/** How much of a word is free of a tile. `gap`: from the middle of the word to the middle of the tile, in tiles. */
const isFreeAt = (gap: number): number => smooth(within(gap, 0.7, 0.95));

/** The words for what is in a list. */
const contentOf = (values: readonly Value[]): string =>
  values.length === 0 ? "[ ]" : `[${values.join(", ")}]`;

/** The unknown type of line 1, the types that the uses need, and the copies. */
function drawTypes(form: Form, { shot, rule, program }: Moment): Parts {
  const { x, needs, copy, joined: isJoined, one, typeFails, crash, bright } = shot;
  const { size, height, inside } = form;
  const width = form.column.types[1];
  const known = needsOf(program);
  // All uses need the same type, so the one X is this type.
  const isSame = rule === "one" && known[0] === known[1];
  const [middle, high] = highTile(form, "types", 2 * one);
  const original = fieldTile(
    "X",
    middle,
    [width, high],
    "set",
    isSame ? [[known[0], size.type, 1]] : [],
    {
      light: bright.types,
      strength: x,
      row: height,
    },
  );
  const letter = isSame
    ? {}
    : wordsAt("X", placeOf(form, "types", 0), ["X"], size.type, inkOn(bright.types), afterOther(x));
  const heightOf = (use: Use): number => mix(form.rows[0], form.rows[use], copy);
  const isCopied = comes(copy);
  /** How much of a word at the height `y` a person sees below the copies on top of it. */
  const seenBelow = (y: number, copies: readonly Use[]): number =>
    copies.reduce<number>((seen, use) => {
      return seen * (1 - isCopied * (1 - isFreeAt(Math.abs(y - heightOf(use)) / height)));
    }, 1);
  const wanted = USES.map((use, i): Parts => {
    const at = placeOf(form, "types", use);
    const type = known[i] ?? "int";
    const place = [width - 2 * inside, height - 2 * inside] as const;
    const strength = isSame ? 0 : (needs[i] ?? 0);
    // An empty place that waits for a type. It is bright if the type does not come.
    return joined<Tone>([
      emptyPlace(`need ${use + 1}`, at, place, strength),
      fieldTile(`wrong ${use + 1}`, at, place, "clash", [], { strength: strength * typeFails }),
      wordsAt(
        `need ${use + 1}`,
        at,
        [type],
        size.type,
        inkOn(typeFails),
        strength * seenBelow(at[1], USES),
      ),
    ]);
  });
  // The copy for the last line is below the other one, and both are below the tile of line 1.
  const copies = [...USES].reverse().map((use): Parts => {
    const y = heightOf(use);
    const isBelow = seenBelow(y, use === 2 ? [1] : []);
    const isFree = isFreeAt((y - form.rows[0]) / height);
    return fieldTile(
      `copy ${use + 1}`,
      [form.column.types[0], y],
      [width, height],
      "set",
      [
        ["X", size.type, afterOther(1 - isJoined) * isFree * isBelow],
        [known[use - 1] ?? "int", size.type, afterOther(isJoined)],
      ],
      { light: bright.types, strength: isCopied, clash: use === 2 ? crash : 0 },
    );
  });
  // The one X lies below the types in it, and the first X lies on top of its copies.
  return joined<Tone>(
    one > 0 ? [original, letter, ...wanted] : [...wanted, ...copies, original, letter],
  );
}

/** The lists: one for all lines, or one for each call. */
function drawLists(form: Form, { shot, program }: Moment): Parts {
  const { made, down, none, own, enter, puts, unknown, bright } = shot;
  const { size, height } = form;
  const width = form.column.lists[1];
  const light = bright.lists;
  const ink = inkOn(light);
  const [middle, high] = highTile(form, "lists", down);
  // If line 2 puts nothing in, the value goes away, and `[ ]` comes back.
  const contents = listsOf({ ...program, puts: true });
  /** What the list of a use has: the value of line 2 is there when it has come. */
  const inside = (key: string, use: Use, strength: number): Parts => {
    const at = placeOf(form, "lists", use);
    const full = contents[use].length > 0 ? smooth(within(enter, 0.9, 1)) : 0;
    // The value on its way lies on the words.
    const { at: way, strength: there } = valuesOf(form, shot)[use === 1 ? 0 : 1];
    const gap = (Math.abs(way[0] - at[0]) - form.value / 2) / size.type;
    const seen = strength * (1 - there * (1 - smooth(within(gap, 0.7, 1.2))));
    return joined<Tone>([
      wordsAt(
        `${key} empty ${use + 1}`,
        at,
        [contentOf([])],
        size.type,
        ink,
        seen * (1 - full * (1 - afterOther(1 - puts))),
      ),
      wordsAt(
        `${key} full ${use + 1}`,
        at,
        [contentOf([program.value])],
        size.type,
        ink,
        seen * full * afterOther(puts),
      ),
    ]);
  };
  const first = placeOf(form, "lists", 0);
  return joined<Tone>([
    emptyPlace("no list", first, [width, height], none),
    wordsAt("no list", first, ["no list"], size.small, "text", afterOther(none)),
    emptyPlace("unknown list", placeOf(form, "lists", 2), [width, height], unknown),
    wordsAt("unknown", placeOf(form, "lists", 2), ["?"], size.type, "text", afterOther(unknown)),
    fieldTile("one list", middle, [width, high], "kept", [], {
      light,
      strength: made,
      row: height,
    }),
    wordsAt("one empty 1", first, [contentOf([])], size.type, ink, afterOther(made)),
    ...USES.map((use) => inside("one", use, made * covers(down, use))),
    ...USES.map((use) =>
      joined<Tone>([
        fieldTile(`own list ${use + 1}`, placeOf(form, "lists", use), [width, height], "kept", [], {
          light,
          strength: own,
        }),
        inside("own", use, afterOther(own)),
      ]),
    ),
  ]);
}

/** Each use works with its list through its type. */
const drawWays = (form: Form, { copy, one, made, down, own }: Shot): readonly Line<Tone>[] =>
  USES.map((use) => {
    const y = form.rows[use];
    const isTyped = Math.max(smooth(within(copy, 0.9, 1)), covers(2 * one, use));
    return {
      key: `way ${use + 1}`,
      points: [
        [edgeOf(form, "types"), y],
        [edgeOf(form, "lists"), y],
      ],
      width: form.line,
      tone: "kept",
      strength: isTyped * Math.max(made * covers(down, use), own),
    };
  });

/** The value on its way: from the type of line 2 into the list, and from the list to the type of line 3. */
function valuesOf(form: Form, shot: Shot): readonly [In: OnItsWay, Out: OnItsWay] {
  const { enter, five, leave, made, down, own } = shot;
  const beside = edgeOf(form, "types") + 0.5 * form.value + 1;
  const inside = (use: Use): Place => placeOf(form, "lists", use);
  // It moves only if its list is there.
  const isThere = within(Math.max(made * covers(down, 1), own), 0.99, 1);
  return [
    {
      at: between([beside, form.rows[1]], inside(1), smooth(within(enter, 0.15, 0.95))),
      strength: isThere * smooth(within(enter, 0, 0.12)) * (1 - smooth(within(enter, 0.95, 1))),
    },
    {
      at: between(inside(2), [beside, form.rows[2]], smooth(within(leave, 0.12, 1))),
      strength: smooth(within(five, 0, 0.1)),
    },
  ];
}
const drawValue = (form: Form, { shot, program }: Moment): Layer<Tone> =>
  joined<Tone>(
    valuesOf(form, shot).map(({ at, strength }, i) =>
      fieldTile(
        i === 0 ? "value in" : "value out",
        at,
        [form.value, form.value],
        "kept",
        [[program.value, form.size.type, 1]],
        { strength },
      ),
    ),
  );

/** `quiet`: how much of its color a part of the code loses. */
const plain = (text: string, quiet = 0): Part<Tone> => ({
  text,
  tone: blend("text", "muted", quiet),
});
const inList = (text: string, quiet = 0): Part<Tone> => ({
  text,
  tone: blend("kept", "muted", quiet),
});

/** The code of a line, as three parts. The middle one is what goes into the list, or the list itself. */
function codeOf(
  line: 0 | Use,
  { isFunction, value, puts }: Program,
): readonly [string, string, string] {
  const list = isFunction ? "list()" : "list";
  if (line === 0) {
    return [isFunction ? "list = () => " : "list = ", "[]", ""];
  }
  if (line === 1 && puts) {
    return [`${list}.push(`, value, ")"];
  }
  return [`${list}.map(${line === 1 ? "half" : "trim"})`, "", ""];
}

/** The three lines of code. A line below a part says that a person can change it. */
function drawCode(form: Form, { shot, program }: Moment) {
  const { code: size } = form.size;
  const row = (key: string, line: 0 | Use, parts: readonly Part<Tone>[], strength: number) =>
    typeset<Tone>(
      `code ${key}`,
      [-form.half, form.rows[line] + HALF * size],
      parts,
      "text",
      "note",
      {
        anchor: "start",
        size,
        strength,
      },
    );
  /** The two forms of the program, and in line 2 also: it puts a value in, or it only reads. */
  const forms = [false, true].flatMap((isFunction) =>
    [true, false].map((puts) => ({
      isFunction,
      puts,
      isThere: afterOther(isFunction ? shot.function : 1 - shot.function),
      hasLine2: afterOther(puts ? shot.puts : 1 - shot.puts),
    })),
  );
  const labels = ([0, 1, 2] as const).flatMap((line) => {
    const quiet = line === 0 ? 0 : shot.decides;
    return forms
      .filter(({ puts }) => line === 1 || puts)
      .map(({ isFunction, puts, isThere, hasLine2 }) => {
        const [before, changing, after] = codeOf(line, { ...program, isFunction, puts });
        return row(
          `${line + 1} ${isFunction ? "function" : "list"}${puts ? "" : " reads"}`,
          line,
          [plain(before, quiet), inList(changing, quiet), plain(after, quiet)].filter(
            ({ text }) => text !== "",
          ),
          afterOther(shot.lines[line]) * isThere * (line === 1 ? hasLine2 : 1),
        );
      });
  });
  /** The place of the part that changes: from the end of `before` to its own end. */
  const placeOfPart = (line: 0 | 1) => {
    const [before, changing] = codeOf(line, program);
    // In line 1, all after the "=" changes.
    const start = line === 0 ? "list = " : before;
    const [, from] = edgesOf(row("start", line, [plain(start)], 1));
    const whole = row(`end ${line + 1}`, line, [plain(before + changing)], 1);
    const mark = lineBelow<Tone>(whole, "text", shot.free);
    return {
      to: edgesOf(whole)[1],
      from,
      mark: {
        ...mark,
        points: mark.points.map(([x, y]): Place => [Math.max(x, from + 0.1 * size), y]),
      },
    };
  };
  const [first, second] = [placeOfPart(0), placeOfPart(1)];
  return { labels, first, second };
}

/** The names of the columns, and what the compiler and the program say. */
function drawWords(form: Form, { shot, rule, program }: Moment): readonly Label<Tone>[] {
  const { fits, crashes } = judge(rule, program);
  const word = (key: string, name: Column, y: number, text: string, strength: number) =>
    typeset<Tone>(key, [form.column[name][0], y], text, "text", "value", {
      size: form.size.say,
      strength: afterOther(strength),
    });
  return [
    ...COLUMNS.map((name) =>
      typeset<Tone>(
        `head ${name}`,
        [form.column[name][0], form.head],
        HEADS[name],
        "muted",
        "note",
        {
          size: form.size.head,
          strength: afterOther(name === "types" ? shot.x : shot.made + shot.none),
        },
      ),
    ),
    word("says types", "types", form.says, fits ? "it fits" : "type error", shot.checked),
    word(
      "says lists",
      "lists",
      form.says,
      fits ? (crashes ? "it crashes" : "it runs well") : crashes ? "would crash" : "would run",
      shot.ran,
    ),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, rule } = moment;
  const tones = { on: "dark", off: "text" } as const;
  const answers = pillsOf<Tone>(form.pills, "answer", ANSWERS, afterOther(shot.ask), tones);
  const rules = pillsOf<Tone>(
    form.pills,
    "rule",
    RULES.map((name) => RULE_WORDS[name]),
    afterOther(shot.free),
    tones,
    (i) => RULES[i] === rule,
  );
  const pills = [...answers, ...rules];
  const code = drawCode(form, moment);
  const parts = joined<Tone>([drawTypes(form, moment), drawLists(form, moment)]);
  const value = drawValue(form, moment);
  return {
    boxes: [],
    surfaces: visible([
      ...parts.surfaces,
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
    lines: visible([...parts.lines, ...drawWays(form, shot), code.first.mark, code.second.mark]),
    dots: [],
    labels: visible([
      ...parts.labels,
      ...code.labels,
      ...drawWords(form, moment),
      ...pills.map(({ text }) => text),
      ...answerLines<Tone>(form, ANSWER, "answer", afterOther(shot.answer)),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    // The value lies on the lines and on the list.
    moving: {
      plates: [],
      surfaces: visible(value.surfaces),
      lines: [],
      labels: visible(value.labels),
    },
    areas: [
      ...(shot.ask === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(shot.free === 1 ? [...codeAreas(form, moment, code), ...ruleAreas(rules)] : []),
    ],
  };
}

/** A click on line 1 makes a function of it, and a click on the value of line 2 changes this value. */
function codeAreas(
  form: Form,
  { program }: Moment,
  { first, second }: ReturnType<typeof drawCode>,
): readonly Area[] {
  const { code: size } = form.size;
  const around = (line: 0 | 1, from: number, to: number): readonly Place[] => {
    // A short part also has a place that a finger can hit.
    const width = Math.max(to - from + 0.7 * size, 1.8 * size);
    return cornersOf(
      [(from + to) / 2 - width / 2, form.rows[line] - 0.9 * size],
      [width, 1.8 * size],
    );
  };
  return [
    {
      key: "change line 1",
      corners: around(0, first.from, first.to),
      label: "Line 1: a function that makes a new list",
      pressed: program.isFunction,
      tabStop: true,
      set: { function: program.isFunction ? 0 : 1 },
    },
    {
      key: "change line 2",
      corners: around(1, second.from, second.to),
      label: "Line 2: a text in place of the 5",
      pressed: program.value !== FIRST_PROGRAM.value,
      tabStop: true,
      set: { value: 1 - VALUES.indexOf(program.value) },
    },
  ];
}

/** A click on the rule of the steps does nothing while it is there. */
const ruleAreas = (pills: ReturnType<typeof pillsOf<Tone>>): readonly Area[] =>
  pills
    .filter(({ i, on }) => !(on && RULES[i] === FIRST_RULE))
    .map((pill) => areaOf(pill, { rule: pill.i }, pill.on));
