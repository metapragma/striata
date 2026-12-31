/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, unit, within } from "../../../math/motion";
import { areaOf, HALF_WORD, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import {
  FIRST_CALLS,
  FIRST_RULE,
  HEADS,
  type Head,
  NOTE_IDS,
  NOTES,
  SAY_IDS,
  SAYS,
  type Shot,
} from "./film";
import type { Form, Pair } from "./form";
import {
  codeOf,
  EXACT,
  FIELDS,
  type Field,
  type Has,
  judge,
  type Known,
  NAMES,
  type Name,
  NEW_ID,
  RULES,
  type Rule,
  typeOf,
  VALUES,
} from "./program";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The type and the two records of the last step. */
  readonly rule: Rule;
  readonly calls: readonly [Has, Has];
}

export const ANSWERS = ["There are others", "The others stay the same"] as const;
export const ANSWER = ["Name one field. Give all the others", "one name, in and out."] as const;
const RULE_WORDS: Readonly<Record<Rule, string>> = {
  exact: "id and city",
  loose: "Only the id",
  rest: "R for the others",
};
/** The names of the functions, below or beside their types. */
const TITLES: Readonly<Record<Head, string>> = {
  set: "type of setId",
  read: "type of trimId",
  add: "type of add",
};
/** The stack of each call, from its top. The third value and its type come from the record of this call. */
export const STACKS = [
  { values: ["5", "6", VALUES.city, "7"], last: "int" },
  { values: ["2", "4", VALUES.size, VALUES.id], last: "text" },
] as const satisfies readonly { readonly values: readonly string[]; readonly last: Known }[];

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
const NOTHING: Parts = { surfaces: [], lines: [], labels: [] };

/** A part starts exactly over the original, so it can come there at once. */
const comes = (progress: number): number => smooth(within(progress, 0, 0.12));
/** The strength of the quiet frame around the places of an open tile. */
const FRAME = 0.55;
/** A new part comes when the parts that move have left its place. */
const later = (progress: number): number => smooth(within(progress, 0.5, 1));

type Words = readonly (readonly [words: string, size: number, strength: number])[];

/** A place for a field, from its middle. A place without a tile is an absent field. */
function place(form: Form, key: string, [x, y]: Place, width: number, strength: number): Parts {
  const { height } = form;
  return {
    ...NOTHING,
    surfaces: [
      boxAt<Tone>(key, [x - width / 2, y - height / 2], [width, height], 0.18 * height, "empty", {
        light: 0,
        strength,
      }),
    ],
  };
}

/** A tile with words. If it does not fit, it is bright. */
function tile(
  form: Form,
  key: string,
  [x, y]: Place,
  width: number,
  tone: Tone,
  words: Words,
  {
    light = 1,
    strength = 1,
    clash = 0,
    height = form.height,
  }: {
    readonly light?: number;
    readonly strength?: number;
    readonly clash?: number;
    readonly height?: number;
  },
): Parts {
  const box = (name: string, color: Tone, how: { light?: number; strength: number }) =>
    boxAt<Tone>(
      name,
      [x - width / 2, y - height / 2],
      [width, height],
      0.18 * form.height,
      color,
      how,
    );
  const ink = inkOn(Math.max(light, clash));
  return {
    surfaces: [
      box(key, tone, { light, strength }),
      box(`${key} clash`, "clash", { strength: strength * clash }),
    ],
    lines: [],
    labels: words.map(([text, size, seen]) =>
      inMiddle<Tone>(`${key} ${text}`, [x, y], text, ink, size, { strength: strength * seen }),
    ),
  };
}

/** Words at a place, with no tile. Each part has its own line. */
const said = (
  key: string,
  [x, y]: Place,
  words: readonly string[],
  size: number,
  tone: Paint<Tone>,
  strength: number,
): Parts => ({
  ...NOTHING,
  labels: words.map((line, i) =>
    inMiddle<Tone>(
      `${key} ${line}`,
      [x, y + (i - (words.length - 1) / 2) * 1.1 * size],
      line,
      tone,
      size,
      { strength },
    ),
  ),
});
const NOT_KNOWN = ["not", "known"];

