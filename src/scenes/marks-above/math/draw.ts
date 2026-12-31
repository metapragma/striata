/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  type Label,
  type Line,
  lineBelow,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { joined, type Layer, lineAround } from "../../../math/layers";
import { mixAll, smooth, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, type Pill, pillsOf } from "../../../math/parts";
import { allTheWay, NOTE_IDS, NOTES, type Shot, type Walk } from "./film";
import {
  coverOf,
  type Form,
  middleOf,
  PEOPLE,
  type Person,
  placeOf,
  type Sides,
  sidesOf,
  stripOf,
  tableOf,
} from "./form";
import {
  BOXES,
  type Box,
  HAT,
  isRow,
  isTable,
  ROWS,
  rowsOf,
  SUM,
  TABLES,
  type Work,
  wayTo,
} from "./locks";
import type { Tone } from "./tones";

export const ANSWERS = ["Yes", "No"] as const;
export const WORKS: readonly Work[] = ["reads", "changes"];

/** What the person has set in the last step: the work of each one, and the box that Ben wants. */
export interface Hands {
  readonly works: Readonly<Record<Person, Work>>;
  /** The people whose work the person has set. The others do what the step starts with. */
  readonly picked: readonly Person[];
  readonly box: Box | null;
}

type Part = Partial<Layer<Tone>>;

const cornerOf = ({ left, top }: Sides): Place => [left, top];
const sizeOf = ({ width, height }: Sides) => [width, height] as const;

/** The name of a box, and in a row the value beside it. */
function drawBox(form: Form, { priced, buttons }: Shot, box: Box): Part {
  const { names, line, radius } = form;
  const strip = stripOf(form, box);
  const middle = strip.top + strip.height / 2;
  const row = isRow(box);
  const size = row ? names.row : names.box;
  const name = inMiddle<Tone>(
    `name ${box}`,
    [strip.left + names.in, middle],
    box === "shop" ? "the shop" : box,
    "text",
    size,
    { anchor: "start" },
  );
  const click: Line<Tone> = lineBelow<Tone>(name, "muted", afterOther(buttons));
  if (!row) {
    const sides = sidesOf(form, box);
    return {
      lines: [
        lineAround<Tone>(
          `box ${box}`,
          cornerOf(sides),
          sizeOf(sides),
          line.box,
          "edge",
          1,
          1.4 * radius,
        ),
        click,
      ],
      labels: [name],
    };
  }
  const table = tableOf(box);
  const says = ROWS[table].find((one) => one.name === box)?.says ?? "";
  const text = (key: string, words: string, strength: number): Label<Tone> =>
    typeset<Tone>(
      `${key} ${box}`,
      [form.tables[table].left + form.tables[table].says, middle + 0.36 * names.says],
      words,
      "muted",
      "note",
      { anchor: "end", size: names.says, strength },
    );
  const isHat = box === "hat";
  return {
    surfaces: [boxAt<Tone>(`row ${box}`, cornerOf(strip), sizeOf(strip), radius, "empty")],
    lines: [click],
    labels: [
      name,
      text("says", says, isHat ? afterOther(1 - priced) : 1),
      ...(isHat ? [text("new", HAT.after, afterOther(priced))] : []),
    ],
  };
}

/**
 * The marks that a person has left, and the lock on its way in or in its place. The lock is quiet, with a
 * question mark, until the person has it. On the way out, each part goes at its place, the inner one first.
 * Without marks, the lock does not go through the boxes: it comes at its place.
 */
