/** The picture of a moment, in one of the two forms. */
import { AWAY, boxAt, cornersOf, type Reach, reachBetween, THERE, wire } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Line,
  type Place,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer } from "../../../math/layers";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import { roundedBox, startOfWay } from "../../../math/outline";
import { areaOf, choiceLayer, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { HALVES, type Half, type Moment, NOTES, type Shot, type Thing } from "./film";
import type { Form, Span } from "./form";
import { FUNCTIONS, type Known, MODULES, needsType, PIVOT, resultOf, TABLE } from "./modules";
import type { Tone } from "./tones";

type Parts = Partial<Layer<Tone>>;

const ROUND = 2.4;
/** The space between the two halves of the function before the cut. */
const SEAM = 0.7;
/**
 * On the way to a shot in which the function works: first the word that goes in changes, then a tile goes through.
 * It comes softly on its start, and goes softly when its place has the same words.
 */
const RUN = { word: 0.2, from: 0.2, on: 0.24, to: 0.92, same: 0.96 } as const;
const showsIn = (k: number): number =>
  smooth(within(k, RUN.from, RUN.on)) * (1 - smooth(within(k, RUN.same, 1)));

/** What a tile shows. `null`: nobody knows it, so it has a question mark. "": it is an empty place. */
type Word = Known;
interface Cell {
  readonly half: Half;
  readonly word: Word;
  readonly there: boolean;
  readonly bright: boolean;
  readonly answer: boolean;
}
type CellId = Extract<Thing, `${"own" | "other" | "new"} ${Half}`>;
const CELLS = [
  "own type",
  "own value",
  "other type",
  "other value",
  "new type",
  "new value",
] as const satisfies readonly CellId[];

const otherOf = ({ own }: Shot) => (own === 0 ? 1 : 0);

/** The words of the tiles at a moment of rest. */
function cellsOf(shot: Shot): Readonly<Record<CellId, Cell>> {
  const { module, values, known, own, both, box } = shot;
  const [first, second] = [MODULES[own], MODULES[otherOf(shot)]];
  const input = module === null ? null : MODULES[module];
  const result = resultOf(shot.fn, {
    type: input?.type ?? null,
    value: known && module !== null ? MODULES[module].values[values[module]] : null,
  });
  const done = shot.asks ? [] : shot.done;
  const cell = (id: CellId, half: Half, word: Word, there: boolean): Cell => ({
    half,
    word,
    there,
    bright: shot.bright.includes(id),
    answer: id === "new type" && shot.answer,
  });
  return {
    "own type": cell("own type", "type", first.type, true),
    // If both modules are there, everybody can see them. Only the choice is open.
    "own value": cell("own value", "value", both || known ? first.values[values[own]] : null, true),
    "other type": cell("other type", "type", second.type, both),
    "other value": cell("other value", "value", second.values[values[otherOf(shot)]], both),
    "new type": cell("new type", "type", done.includes("type") ? result.type : "", box),
    "new value": cell("new value", "value", done.includes("value") ? result.value : "", box),
  };
}

/** A number of both shots on its way: 1 is yes, 0 is no. */
const share = ({ before, after, k }: Moment, is: (shot: Shot) => boolean): number =>
  mix(is(before) ? 1 : 0, is(after) ? 1 : 0, smoother(k));

/** How well the modules and the table show. One of them goes before the other one comes. */
function sidesOf({ before, after, k }: Moment): {
  readonly modules: number;
  readonly table: number;
} {
  const table = mix(before.table === "no" ? 0 : 1, after.table === "no" ? 0 : 1, k);
  return { modules: afterOther(1 - table), table: afterOther(table) };
}

const brightIn = (moment: Moment, thing: Thing): number =>
  share(moment, ({ bright }) => bright.includes(thing));

/** How far a half is away from the line of the cut. Up is negative. */
const shiftOf = (form: Form, moment: Moment, half: Half): number =>
  form.cut * share(moment, ({ cut }) => cut) * (half === "type" ? -1 : 1);
const topOf = (form: Form, moment: Moment, half: Half): number =>
  form.rows[half].top + shiftOf(form, moment, half);
/** The height of the middle of a row. */
const middleOf = (form: Form, moment: Moment, half: Half): number =>
  topOf(form, moment, half) + form.rows[half].height / 2;

const centerOf = ({ left, width }: Span): number => left + width / 2;
const endOf = ({ left, width }: Span): number => left + width;

/** The left or the right half of a place for one module. */
function halfOf({ left, width }: Span, between: number, side: 0 | 1): Span {
  const half = (width - between) / 2;
  return { left: left + side * (half + between), width: half };
}

/** How much room there is for the second module. The first one makes room before the second one comes. */
const bothIn = ({ before, after, k }: Moment): number =>
  mix(before.both ? 1 : 0, after.both ? 1 : 0, smoother(within(k, 0, 0.6)));

/** One place around both modules: one of them goes in, and the lines start at this place. */
function drawShared(form: Form, moment: Moment): Parts {
  const { input, share: room, rows } = form;
  return {
    surfaces: HALVES.map((half) =>
      boxAt<Tone>(
        `both ${half}`,
        [input.left - room, topOf(form, moment, half) - room],
        [input.width + 2 * room, rows[half].height + 2 * room],
        ROUND + room,
        "place",
        { strength: bothIn(moment) * sidesOf(moment).modules },
      ),
    ),
  };
}

/** The place of a tile, and the size of its word. */
function placeOf(form: Form, moment: Moment, id: CellId): Span & { readonly word: number } {
  const { one, two } = form.word;
  if (id.startsWith("new")) {
    return { ...form.result, word: one };
  }
  const { input, between } = form;
  const both = bothIn(moment);
  return id.startsWith("own")
    ? mixAll({ ...input, word: one }, { ...halfOf(input, between, 1), word: two }, both)
    : { ...halfOf(input, between, 0), word: two };
}

interface Look {
  readonly tone: Half;
  readonly light: number;
  readonly answer: number;
  /** 0: an empty place. */
  readonly filled: number;
  readonly there: number;
}
/** A tile, or an empty place, with its words. Each word has its strength. */
function drawTile(
  key: string,
  { left, width, word }: Span & { readonly word: number },
  top: number,
  height: number,
  { tone, light, answer, filled, there }: Look,
  words: readonly { readonly text: Word; readonly strength: number }[],
): Parts {
  const box = (name: string, paint: Tone, strength: number, bright = 1) =>
    boxAt<Tone>(name, [left, top], [width, height], ROUND, paint, { light: bright, strength });
  return {
    surfaces: [
      box(`${key} place`, "place", there),
      box(key, tone, there * filled, light),
      box(`${key} answer`, "answer", there * filled * answer),
    ],
    labels: words
      .filter(({ text }) => text !== "")
      .map(({ text, strength }) =>
        inMiddle<Tone>(
          `${key} ${text ?? "?"}`,
          [left + width / 2, top + height / 2],
          text ?? "?",
          text === null ? "muted" : inkOn(Math.max(light, answer)),
          word,
          { strength: strength * there },
        ),
      ),
  };
}

const isWord = (word: Word): boolean => word !== null && word !== "";

/** Which halves of the function work now. */
const runsOf = ({ after, k }: Moment): readonly Half[] => (k > 0 && k < 1 ? after.runs : []);

function drawCell(form: Form, moment: Moment, id: CellId): Parts {
  const { before, after, k } = moment;
  const [a, b] = [cellsOf(before)[id], cellsOf(after)[id]];
  const isNew = id.startsWith("new");
  const arrives = isNew && runsOf(moment).includes(a.half);
  // A result goes when the next tile starts, and comes when this tile is there.
  const [goes, comes] = arrives
    ? [within(k, RUN.from, 0.45), within(k, RUN.to, RUN.same)]
    : runsOf(moment).length > 0
      ? [within(k, 0, RUN.word / 2), within(k, RUN.word / 2, RUN.word)]
      : [within(k, 0, 0.45), within(k, 0.55, 1)];
  const same = a.word === b.word && !arrives;
  const stays = same || (isWord(a.word) && isWord(b.word) && !arrives);
  const soft = smoother(arrives ? within(k, RUN.to, RUN.same) : k);
  const there = (cell: Cell): number => (cell.there ? 1 : 0);
  const row = form.rows[a.half];
  // The second module comes when the first one has made room.
  const come = id.startsWith("other") && !before.both ? within(k, 0.6, 1) : k;
  return drawTile(
    id,
    placeOf(form, moment, id),
    topOf(form, moment, a.half),
    row.height,
    {
      tone: a.half,
      light: mix(a.bright ? 1 : 0, b.bright ? 1 : 0, soft),
      answer: mix(a.answer ? 1 : 0, b.answer ? 1 : 0, soft),
      filled: stays
        ? isWord(b.word)
          ? 1
          : 0
        : (isWord(a.word) ? 1 - smooth(goes) : 0) + (isWord(b.word) ? smooth(comes) : 0),
      there: sidesOf(moment).modules * mix(there(a), there(b), smoother(come)),
    },
    same
      ? [{ text: b.word, strength: 1 }]
      : [
          { text: a.word, strength: 1 - smooth(goes) },
          { text: b.word, strength: smooth(comes) },
        ],
  );
}

/** How well a half of the function shows while only the other half works. */
const QUIET = 0.55;
/** The two halves of the function: they are one box until the cut. */
function drawBox(form: Form, moment: Moment): Parts {
  const { box, line } = form;
  const there = share(moment, (shot) => shot.box);
  const cut = share(moment, (shot) => shot.cut);
  const late = share(moment, (shot) => shot.late);
  const inner = mix(0, ROUND, cut);
  const parts = HALVES.map((half): Parts => {
    const shift = shiftOf(form, moment, half);
    const row = form.rows[half];
    const [top, bottom] =
      half === "type"
        ? [row.top - box.edge, line - SEAM / 2]
        : [line + SEAM / 2, row.top + row.height + box.edge];
    const [upper, lower] = half === "type" ? [ROUND, inner] : [inner, ROUND];
    const quiet = share(moment, ({ works }) => works !== null && works !== half);
    const times =
      half === "type"
        ? ([
            ["before the run", afterOther(1 - late)],
            ["in the run", afterOther(late)],
          ] as const)
        : ([["in the run", 1]] as const);
    return {
      surfaces: [
        {
          key: `function ${half}`,
          outline: roundedBox(
            [centerOf(box), (top + bottom) / 2 + shift],
            [box.width, bottom - top],
            [upper, upper, lower, lower],
          ),
          tone: "function",
          light: 1 - quiet,
          strength: there * mix(1, QUIET, quiet),
        },
      ],
      labels: times.map(([time, strength]) =>
        typeset<Tone>(
          `time ${half} ${time}`,
          [box.left + box.time.at[0], top + shift + box.time.at[1]],
          time,
          "text",
          "note",
          { anchor: "start", size: box.time.size, strength: there * afterOther(cut) * strength },
        ),
      ),
    };
  });
  return joined<Tone>(parts);
}

/** The words of the function in a half of the box. */
const nameIn = ({ table, fn }: Shot, half: Half): string =>
  table === "no"
    ? FUNCTIONS[fn].name
    : half === "value"
      ? "count"
      : table === "names"
        ? PIVOT.map(({ head }) => head).join(" and ")
        : "pivot";

const nameAt = (form: Form, moment: Moment, half: Half, words: string, strength: number) =>
  inMiddle<Tone>(
    `name ${half} ${words}`,
    [centerOf(form.box), middleOf(form, moment, half)],
    words,
    "text",
    form.box.word,
    { strength },
  );

function drawNames(form: Form, moment: Moment): Parts {
  const { before, after, k } = moment;
  const there = share(moment, ({ box }) => box);
  return {
    labels: HALVES.flatMap((half) => {
      const [a, b] = [nameIn(before, half), nameIn(after, half)];
      return a === b
        ? [nameAt(form, moment, half, a, there)]
        : [
            nameAt(form, moment, half, a, there * afterOther(1 - k)),
            nameAt(form, moment, half, b, there * afterOther(k)),
          ];
    }),
  };
}

/** The lines in a half of the function: from the left to its name, and from its name to the right. */
interface Lanes {
  readonly in: boolean;
  readonly out: boolean;
}
function lanesOf({ table, done, fn }: Shot, half: Half): Lanes {
  switch (table) {
    case "no": {
      const works = done.includes(half);
      return { in: works && (half === "value" || needsType(fn)), out: works };
    }
    case "rows":
      return { in: false, out: false };
    case "pivot":
      return { in: half === "value", out: half === "value" };
    case "names":
      return { in: half === "value", out: true };
  }
}

/** A line that comes grows from its start. A line that goes becomes weak. */
const reachOf = (a: boolean, b: boolean, k: number, from: number, to: number): Reach =>
  reachBetween(
    a ? THERE : AWAY,
    b ? THERE : AWAY,
    smooth(b ? within(k, from, to) : within(k, 0, 0.4)),
  );

function drawLanes(form: Form, moment: Moment): Parts {
  const { before, after, k } = moment;
  const { modules, table } = sidesOf(moment);
  const { gap, width: thin, bright } = form.wire;
  const width = mix(thin, bright, brightIn(moment, "lanes"));
  // The line that goes up is alone while the scene talks about it.
  const talks = brightIn(moment, "way") + share(moment, ({ refuses }) => refuses);
  const alone = mix(1, WEAK, talks);
  // The two modules share one place, and the lines start there.
  const shared = bothIn(moment) * share(moment, (shot) => shot.table === "no");
  const start = endOf(form.input) + form.share * shared;
  return {
    lines: HALVES.flatMap((half) => {
      const y = middleOf(form, moment, half);
      const [a, b] = [lanesOf(before, half), lanesOf(after, half)];
      // The space for the name changes with the name.
      const [[left0, right0], [left1, right1]] = [before, after].map((shot) =>
        edgesOf(nameAt(form, moment, half, nameIn(shot, half), 1)),
      ) as [Place, Place];
      const [left, right] = [mix(left0, left1, smoother(k)), mix(right0, right1, smoother(k))];
      const line = (key: string, from: number, to: number, is: "in" | "out", when: Place) => {
        const { part, strength } = reachOf(a[is], b[is], k, ...when);
        const points: readonly Place[] = [
          [from, y],
          [mix(from, to, part), y],
        ];
        const there = Math.max(modules, table);
        return { key, points, width, tone: half, strength: strength * there * alone };
      };
      return [
        line(`in ${half}`, start, left - gap, "in", [RUN.from, 0.5]),
        line(`out ${half}`, right + gap, form.result.left, "out", [0.55, RUN.to]),
      ];
    }),
  };
}

/** The tile that goes through a half of the function. Its word changes in the middle. */
function drawRun(form: Form, moment: Moment, half: Half): Parts {
  const { after, k } = moment;
  const cells = cellsOf(after);
  const from = `${after.module === after.own ? "own" : "other"} ${half}` as CellId;
  const to = `new ${half}` as CellId;
  const way = within(k, RUN.from, RUN.to);
  const [start, end] = [placeOf(form, moment, from), placeOf(form, moment, to)];
  const x = mix(centerOf(start), centerOf(end), smooth(way));
  const { size, word } = form.moving;
  const middle = centerOf(form.box);
  const edge = x < middle ? start : end;
  // The tile is small in the function, and has the size of its place at both ends.
  const inside =
    1 - smooth(within(Math.abs(x - middle), form.box.width / 2, Math.abs(centerOf(edge) - middle)));
  const [width, height] = [
    mix(edge.width, size[0], inside),
    mix(form.rows[half].height, size[1], inside),
  ];
  const turn = within(x - middle, -size[0] / 3, size[0] / 3);
  return drawTile(
    `run ${half}`,
    { left: x - width / 2, width, word: mix(edge.word, word, inside) },
    middleOf(form, moment, half) - height / 2,
    height,
    { tone: half, light: 1, answer: 0, filled: 1, there: showsIn(k) },
    [
      { text: cells[from].word, strength: afterOther(1 - turn) },
      { text: cells[to].word, strength: afterOther(turn) },
    ],
  );
}

/** From a side of a part to the line `x` beside it, then up, and back to the same side of a higher part. */
function wayUp(side: number, x: number, turn: number, from: number, to: number): readonly Place[] {
  const out = side < x ? -turn : turn;
  const parts = 8;
  const corner = (y: number, start: boolean): readonly Place[] =>
    Array.from({ length: parts + 1 }, (_, i): Place => {
      const angle = (Math.PI / 2) * (i / parts);
      return start
        ? [x + out * (1 - Math.sin(angle)), y - turn * (1 - Math.cos(angle))]
        : [x + out * (1 - Math.cos(angle)), y + turn * (1 - Math.sin(angle))];
    });
  return [[side, from], ...corner(from, true), ...corner(to, false), [side, to]];
}

/** The strength of a line that waits, or that a language refuses. */
const WEAK = 0.35;

/** The file, and the lines from it: to the values, and up to the types. */
function drawFile(form: Form, moment: Moment): Parts {
  const { before, after, k } = moment;
  const { file, input, way, wire: thick } = form;
  const there = sidesOf(moment).modules * share(moment, (shot) => shot.file !== "no");
  const light = brightIn(moment, "file");
  const up = mix(thick.width, thick.bright, brightIn(moment, "way"));
  const top = file.top + shiftOf(form, moment, "value");
  const reads = (shot: Shot): boolean => shot.file === "value" || shot.file === "module";
  const line = (key: string, half: Half, is: (shot: Shot) => boolean, wide: number): Line<Tone> => {
    const { part, strength } = reachOf(is(before), is(after), k, 0.4, 1);
    return {
      key,
      points: startOfWay(
        wayUp(input.left, way.x, way.turn, top + file.height / 2, middleOf(form, moment, half)),
        part,
      ),
      width: wide,
      tone: "value",
      strength: strength * there,
    };
  };
  const toType = line("file to type", "type", (shot) => shot.file === "module", up);
  return {
    surfaces: [
      boxAt<Tone>("file", [input.left, top], [input.width, file.height], ROUND, "value", {
        light,
        strength: there,
      }),
    ],
    lines: [
      line("file to value", "value", reads, thick.width),
      {
        ...toType,
        strength:
          toType.strength *
          mix(
            1,
            WEAK,
            share(moment, (shot) => shot.refuses),
          ),
      },
    ],
    labels: [
      inMiddle<Tone>(
        "file",
        [centerOf(input), top + file.height / 2],
        "file",
        inkOn(light),
        file.word,
        { strength: there },
      ),
    ],
  };
}

/** The small table, and its pivot: the words of its rows become columns. */
function drawTable(form: Form, moment: Moment): Parts {
  const { before, after, k } = moment;
  const there = sidesOf(moment).table;
  if (there === 0) {
    return {};
  }
  const { input, result, between, table, rows, word, wire: wires } = form;
  const has = (stages: readonly Shot["table"][]) =>
    share(moment, (shot) => stages.includes(shot.table));
  const [turned, named] = [has(["pivot", "names"]), has(["names"])];
  // When the table goes, its columns go with it.
  const comes = before.table === "rows" ? k : before.table === "no" ? 0 : 1;
  const look = { answer: 0, filled: 1, there } as const;
  const light = (thing: Thing) => ({ light: brightIn(moment, thing) });
  const line = (i: number) => rows.value.top + i * table.step;
  const typeTop = rows.type.top;
  const heads = PIVOT.map((_, i) => halfOf(result, between, i === 0 ? 0 : 1));
  const [side, middle] = [endOf(input), middleOf(form, moment, "value")];
  const join = side + table.join;
  const up = reachOf(before.table === "pivot", after.table === "pivot", k, 0.05, 0.5);
  const upLine = wire<Tone>(
    "row to column",
    [join, middle],
    [result.left, typeTop + rows.type.height / 2],
    { part: up.part, strength: up.strength * there },
    "value",
    { leaves: "sideways" },
  );
  return joined<Tone>([
    drawTile(
      "size",
      { ...input, word: word.one * 0.9 },
      typeTop,
      rows.type.height,
      { ...look, ...light("size"), tone: "type" },
      [{ text: TABLE.head, strength: 1 }],
    ),
    ...TABLE.rows.map((text, i) =>
      drawTile(
        `row ${i}`,
        { ...input, word: table.word },
        line(i),
        table.height,
        { ...look, ...light("rows"), tone: "value" },
        [{ text, strength: 1 }],
      ),
    ),
    ...PIVOT.flatMap(({ head, count }, i) => {
      const place = { ...(heads[i] ?? result), word: word.two };
      const filled = smooth(within(comes, RUN.to, RUN.same));
      return [
        drawTile(
          `column ${head}`,
          place,
          typeTop,
          rows.type.height,
          { ...look, ...light("heads"), tone: "type", filled },
          [{ text: head, strength: filled }],
        ),
        drawTile(
          `count ${head}`,
          place,
          rows.value.top,
          rows.value.height,
          { ...look, tone: "value", light: 0, filled },
          [{ text: `${count}`, strength: filled }],
        ),
      ];
    }),
    {
      lines: [
        { ...upLine.line, width: mix(wires.width, wires.bright, turned - named) },
        {
          key: "all rows",
          points: wayUp(
            side,
            join,
            Math.min(form.way.turn, table.join),
            line(TABLE.rows.length - 1) + table.height / 2,
            line(0) + table.height / 2,
          ),
          width: wires.width,
          tone: "value",
          strength: there * turned,
        },
      ],
    },
  ]);
}

/** The words of the first rows on their way up to the columns. They change from a value to a type. */
function drawLift(form: Form, { before, after, k }: Moment): Parts {
  if (!(before.table === "rows" && after.table === "pivot") || k === 0) {
    return {};
  }
  const { input, result, between, table, rows, word } = form;
  return joined<Tone>(
    PIVOT.map(({ head }, i): Parts => {
      const way = smooth(within(k, RUN.on, RUN.to));
      const row = (TABLE.rows as readonly string[]).indexOf(head);
      const to = halfOf(result, between, i === 0 ? 0 : 1);
      const from = { left: centerOf(input) - to.width / 2, width: to.width };
      const place = {
        left: mix(from.left, to.left, way),
        width: to.width,
        word: mix(table.word, word.two, way),
      };
      const top = mix(rows.value.top + row * table.step, rows.type.top, smooth(way));
      const height = mix(table.height, rows.type.height, way);
      const there = showsIn(k);
      const look = { light: 1, answer: 0, filled: 1 } as const;
      const turn = smooth(within(way, 0.4, 0.6));
      return joined<Tone>([
        drawTile(`lift ${head}`, place, top, height, { ...look, tone: "value", there }, [
          { text: head, strength: 1 },
        ]),
        drawTile(
          `lift ${head} type`,
          place,
          top,
          height,
          { ...look, tone: "type", there: there * turn },
          [],
        ),
      ]);
    }),
  );
}

/** The functions that a person can choose. */
const pills = (form: Form, moment: Moment) =>
  pillsOf<Tone>(
    form.pills,
    "function",
    FUNCTIONS.map(({ name }) => name),
    share(moment, ({ free }) => free),
    { on: "text", off: "text" },
    (i) => i === moment.after.fn,
  );

function drawNotes(form: Form, { before, after, k }: Moment): Parts {
  const note = (id: Shot["note"], strength: number) =>
    id === null ? [] : noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", strength);
  return {
    labels:
      before.note === after.note
        ? note(after.note, 1)
        : [...note(before.note, afterOther(1 - k)), ...note(after.note, afterOther(k))],
  };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const still = joined<Tone>([
    drawBox(form, moment),
    drawLanes(form, moment),
    drawNames(form, moment),
    drawShared(form, moment),
    ...CELLS.map((id) => drawCell(form, moment, id)),
    drawFile(form, moment),
    drawTable(form, moment),
    choiceLayer<Tone>(pills(form, moment), { filled: "function", edge: "muted" }),
    drawNotes(form, moment),
  ]);
  const moving = joined<Tone>([
    ...runsOf(moment).map((half) => drawRun(form, moment, half)),
    drawLift(form, moment),
  ]);
  return {
    boxes: [],
    surfaces: visible(still.surfaces),
    lines: visible(still.lines),
    dots: [],
    labels: visible(still.labels),
    areas: moment.after.free && moment.k === 0 ? areasOf(form, moment) : [],
    moving: {
      plates: [],
      surfaces: visible(moving.surfaces),
      lines: [],
      labels: visible(moving.labels),
    },
  };
}

/** The number of the choice "the file picks the module". */
export const FILE = 2;

/** A click on a module takes it. The next click gives it its other value. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  const shot = moment.after;
  const [top, bottom] = [
    topOf(form, moment, "type"),
    topOf(form, moment, "value") + form.rows.value.height,
  ];
  const fileTop = form.file.top + shiftOf(form, moment, "value");
  return [
    ...MODULES.map(({ type, values }, i): Area => {
      const { left, width } = placeOf(form, moment, i === shot.own ? "own type" : "other type");
      const isIn = shot.module === i;
      const now = shot.values[i === 0 ? 0 : 1];
      const param = i === 0 ? "int" : "text";
      return {
        key: `module ${type}`,
        corners: cornersOf([left, top], [width, bottom - top]),
        label: isIn
          ? `The module with the type ${type} goes in. Change its value to ${values[now === 0 ? 1 : 0]}`
          : `Take the module with the type ${type} and the value ${values[now]}`,
        tabStop: true,
        set: isIn ? { [param]: now === 0 ? 1 : 0 } : { module: i },
      };
    }),
    {
      key: "take the file",
      corners: cornersOf([form.input.left, fileTop], [form.input.width, form.file.height]),
      label: "The file picks the module",
      tabStop: true,
      set: { module: FILE },
    },
    // The first function is the choice of the scene, so it is not a switch.
    ...pills(form, moment).map((pill) => areaOf(pill, { fn: pill.i }, pill.on && pill.i > 0)),
  ];
}