/** The name of a row, at the left of its places. */
const nameOf = (
  { size }: Form,
  key: string,
  { names }: Pair,
  y: number,
  name: string,
  strength: number,
): readonly Label<Tone>[] =>
  names === null
    ? []
    : [
        typeset<Tone>(
          `${key} name ${name}`,
          [names, y + HALF_WORD * size.name],
          name,
          name === "id" ? "set" : "text",
          "note",
          { anchor: "end", size: size.name, strength },
        ),
      ];
/** The names of the rows. The last row stands for all names that are not in the picture. */
const ROW_NAMES: Readonly<Record<Name, string>> = {
  id: "id",
  city: "city",
  size: "size",
  others: "…",
};

/** "in" and "out" above the two sides. */
const sides = ({ size }: Form, key: string, pair: Pair, strength: number): readonly Label<Tone>[] =>
  (["in", "out"] as const).map((side) =>
    typeset<Tone>(`${key} ${side}`, [pair[side], pair.head], side, "muted", "note", {
      size: size.name,
      strength,
    }),
  );

/** The line from an input to the same thing in the output. */
const same = (
  { line }: Form,
  key: string,
  pair: Pair,
  y: number,
  strength: number,
): Line<Tone> => ({
  key,
  points: [
    [pair.in + pair.width / 2, y],
    [pair.out - pair.width / 2, y],
  ],
  width: line,
  tone: "kept",
  strength,
});

/** The one tile for all other names. On a stack, it starts one row below. */
function restOf({ height }: Form, { rows }: Pair, stack: number) {
  const top = mix(rows[1], rows[2], stack) - height / 2;
  const bottom = rows[3] + height / 2;
  return { y: (top + bottom) / 2, height: bottom - top };
}
/** The second number on a stack: between the first one and the rest. */
const secondOf = ({ rows }: Pair): number => (rows[0] + rows[2]) / 2;

/** The names of the fields that the function does not know. */
const OTHERS = ["city", "size", "others"] as const satisfies readonly Name[];

/** The type of the function, with the names of its rows. */
function drawType(form: Form, shot: Shot): Parts {
  const { type: pair, size } = form;
  const { rows, width } = pair;
  const { exact, loose, rest } = shot.form;
  const { stack } = shot;
  const light = shot.bright.type;
  const shown = unit(exact + loose + rest);
  const reads = shot.reads * (1 - stack);
  const others = restOf(form, pair, stack);
  const known = (word: Known): Words => [[word, size.type, 1]];
  const both = (["in", "out"] as const).map((side) => {
    const x = pair[side];
    return together([
      place(form, `type ${side} id place`, [x, rows[0]], width, shown * (1 - stack)),
      ...OTHERS.map((name, i): Parts => {
        const type = typeOf(EXACT)[name];
        const at: Place = [x, rows[i + 1] ?? rows[3]];
        return type === null
          ? place(form, `type ${side} ${name} place`, at, width, exact)
          : tile(form, `type ${side} ${name}`, at, width, "kept", known(type), {
              light,
              strength: exact,
            });
      }),
      said(`type ${side} unknown`, [x, rows[2]], NOT_KNOWN, size.small, "text", afterOther(loose)),
      tile(
        form,
        `type ${side} rest`,
        [x, others.y],
        width,
        "kept",
        [
          ["R", size.letter, afterOther(rest * (1 - stack))],
          ["S", size.letter, afterOther(stack)],
        ],
        { light, strength: rest, height: others.height },
      ),
    ]);
  });
  const parts = together([
    ...both,
    said(
      "type in id says",
      [pair.in, rows[0]],
      ["any type,", "or absent"],
      0.9 * size.small,
      { from: "muted", to: "text", k: shot.input },
      afterOther(unit(loose + rest) * (1 - shot.reads) * (1 - stack)),
    ),
    tile(
      form,
      "type in id",
      [pair.in, rows[0]],
      width,
      "set",
      [
        ["text", size.type, afterOther(reads)],
        ["int", size.type, afterOther(stack)],
      ],
      { light, strength: Math.max(shot.reads, stack) },
    ),
    tile(form, "type in second", [pair.in, secondOf(pair)], width, "set", known("int"), {
      light,
      strength: later(stack),
    }),
    tile(
      form,
      "type out id",
      [pair.out, mix(rows[0], secondOf(pair), stack)],
      width,
      "set",
      [
        ["int", size.type, afterOther(1 - reads)],
        ["text", size.type, afterOther(reads)],
      ],
      { light, strength: shown },
    ),
  ]);
  const names = afterOther(1 - stack);
  return {
    ...parts,
    lines: [same(form, "type rest line", pair, others.y, rest)],
    labels: [
      ...parts.labels,
      ...sides(form, "type", pair, shown),
      ...nameOf(form, "type", pair, rows[0], "id", shown * names),
      ...nameOf(form, "type", pair, rows[1], "city", afterOther(exact)),
      ...nameOf(form, "type", pair, rows[2], "size", afterOther(exact)),
      ...nameOf(form, "type", pair, rows[3], ROW_NAMES.others, afterOther(exact)),
      ...nameOf(form, "type", pair, rows[2], "others", afterOther(unit(loose + rest)) * names),
      ...nameOf(form, "type", pair, rows[0], "top", afterOther(stack)),
      ...HEADS.map((head) =>
        typeset<Tone>(`type of ${head}`, form.title, TITLES[head], "text", "value", {
          anchor: "start",
          size: size.say,
          strength: shown * afterOther(shot.head[head]),
        }),
      ),
    ],
  };
}