function drawWalk(
  form: Form,
  person: Person,
  { wish, way, waits, from }: Walk,
  marks: number,
): { readonly marks: Part; readonly lock: Part } {
  if (way <= 0) {
    return { marks: {}, lock: {} };
  }
  const path = wayTo(wish.box);
  const last = path.length;
  const placeAt = (step: number): Sides =>
    placeOf(form, person, path[Math.min(Math.max(step, 1), last) - 1] ?? wish.box);
  const goesIn = from === null && marks > 0;
  /** The number of the box where the lock is. */
  const at = goesIn ? way : from === null ? last : wayTo(from).length;
  const head = mixAll(placeAt(Math.floor(at)), placeAt(Math.ceil(at)), at - Math.floor(at));
  const here = smooth(goesIn ? way : within(way, at - 1, at));
  // On the way out, a person who had the lock has it until it is gone.
  const has = from === null ? smooth(within(way, last, allTheWay(wish))) : 1;
  const light = has * (1 - waits);
  // The lock on a whole box goes down over all of its rows.
  const [main, ...beside] = coverOf(form, person, wish.box);
  const down = within(way, last, last + 1);
  const tile = (key: string, sides: Sides, strength: number): Surface<Tone> =>
    boxAt<Tone>(key, cornerOf(sides), sizeOf(sides), form.radius, person, { light, strength });
  const words = `${person} ${wish.work}${isRow(wish.box) ? "" : " all"}`;
  const text = (key: string, said: string, strength: number): Label<Tone> =>
    inMiddle<Tone>(`${key} ${person}`, middleOf(head), said, inkOn(light), form.lock, {
      strength: here * afterOther(strength),
    });
  const left = path.slice(0, -1).map((box, i): Part => {
    const place = placeOf(form, person, box);
    const [x, y] = middleOf(place);
    // The mark comes when the lock has gone on, and it goes after all that is inside.
    const strength =
      marks *
      smooth(goesIn ? within(way, i + 1.6, i + 1.9) : i + 1 < at ? within(way, i, i + 1) : 0);
    const { name, work, up, down: below } = form.mark;
    return {
      lines: [
        lineAround<Tone>(
          `mark ${person} ${box}`,
          cornerOf(place),
          sizeOf(place),
          form.line.mark,
          person,
          strength,
          form.radius,
        ),
      ],
      labels: [
        typeset<Tone>(`mark name ${person} ${box}`, [x, y - up], person, person, "value", {
          size: name,
          strength,
        }),
        typeset<Tone>(
          `mark work ${person} ${box}`,
          [x, y + below],
          `${wish.work} inside`,
          "text",
          "note",
          { size: work, strength },
        ),
      ],
    };
  });
  return {
    marks: joined<Tone>(left),
    lock: {
      surfaces: [
        tile(`lock ${person}`, down > 0 && main ? mixAll(head, main, down) : head, here),
        ...beside.map((cover, i) => tile(`lock ${person} ${i + 2}`, cover, down)),
      ],
      labels: [
        text("wants", `${words}?`, (1 - has) * (1 - waits)),
        text("has", words, light),
        text("waits", `${person} waits`, waits),
      ],
    },
  };
}

/** Without marks, Ben looks at row after row. A line goes down with him, and each look is counted. */
function drawLooks(form: Form, { looks, looked }: Shot): Part {
  if (looks <= 0) {
    return {};
  }
  const rows = rowsOf("prices");
  const [first, second] = [sidesOf(form, "shirt"), sidesOf(form, "belt")];
  const now = Math.max(looks - 1, 0);
  const at = { ...first, top: first.top + now * (second.top - first.top) };
  return {
    lines: [
      lineAround<Tone>(
        "look",
        cornerOf(at),
        sizeOf(at),
        form.line.frame,
        "text",
        smooth(looks) * looked,
        form.radius,
      ),
    ],
    labels: rows.map((row, i) =>
      typeset<Tone>(
        `look ${row}`,
        [
          middleOf(placeOf(form, "Ben", row))[0],
          middleOf(sidesOf(form, row))[1] + 0.36 * form.look,
        ],
        `look ${i + 1}`,
        "text",
        "note",
        { size: form.look, strength: smooth(within(looks, i + 0.6, i + 1)) * looked },
      ),
    ),
  };
}

function drawFrames(form: Form, { frames }: Shot): Part {
  return {
    lines: (["shop", ...TABLES] as const).map((box) => {
      const strip = stripOf(form, box);
      return lineAround<Tone>(
        `frame ${box}`,
        [strip.left - form.head.side / 2, strip.top - form.head.room / 2],
        [strip.width + form.head.side, strip.height + form.head.room],
        form.line.frame,
        "text",
        frames[box],
        form.radius,
      );
    }),
  };
}

