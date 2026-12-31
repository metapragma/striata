/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  edgesOf,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  lineBelow,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { smooth, smoother, within } from "../../../math/motion";
import { areaOf, inMiddle, noteLines, pillsOf } from "../../../math/parts";
import { cardsOf, LINE, nowIn, roomOf, toneOf } from "./cards";
import { numberOf, type Path, THINGS, wordsOfPath } from "./disk";
import {
  ASKS,
  type Ask,
  type Choice,
  HEADS,
  type Head,
  MEMORIES,
  type Moment,
  NOTE_IDS,
  NOTES,
  PATHS,
} from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;

/** The answers to the two questions. */
export const ANSWERS = {
  next: ["Block 6", "File 6", "File 7"],
  count: ["None", "Two", "Six"],
} as const satisfies Record<Ask, readonly string[]>;

const nameAt = (path: Path, head: Head): string => ["/", ...path][HEADS.indexOf(head)] ?? "";

export function draw(form: Form, moment: Moment, picked: Partial<Choice>): Drawing<Tone> {
  const { before, after, k } = moment;
  const now = nowIn(moment);
  const soft = smoother(k);
  const { cards, lines, dots } = cardsOf(form, moment);

  // The disk: only numbers.
  const disk = now((shot) => shot.disk);
  const places = THINGS.map((thing) => {
    const { at, size } = roomOf(form.disk.places, thing);
    const light = now((shot) => shot.places[thing] ?? 0);
    return {
      surface: boxAt<Tone>(`place ${thing}`, at, size, form.radius, toneOf(thing), {
        light,
        strength: disk,
      }),
      text: inMiddle<Tone>(
        `number ${thing}`,
        [at[0] + size[0] / 2, at[1] + size[1] / 2],
        `${numberOf(thing)}`,
        inkOn(light),
        form.disk.size,
        { strength: disk },
      ),
    };
  });
  const diskName = (key: "files" | "blocks", words: string) =>
    typeset<Tone>(`disk ${key}`, form.disk.names[key], words, "muted", "note", {
      anchor: "start",
      size: form.disk.names.size,
      strength: disk,
    });

  // The path: one word, and then each name at its own reads.
  const apart = now((shot) => shot.apart);
  // The memory comes when the names are on their way: on a phone, the whole word stands on its edge.
  const memoryShown = afterOther(apart);
  const { size } = LABEL_STYLES[form.headStyle];
  const headText = (key: string, at: Place, words: string, light: number, strength: number) =>
    typeset<Tone>(key, at, words, { from: "muted", to: "text", k: light }, form.headStyle, {
      anchor: "start",
      strength,
    });
  const wholeWidth = (words: string): number =>
    edgesOf(headText("", form.whole, words, 1, 1))[1] + 0.09 * size;
  const heads = HEADS.flatMap((head) => {
    const light = now((shot) => shot.heads[head]);
    const [old, words] = [nameAt(before.path, head), nameAt(after.path, head)];
    const [first = "", second = ""] = after.path;
    const start: Place =
      head === "first"
        ? form.whole
        : [wholeWidth(head === "second" ? "/" : `/${first}/`), form.whole[1]];
    const at = between(start, form.heads[head], apart);
    // The second slash starts its way with the name before it, and soon goes away.
    const slashAt: Place = [at[0] + wholeWidth(`/${first}`) - start[0], at[1]];
    const slash =
      head === "second" && second !== ""
        ? [headText("slash", slashAt, "/", light, 1 - within(apart, 0, 0.05))]
        : [];
    const text = (name: string, strength: number) =>
      headText(`head ${head} ${name}`, at, name, light, name === "" ? 0 : strength);
    return old === words
      ? [text(words, 1), ...slash]
      : [text(old, afterOther(1 - soft)), text(words, afterOther(soft))];
  });

  // How many reads it was.
  const counted = (count: number | null): string =>
    count === null ? "" : `${count} ${count === 1 ? "read" : "reads"}`;
  const countText = (words: string, strength: number): Label<Tone> =>
    typeset<Tone>(
      `count ${words}`,
      form.count.at,
      words,
      { from: "text", to: "answer", k: now(({ answer }) => answer) },
      "count",
      { anchor: "end", size: form.count.size, strength: words === "" ? 0 : strength },
    );
  const [oldCount, newCount] = [counted(before.count), counted(after.count)];
  const counts =
    oldCount === newCount
      ? [countText(newCount, 1)]
      : [
          countText(oldCount, 1 - smooth(within(k, 0, 0.3))),
          countText(newCount, smooth(within(k, ...LINE))),
        ];

  const inPills = { on: "dark", off: "text" } as const;
  const asks = ASKS.map((ask) => {
    const strength = afterOther(now((shot) => shot.asks[ask]));
    return {
      ask,
      strength,
      pills: pillsOf<Tone>(form.pills, ask, ANSWERS[ask], strength, inPills),
    };
  });
  const buttons = afterOther(now((shot) => shot.buttons));
  const memory = picked.memory ?? MEMORIES[0];
  const memories = pillsOf<Tone>(
    form.pills,
    "memory",
    MEMORIES.map(({ words }) => words),
    buttons,
    inPills,
    (i) => MEMORIES[i] === memory,
  );
  const pills = [...asks.flatMap((one) => one.pills), ...memories];

  const { note } = form;
  const noteForm = {
    half: -note.at[0],
    note: { y: note.at[1], size: LABEL_STYLES.note.size, line: note.line },
  };
  /** The names that a person can click: all names in the lists of the memory. */
  const names = cards.flatMap(({ thing, ink, texts }) =>
    after.there[thing] === 1
      ? texts.flatMap(({ text, path }) => (path === null ? [] : [{ text, path, ink }]))
      : [],
  );
  const areaOfName = (text: Label<Tone>, path: Path): Area => {
    const [left, right] = edgesOf(text);
    return {
      key: `name ${wordsOfPath(path)}`,
      corners: cornersOf(
        [left - 1.4, text.at[1] - form.nameHeight / 2],
        [right - left + 2.8, form.nameHeight],
      ),
      label: wordsOfPath(path),
      tabStop: true,
      set: { path: PATHS.indexOf(path) + 1 },
      pressed: picked.path === path,
    };
  };
  const still = cards.filter(({ comes }) => !comes);
  const moving = cards.filter(({ comes }) => comes);
  const wordsIn = (some: typeof cards) =>
    visible(some.flatMap(({ texts }) => texts.map(({ text }) => text)));

  return {
    boxes: [],
    surfaces: visible<Soft>([
      boxAt<Tone>("memory", form.memory.at, form.memory.size, 2.4, "memory", {
        light: 0,
        strength: memoryShown,
      }),
      ...places.map(({ surface }) => surface),
      ...still.map(({ surface }) => surface),
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "chosen" : "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible<Line<Tone>>([
      ...lines,
      ...names.map(({ text, ink }) => lineBelow(text, ink === "dark" ? "dark" : "muted", buttons)),
    ]),
    dots: visible<Dot<Tone>>(dots),
    labels: visible<Label<Tone>>([
      ...heads,
      ...counts,
      ...places.map(({ text }) => text),
      typeset<Tone>("memory", form.memory.name, "Memory", "muted", "note", {
        anchor: form.memory.anchor,
        size: form.disk.names.size,
        strength: memoryShown,
      }),
      diskName("files", "Files on the disk"),
      diskName("blocks", "Blocks on the disk"),
      ...wordsIn(still),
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
    // A copy on its way lies over the other parts.
    moving: {
      plates: [],
      surfaces: visible<Soft>(moving.map(({ surface }) => surface)),
      lines: [],
      labels: wordsIn(moving),
    },
    areas: [
      ...asks.flatMap(({ ask, strength, pills: answers }) =>
        strength === 1 ? answers.map((pill) => areaOf(pill, { [ask]: pill.i + 1 })) : [],
      ),
      ...(buttons === 1
        ? [
            ...names.map(({ text, path }) => areaOfName(text, path)),
            ...memories.map((pill) =>
              areaOf(pill, { memory: pill.i + 1 }, picked.memory === MEMORIES[pill.i]),
            ),
          ]
        : []),
    ],
  };
}