/** How much of a call is below its closed tile. The others come after this tile is open. */
const coveredIn = ({ closed, open }: Shot, call: 0 | 1): number => closed * (1 - open[call]);

/** How much a call has a tile or a place in the row of a name. */
function thereIn({ shot, calls }: Moment, call: 0 | 1, name: Name): number {
  if (name === "id") {
    return calls[call].id ? 1 : shot.places;
  }
  const isGiven = typeOf(calls[call])[name] !== null;
  const there = name === "others" ? shot.others : isGiven ? 1 : shot.places;
  return afterOther(1 - coveredIn(shot, call)) * there;
}

/** The name of a row is there if something is in this row. The output has an `id`, also if the input has none. */
const namedIn = (moment: Moment, call: 0 | 1, name: Name): number =>
  moment.shot.calls[call] *
  Math.max(thereIn(moment, call, name), name === "id" ? later(moment.shot.done[call]) : 0);

/** One call: the record that goes in, and the record that comes out. */
function drawCall(form: Form, moment: Moment, call: 0 | 1): Parts {
  const { shot, rule, calls } = moment;
  const { size, pad } = form;
  const pair = form.calls[call];
  const { rows, width } = pair;
  const has = calls[call];
  const given = typeOf(has);
  const { clashes } = judge(rule, has, shot.reads > 0);
  const { stack, types, lost } = shot;
  const [strength, done] = [shot.calls[call], shot.done[call]];
  const reads = shot.reads * (1 - stack);
  const result = strength * (1 - shot.refused[call]);
  const covered = coveredIn(shot, call);
  const light = call === 0 ? shot.bright.first : shot.bright.second;
  const others = restOf(form, pair, stack);
  const kept = mix(pair.in, pair.out, done);
  // The output comes out from below the input. So its word shows when it is beside the input.
  const beside = smooth(within((kept - pair.in) / width, 0.88, 1.05));
  const key = `call ${call + 1}`;

  const fields = NAMES.map((name): Parts => {
    const y =
      name === "city" ? mix(rows[1], rows[2], stack) : (rows[NAMES.indexOf(name)] ?? rows[3]);
    const type = given[name];
    const there = thereIn(moment, call, name);
    const inside = strength * there;
    const outside = name === "id" ? 0 : result * there * comes(done) * (1 - lost);
    const clash = clashes.includes(name) ? shot.clash[call] : 0;
    if (type === null) {
      const absent = (side: "in" | "out", x: number, how: number) =>
        together([
          place(form, `${key} ${side} ${name} place`, [x, y], width, how * (1 - stack)),
          said(
            `${key} ${side} ${name}`,
            [x, y],
            ["absent"],
            size.small,
            "text",
            how * afterOther(shot.absent),
          ),
        ]);
      return together([
        absent("in", pair.in, inside),
        absent("out", kept, outside),
        tile(
          form,
          `${key} missing ${name}`,
          [pair.in, y],
          width,
          "clash",
          [["absent", size.small, afterOther(clash)]],
          { strength: inside * clash },
        ),
      ]);
    }
    const value = VALUES[name as Field];
    const words = (shows: number): Words => [
      [value, size.value, afterOther(1 - types) * shows],
      [type, size.type, afterOther(types * (name === "id" ? 1 - stack : 1)) * shows],
      ...(name === "id" ? ([["int", size.type, afterOther(stack)]] as const) : []),
    ];
    const tone: Tone = name === "id" ? "set" : "kept";
    const input = tile(form, `${key} in ${name}`, [pair.in, y], width, tone, words(1), {
      light: name === "id" ? light * Math.max(shot.reads, stack) : light,
      strength: inside,
      clash,
    });
    if (name === "id") {
      return input;
    }
    return together([
      tile(
        form,
        `${key} out ${name}`,
        [kept, y],
        width,
        tone,
        words(beside * afterOther(1 - lost)),
        { light, strength: outside },
      ),
      input,
      { ...NOTHING, lines: [same(form, `${key} ${name} line`, pair, y, outside * shot.keep)] },
    ]);
  });

  /** The closed tile. When it is open, it is a quiet frame around its places. */
  const frames = (["in", "out"] as const).map((side) => {
    const free = 1 - covered;
    return tile(
      form,
      `${key} ${side} rest`,
      [pair[side], others.y],
      width + 2 * pad * free,
      "kept",
      [["R", size.letter, afterOther(covered)]],
      {
        light: light * covered,
        strength: shot.closed * (side === "in" ? strength : result) * mix(1, FRAME, free),
        height: others.height + 2 * pad * free,
      },
    );
  });
  const added = later(stack);
  const isNumber = (name: string, y: number) =>
    tile(form, `${key} in ${name}`, [pair.in, y], width, "set", [["int", size.type, 1]], {
      light,
      strength: added,
    });
  const stacked = [
    ...(has.id ? [] : [isNumber("first", rows[0])]),
    isNumber("second", secondOf(pair)),
    ...(["in", "out"] as const).map((side) =>
      tile(
        form,
        `${key} ${side} last`,
        [pair[side], rows[3]],
        width,
        "kept",
        [[STACKS[call].last, size.type, 1]],
        { light, strength: added },
      ),
    ),
  ];
  const isPlace = ({ tone }: Surface<Tone>) => tone === "empty";
  const all = together(fields);
  const drawn = together([
    ...frames,
    // A tile that moves goes over the empty places.
    {
      ...all,
      surfaces: [...all.surfaces.filter(isPlace), ...all.surfaces.filter((one) => !isPlace(one))],
    },
    ...stacked,
    tile(
      form,
      `${key} out id`,
      [pair.out, mix(rows[0], secondOf(pair), stack)],
      width,
      "set",
      [
        [NEW_ID, size.value, afterOther(1 - types)],
        ["int", size.type, afterOther(types * (1 - reads))],
        ["text", size.type, afterOther(reads)],
      ],
      { light, strength: result * later(done) },
    ),
    said(
      `${key} out unknown`,
      [pair.out, rows[2]],
      NOT_KNOWN,
      size.small,
      "text",
      result * afterOther(lost),
    ),
  ]);
  const names = strength * afterOther(1 - stack);
  // On a phone, the names at the first call are for the two calls.
  const nameThere = (name: Name): number =>
    Math.max(
      namedIn(moment, call, name),
      form.calls[1].names === null ? namedIn(moment, 1, name) : 0,
    );
  return {
    ...drawn,
    lines: [
      ...drawn.lines,
      same(form, `${key} rest line`, pair, others.y, covered * result * shot.keep),
      same(form, `${key} last line`, pair, rows[3], added),
    ],
    labels: [
      ...drawn.labels,
      ...sides(form, key, pair, strength),
      ...NAMES.flatMap((name, i) =>
        nameOf(
          form,
          key,
          pair,
          rows[i] ?? 0,
          ROW_NAMES[name],
          afterOther(1 - stack) * nameThere(name),
        ),
      ),
      ...nameOf(form, key, pair, rows[0], "top", afterOther(stack)),
      typeset<Tone>(`${key} record`, pair.record, codeOf(has), "text", "note", {
        anchor: "end",
        size: size.record,
        strength: names,
      }),
      typeset<Tone>(
        `${key} stack`,
        pair.record,
        `stack: ${STACKS[call].values.join(", ")}`,
        "text",
        "note",
        { anchor: "end", size: size.record, strength: afterOther(stack) },
      ),
      ...SAY_IDS.map((id) =>
        typeset<Tone>(
          `${key} says ${id}`,
          [pair.in - width / 2, pair.says],
          SAYS[id],
          "text",
          "value",
          { anchor: "start", size: size.say, strength: afterOther(shot.says[call][id]) },
        ),
      ),
    ],
  };
}