/** The buttons of the last step: for each person, the name and then two pills. */
function drawOwn(form: Form, strength: number, { works }: Hands) {
  const { own } = form;
  let left = own.at[0];
  return PEOPLE.map((person) => {
    const name = inMiddle<Tone>(`own ${person}`, [left, own.at[1]], person, person, own.name, {
      anchor: "start",
      strength,
    });
    const start = edgesOf(name)[1] + own.gap + 0.6;
    const pills = pillsOf<Tone>(
      { ...own, at: [start, own.at[1]] },
      person,
      WORKS,
      strength,
      { on: "dark", off: "text" },
      (i) => WORKS[i] === works[person],
    );
    left = (pills.at(-1)?.outline ?? []).reduce((most, [x]) => Math.max(most, x), start);
    left += 3 * own.gap;
    return { person, name, pills };
  });
}

/** What a click on a box says to a person who cannot see the picture. */
const wantOf = (box: Box): string =>
  isRow(box) ? `the row ${box}` : isTable(box) ? `the whole table ${box}` : "the whole shop";

export function draw(form: Form, shot: Shot, hands: Hands): Drawing<Tone> {
  const { asks, buttons, sum, notes } = shot;
  const walks = PEOPLE.map((person) => drawWalk(form, person, shot[person], shot.marks));
  // A lock lies over the lines of the boxes that it goes through.
  const locks = joined<Tone>(walks.map(({ lock }) => lock));
  const parts = joined<Tone>([
    ...BOXES.map((box) => drawBox(form, shot, box)),
    ...walks.map(({ marks }) => marks),
    drawLooks(form, shot),
    drawFrames(form, shot),
  ]);
  const answers = pillsOf<Tone>(form.pills, "answer", ANSWERS, afterOther(asks), {
    on: "dark",
    off: "text",
  });
  const own = drawOwn(form, afterOther(buttons), hands);
  const pills: readonly Pill<Tone>[] = [...answers, ...own.flatMap((one) => one.pills)];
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
    dots: [],
    labels: visible([
      ...parts.labels,
      ...pills.map(({ text }) => text),
      ...own.map(({ name }) => name),
      typeset<Tone>("sum", form.sum.at, `All prices together: ${SUM}`, "answer", "value", {
        anchor: "start",
        size: form.sum.size,
        strength: afterOther(sum),
      }),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(notes[id])),
      ),
    ]),
    moving: {
      plates: [],
      surfaces: visible(locks.surfaces),
      lines: [],
      labels: visible(locks.labels),
    },
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { says: pill.i + 1 })) : []),
      ...(buttons === 1 ? areasOf(form, own, hands) : []),
    ],
  };
}

/** The names of the parameters that a click sets. */
const PARAM_OF: Readonly<Record<Person, string>> = { Ada: "ada", Ben: "ben" };

/** A click on a box says what Ben wants. A click on a pill says if a person reads or changes. */
function areasOf(
  form: Form,
  own: readonly { readonly person: Person; readonly pills: readonly Pill<Tone>[] }[],
  { works, picked, box: wanted }: Hands,
): readonly Area[] {
  return [
    ...BOXES.map((box, i): Area => {
      const strip = stripOf(form, box);
      return {
        key: `area ${box}`,
        corners: cornersOf(cornerOf(strip), sizeOf(strip)),
        label: `Ben wants ${wantOf(box)}`,
        tabStop: true,
        set: { box: i + 1 },
        pressed: wanted === box,
      };
    }),
    ...own.flatMap(({ person, pills }) =>
      pills.map(
        (pill): Area => ({
          ...areaOf(
            pill,
            { [PARAM_OF[person]]: pill.i + 1 },
            WORKS[pill.i] === works[person] && picked.includes(person),
          ),
          label: `${person} ${pill.words}`,
        }),
      ),
    ),
  ];
}
