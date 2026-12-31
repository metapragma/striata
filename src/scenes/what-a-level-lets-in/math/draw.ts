/** The picture of a moment, in one of the two forms. */
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, piece, pillsOf } from "../../../math/parts";
import { type Choice, type Column, type Moment, NOTE_IDS, NOTES, type Shot } from "./film";
import type { Form } from "./form";
import { isCommitted, LEVELS, RULES, SHOP, THINGS, type Thing } from "./levels";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the question "What can get in now?" */
export const ANSWERS = ["Nothing", "A new row", "A new price"] as const;

const HEADS = { first: "First look", shop: "Shop", wall: "Isolation level", second: "Second look" };

export function draw(
  form: Form,
  { before, after, k }: Moment,
  picked: Partial<Choice>,
): Drawing<Tone> {
  const soft = smoother(k);
  /** A number of a shot, on its way from one shot to the next one. */
  const now = (of: (shot: Shot) => number): number => mix(of(before), of(after), soft);
  const { height, room, size } = form.price;

  const rowAt = (thing: Thing): number => form.top + (THINGS.indexOf(thing) + 0.5) * form.row;
  const placeOf = (column: Column, thing: Thing): Place =>
    column === "first"
      ? form.first.at[thing]
      : [form[column][0] + form[column][1] / 2, rowAt(thing)];
  const widthOf = (column: Column): number =>
    column === "first" ? form.first.width : form[column][1];
  const box = ([x, y]: Place, width: number): readonly Place[] =>
    piece(x - width / 2, x + width / 2, y, height, height / 2);

  /** A thing with its price. A copy shows its words only when it has left the first price. */
  const price = (
    key: string,
    thing: Thing,
    value: number,
    {
      at,
      width,
      light,
      tone,
      strength,
      words = strength,
    }: {
      readonly at: Place;
      readonly width: number;
      readonly light: number;
      readonly tone: "old" | "Ben";
      readonly strength: number;
      readonly words?: number;
    },
  ): { readonly surface: Soft; readonly texts: readonly Label<Tone>[] } => {
    const ink = inkOn(light);
    const end = width / 2 - room;
    return {
      surface: { key, outline: box(at, width), tone, light, strength },
      texts: [
        inMiddle<Tone>(`${key} name`, [at[0] - end, at[1]], thing, ink, size, {
          anchor: "start",
          strength: words,
        }),
        inMiddle<Tone>(`${key} price`, [at[0] + end, at[1]], `${value}`, ink, size, {
          anchor: "end",
          strength: words,
        }),
      ],
    };
  };
  const lightOf = (column: Column, thing: Thing): number =>
    now(({ bright }) => bright[`${column} ${thing}`]);

  const first = now(({ looks }) => looks.first);
  const second = now(({ looks }) => looks.second);
  const seen = now((shot) => shot.seen);
  const [fromX, fromY] = form.first.from;

  const rows = THINGS.map((thing) => {
    const { old, now: later } = SHOP[thing];
    const changed = now((shot) => shot.changed[thing]);
    const inShop = {
      at: placeOf("shop", thing),
      width: widthOf("shop"),
      light: lightOf("shop", thing),
    };
    const [wasIn, isIn] = [before, after].map(({ inside }) => inside[thing] === 1);
    /** A price of Ben flies from the shop to the second look. If it goes away again, it fades there. */
    const flies = isIn && !wasIn;
    const way = flies ? soft : 1;
    const at = between(placeOf("shop", thing), placeOf("second", thing), way);
    const width = mix(widthOf("shop"), widthOf("second"), way);
    const comes = flies ? smooth(within(k, 0, 0.2)) : 1;
    const inside = isIn ? comes : wasIn ? 1 - smooth(within(k, 0, 0.5)) : 0;
    /** The old price is at the same place. It goes before the new one comes, and the other way round. */
    const goes = 1 - smooth(within(k, 0, 0.45));
    const kept = isIn ? (flies ? goes : 0) : wasIn ? smooth(within(k, 0.5, 1)) : 1;
    // What gets in pulls a line behind it, so the line joins two equal prices.
    const [start, end] = [form.shop[0] + form.shop[1] + form.space, at[0] - width / 2 - form.space];
    const line: Line<Tone> = {
      key: `line ${thing}`,
      points: [
        [start, at[1]],
        [end, at[1]],
      ],
      width: form.line,
      tone: "answer",
      strength: end > start ? Math.min(inside, afterOther(changed)) : 0,
    };
    const all = [
      ...(old === null
        ? []
        : [
            price(`shop old ${thing}`, thing, old, {
              ...inShop,
              tone: "old",
              strength: 1 - changed,
              words: afterOther(1 - changed),
            }),
            // Ada takes a copy of the price.
            price(`first ${thing}`, thing, old, {
              at: shifted(placeOf("first", thing), fromX * (1 - first), fromY * (1 - first)),
              width: widthOf("first"),
              light: lightOf("first", thing),
              tone: "old",
              strength: first,
            }),
            price(`second old ${thing}`, thing, old, {
              at: placeOf("second", thing),
              width: widthOf("second"),
              light: lightOf("second", thing),
              tone: "old",
              strength: seen * kept,
            }),
          ]),
      price(`shop ${thing}`, thing, later, {
        ...inShop,
        tone: "Ben",
        strength: changed,
        words: afterOther(changed),
      }),
      price(`second ${thing}`, thing, later, {
        at,
        width,
        light: lightOf("second", thing),
        tone: "Ben",
        strength: seen * inside,
        words: seen * inside * within(way, 0.5, 0.8),
      }),
    ];
    return { line, prices: all };
  });
  const prices = rows.flatMap((row) => row.prices);

  // An empty place shows that a thing is not there.
  const places = THINGS.flatMap((thing): readonly Soft[] =>
    (
      [
        ["first", first],
        ["shop", 1],
        ["second", second],
      ] as const
    ).map(([column, strength]) => ({
      key: `place ${column} ${thing}`,
      outline: box(placeOf(column, thing), widthOf(column)),
      tone: "empty",
      light: 0,
      strength,
    })),
  );

  // The wall. It ends at the name of the level, or higher if the database lets in less.
  const wall = now((shot) => shot.wall);
  const [left, width] = form.wall;
  const levelAt = (i: number): number => form.top + i * form.row;
  const open = now((shot) => shot.open);
  /** The wall stands on the ground, and it can have different heights. */
  const part = (key: string, tone: Tone, from: number, strength: number): Soft => {
    const start = levelAt(from) - form.level.height / 2;
    const end = levelAt(THINGS.length) + form.level.height / 2;
    return {
      key,
      outline: piece(left, left + width, (start + end) / 2, end - start, form.radius),
      tone,
      light: 0,
      strength: wall * strength,
    };
  };
  const buttons = now((shot) => shot.buttons);
  const levels = LEVELS.map((level, i) => {
    const on = now((shot) => (shot.level === level ? 1 : 0));
    const at: Place = [left + width / 2, levelAt(i)];
    const [start, end] = [left + form.level.room, left + width - form.level.room];
    const outline = piece(start, end, at[1], form.level.height, form.level.height / 2);
    const area: Area = {
      key: `level ${level}`,
      corners: outline,
      label: level,
      tabStop: true,
      set: { level: i + 1 },
      pressed: picked.level === level,
    };
    return {
      surfaces: [
        { key: `button ${level}`, outline, tone: "button", light: 1, strength: buttons },
        { key: `level ${level}`, outline, tone: "chosen", light: 1, strength: on },
      ] satisfies readonly Soft[],
      text: inMiddle<Tone>(`name ${level}`, at, level, inkOn(on), form.level.size, {
        strength: wall,
      }),
      area,
    };
  });

  const inPills = { on: "dark", off: "text" } as const;
  const asks = afterOther(now((shot) => shot.asks));
  const answers = pillsOf<Tone>(form.pills, "answer", ANSWERS, asks, inPills);
  const rulesPills = pillsOf<Tone>(
    form.pills,
    "rules",
    RULES,
    afterOther(buttons),
    inPills,
    (i) => RULES[i] === after.rules,
  );
  const pills = [...answers, ...rulesPills];

  const head = (column: keyof typeof HEADS, x: number, y: number, strength: number) =>
    typeset<Tone>(`head ${column}`, [x, y], HEADS[column], "muted", "note", {
      anchor: "start",
      strength,
    });
  const { heads, note } = form;
  const noteForm = {
    half: -note.at[0],
    note: { y: note.at[1], size: LABEL_STYLES.note.size, line: note.line },
  };

  return {
    boxes: [],
    surfaces: visible<Soft>([
      ...places,
      part("wall", "wall", open, within(THINGS.length - open, 0, 0.5)),
      ...levels.flatMap(({ surfaces }) => surfaces),
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
      ...prices.map(({ surface }) => surface),
    ]),
    lines: visible(rows.map(({ line }) => line)),
    dots: [],
    labels: visible([
      head("first", form.first.left, heads.first, first),
      head("shop", form.shop[0], heads.others, 1),
      head("wall", left, heads.others, wall),
      head("second", form.second[0], heads.others, second),
      ...prices.flatMap(({ texts }) => texts),
      ...THINGS.map((thing) =>
        typeset<Tone>(
          `tag ${thing}`,
          [form.shop[0] + form.tag.right, rowAt(thing) + form.tag.down],
          isCommitted(thing) ? "committed" : "not committed",
          "muted",
          "note",
          {
            anchor: "start",
            size: form.tag.size,
            strength: afterOther(now(({ tags }) => tags[thing])),
          },
        ),
      ),
      ...levels.map(({ text }) => text),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(
          `note ${id}`,
          noteForm,
          NOTES[id],
          "muted",
          afterOther(now(({ notes }) => notes[id])),
        ),
      ),
    ]),
    areas: [
      ...(asks === 1 ? answers.map((pill) => areaOf(pill, { guess: pill.i + 1 })) : []),
      ...(buttons === 1
        ? [
            ...levels.map(({ area }) => area),
            ...rulesPills.map((pill) =>
              areaOf(pill, { rules: pill.i + 1 }, picked.rules === RULES[pill.i]),
            ),
          ]
        : []),
    ],
  };
}