const plain = (text: string): Part<Tone> => ({ text, tone: "text" });
const set = (text: string): Part<Tone> => ({ text, tone: "set" });
const kept = (text: string): Part<Tone> => ({ text, tone: "kept" });
const CODE: Readonly<Record<Head, readonly Part<Tone>[]>> = {
  set: [plain("setId = (x) => ({ "), kept("...x"), plain(", "), set("id: 1"), plain(" })")],
  read: [
    plain("trimId = (x) => ({ "),
    kept("...x"),
    plain(", "),
    set("id: x.id.trim()"),
    plain(" })"),
  ],
  add: [plain("add = () => "), set("push(pop() + pop())")],
};

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, rule, calls } = moment;
  const { code, half, size } = form;
  const parts = together([
    drawType(form, shot),
    drawCall(form, moment, 0),
    drawCall(form, moment, 1),
  ]);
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
  const pills = [...answers, ...rules];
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
    lines: visible(parts.lines),
    dots: [],
    labels: visible([
      ...HEADS.map((head) =>
        typeset<Tone>(`code ${head}`, [-half, code], CODE[head], "text", "note", {
          anchor: "start",
          size: size.code,
          strength: afterOther(shot.head[head]),
        }),
      ),
      ...parts.labels,
      ...pills.map(({ text }) => text),
      ...answerLines(form, shot),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: [
      ...(shot.ask === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(shot.free === 1
        ? [
            ...fieldAreas(form, calls, 0),
            // A click on the type of the steps does nothing while it is there.
            ...rules
              .filter(({ i, on }) => !(on && RULES[i] === FIRST_RULE))
              .map((pill) => areaOf(pill, { rule: pill.i }, pill.on)),
            ...fieldAreas(form, calls, 1),
          ]
        : []),
    ],
  };
}

/** The names of the parameters for the fields of the two records. */
export const FIELD_PARAMS = [
  { id: "firstId", city: "firstCity", size: "firstSize" },
  { id: "secondId", city: "secondCity", size: "secondSize" },
] as const satisfies readonly Readonly<Record<Field, string>>[];

/** A click on a place of an input puts a field there, or takes it away. */
function fieldAreas(form: Form, calls: Moment["calls"], call: 0 | 1): readonly Area[] {
  const pair = form.calls[call];
  const has = calls[call];
  return FIELDS.map((field, i): Area => {
    const words = `${call === 0 ? "First" : "Second"} record, field ${field}`;
    return {
      key: `field ${call + 1} ${field}`,
      corners: cornersOf(
        [pair.in - pair.width / 2, (pair.rows[i] ?? 0) - form.height / 2],
        [pair.width, form.height],
      ),
      label: has[field] ? `${words}: take it away` : `${words}: put it in`,
      pressed: has[field] !== FIRST_CALLS[call][field],
      tabStop: true,
      set: { [FIELD_PARAMS[call][field]]: has[field] ? 0 : 1 },
    };
  });
}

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
