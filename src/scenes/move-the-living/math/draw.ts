/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  between,
  type Drawing,
  edgesOf,
  type Label,
  type Part,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
  wordsOf,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { type Parts, together, wordTile } from "../../../math/flash/tile";
import { lineAround } from "../../../math/layers";
import { mix, smooth, staggered, within } from "../../../math/motion";
import { areaOf, noteLines, type Pill, pillsOf } from "../../../math/parts";
import {
  BILL_IDS,
  BILLS,
  type Hands,
  isCopy,
  NOTE_IDS,
  NOTES,
  type Shot,
  type Shown,
} from "./film";
import { blockSize, cellOf, cornerOf, type Form } from "./form";
import {
  ALL_PAGES,
  type Bill,
  BLOCKS,
  type Block,
  blockOf,
  CASES,
  CHOICES,
  type Choice,
  COUNTING,
  IN_BLOCK,
  isChoice,
  MANY,
  manyFor,
  pagesIn,
} from "./ssd";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  readonly words: readonly Shown[];
  /** What the person has set, and what it costs. Null: the picture is not free yet. */
  readonly own: { readonly hands: Hands; readonly bill: Bill | null } | null;
  /** The note about the choice of the person. */
  readonly note: readonly string[] | null;
}

/** The place of a word on its way. In the wide form, it goes up, along the lane, and down. */
function onWay(form: Form, { page, from, way }: Shown): Place {
  const to = cornerOf(form, page);
  if (from === null || way === 1) {
    return to;
  }
  const start = "page" in from ? cornerOf(form, from.page) : (form.waits[from.waits] ?? to);
  if (form.lane === null) {
    return between(start, to, smooth(way));
  }
  const up = mix(start[1], form.lane, smooth(within(way, 0, 0.35)));
  return [
    mix(start[0], to[0], smooth(within(way, 0.1, 0.9))),
    mix(up, to[1], smooth(within(way, 0.65, 1))),
  ];
}

/** A word in its page or on its way, with the short word that says how it came there. */
function drawWord(form: Form, shown: Shown, strength: number) {
  const { key, address, word, page, way, light, copy, says, named } = shown;
  const at = onWay(form, shown);
  const all = strength * shown.strength;
  const parts = wordTile<Tone>(form, key, at, [address, word], {
    tone: "word",
    light,
    strength: all,
    over: { tone: "copy", k: copy },
  });
  const { at: spot, size, anchor, on } = form.says;
  return {
    moves: way > 0 && way < 1,
    parts,
    label: typeset<Tone>(
      `says ${page} ${key}`,
      shifted(at, ...spot),
      says,
      on ? "dark" : "text",
      "note",
      { size, anchor, strength: all * named },
    ),
  };
}

/** The dark places of the pages, a line around a block, and the names of the blocks. */
function drawBlocks(form: Form, { shot, own }: Moment, strength: number) {
  const { page, radius, name, line } = form;
  const frameOf = (block: Block): number =>
    own === null ? shot.frames[block] : own.hands.chosen === block ? 1 : 0;
  const [width, height] = blockSize(form);
  return {
    surfaces: ALL_PAGES.map((n) =>
      boxAt<Tone>(`place ${n}`, cornerOf(form, n), page.size, radius, "empty", { strength }),
    ),
    lines: BLOCKS.map((block) =>
      lineAround<Tone>(
        `around ${block}`,
        shifted(form.blocks[block], -line.out, -line.out),
        [width + 2 * line.out, height + 2 * line.out],
        line.width,
        "text",
        strength * frameOf(block),
        radius + line.out,
      ),
    ),
    labels: BLOCKS.map((block) =>
      typeset<Tone>(
        `block ${block}`,
        shifted(form.blocks[block], ...name.at),
        `block ${block}`,
        "muted",
        "note",
        {
          size: name.size,
          anchor: name.anchor,
          // First the name goes, and then the button comes.
          strength: strength * (isChoice(block) ? 1 - smooth(within(shot.buttons, 0, 0.5)) : 1),
        },
      ),
    ),
  };
}

/** The sentence about the pages that were written. Before the answer, it has a question mark. */
function billText(bill: Bill | null): readonly Part<Tone>[] {
  const fresh = bill?.fresh ?? 1;
  return [
    { text: bill === null ? "?" : `${bill.pages}`, tone: "answer" },
    { text: ` pages written for ${count(fresh, "new word")}`, tone: "text" },
  ];
}
function drawBills(form: Form, { shot, own }: Moment): readonly Label<Tone>[] {
  const line = (key: string, bill: Bill | null, strength: number): Label<Tone> =>
    typeset<Tone>(`bill ${key}`, form.bill.at, billText(bill), "text", "value", {
      size: form.bill.size,
      anchor: "start",
      strength,
    });
  return own === null
    ? BILL_IDS.map((id) => line(id, BILLS[id], afterOther(shot.bills[id])))
    : own.bill === null
      ? []
      : [line("own", own.bill, 1)];
}

/** The block of the last cleaning gets small and becomes the first block of the first row. */
function drawMorph(form: Form, { shot, words }: Moment): Parts<Tone> {
  const { rows, page } = form;
  const [k, text] = [smooth(within(shot.rows, 0.15, 1)), 1 - smooth(within(shot.rows, 0, 0.3))];
  const shown = words.filter(({ page: at, way }) => way === 1 && blockOf(at) === 1);
  return together(
    shown.map((one) => {
      const { key, address, word, page: at, copy } = one;
      const corner = between(cornerOf(form, at), cellOf(form, 0, at), k);
      const size = between(page.size, rows.size, k);
      const box = (name: string, tone: Tone, strength: number): Surface<Tone> =>
        boxAt<Tone>(name, corner, [size[0], size[1]], mix(form.radius, CELL_RADIUS, k), tone, {
          strength,
        });
      const { labels } = wordTile<Tone>(form, key, corner, [address, word], {
        tone: "word",
        strength: text,
      });
      return {
        plates: [],
        surfaces: [box(key, "word", 1), box(`${key} over`, "copy", copy)].slice(
          0,
          isCopy(0, at) ? 2 : 1,
        ),
        labels: [...labels, drawWord(form, one, text).label],
      };
    }),
  );
}
const CELL_RADIUS = 0.4;

/** One row for each case: its names, its pages, and their number. */
function drawRow(form: Form, { rows: on, cases, saves }: Shot, row: number) {
  const { rows } = form;
  const copies = CASES[row] ?? 0;
  const { blocks, pages } = manyFor(copies);
  const comes = within(cases, row, row + 1);
  const there = smooth(within(on, 0.5, 1));
  const names = there * smooth(within(comes, 0, 0.2));
  const [left, top] = cellOf(form, row, 1);
  const cells = Array.from({ length: pages }, (_, i): Surface<Tone> => {
    const page = i + 1;
    const block = Math.floor(i / IN_BLOCK);
    const came = smooth(staggered(within(comes, 0.1, 0.85), block, blocks, 2));
    // The first block of the first row is the block of the last cleaning.
    const isMorph = row === 0 && block === 0;
    return boxAt<Tone>(
      `page ${row} ${page}`,
      cellOf(form, row, page),
      rows.size,
      CELL_RADIUS,
      isCopy(row, page) ? "copy" : "word",
      { strength: isMorph ? 0 : there * came },
    );
  });
  const end = cellOf(form, row, pages)[0] + rows.size[0];
  const number = typeset<Tone>(
    `pages ${row}`,
    [end + rows.number.at[0], top + rows.number.at[1]],
    `${pages}`,
    "text",
    "value",
    {
      size: rows.number.size,
      anchor: "start",
      strength: there * smooth(within(comes, 0.8, 1)),
    },
  );
  const before = CASES[row - 1];
  const less = before === undefined ? 0 : manyFor(before).pages - pages;
  return {
    surfaces: cells,
    labels: [
      typeset<Tone>(
        `case ${row}`,
        shifted([left, top], ...rows.name.at),
        `${copies} of ${IN_BLOCK} ${copies === 1 ? "counts" : "count"}`,
        "text",
        "value",
        { size: rows.name.size, anchor: "start", strength: names },
      ),
      typeset<Tone>(
        `parts ${row}`,
        shifted([left, top], ...rows.parts.at),
        copies === 0 ? `${MANY} new` : `${pages - MANY} copies, ${MANY} new`,
        "muted",
        "note",
        { size: rows.parts.size, anchor: rows.parts.anchor, strength: names },
      ),
      number,
      typeset<Tone>(
        `saved ${row}`,
        [edgesOf(number)[1] + 2.6, top + rows.number.at[1]],
        `saves ${less}`,
        "text",
        "note",
        {
          size: rows.saved,
          anchor: "start",
          strength: less === 0 ? 0 : there * smooth(saves),
        },
      ),
    ],
  };
}

/** The buttons of the last step: one below each block that a person can choose, and one for a new start. */
function pillsFor(
  form: Form,
  { shot, own }: Moment,
): readonly {
  readonly pill: Pill<Tone>;
  readonly block: Choice | null;
}[] {
  const { chosen, old } = own?.hands ?? { chosen: null, old: [] };
  const tones = { on: "text", off: "text" } as const;
  return [
    ...CHOICES.flatMap((block) =>
      pillsOf<Tone>(
        { ...form.button, at: shifted(form.blocks[block], ...form.button.at) },
        `empty ${block}`,
        ["Empty it"],
        smooth(within(shot.buttons, 0.5, 1)),
        tones,
      ).map((pill) => ({ pill, block })),
    ),
    ...pillsOf<Tone>(
      form.again,
      "again",
      ["Start again"],
      old.length > 0 || chosen !== null ? 1 : 0,
      tones,
    ).map((pill) => ({ pill, block: null })),
  ];
}

const PARAM_OF: Readonly<Record<Choice, string>> = { 1: "old1", 2: "old2", 4: "old4" };
/** The pages of a block as one number: 1 for its first page, 2 for the second one, then 4 and 8. */
export const bitOfPage = (page: number): number => 2 ** ((page - 1) % IN_BLOCK);

/** A click on a word that counts makes it old, and a second click takes this back. A click on a button chooses the block. */
function areasOf(form: Form, moment: Moment): readonly Area[] {
  const { own, words } = moment;
  if (own === null) {
    return [];
  }
  const { chosen, old } = own.hands;
  return [
    ...CHOICES.flatMap((block) =>
      words
        .filter(({ page }) => blockOf(page) === block && COUNTING.includes(page))
        .map(({ page, word }): Area => {
          const isOld = old.includes(page);
          const gone = pagesIn(block).filter((one) => old.includes(one) !== (one === page));
          return {
            key: `word ${page}`,
            corners: cornersOf(cornerOf(form, page), form.page.size),
            label: isOld
              ? `Take the newer word back: ${word} counts again`
              : `A newer word came for ${word}: it is old`,
            tabStop: true,
            set: { [PARAM_OF[block]]: gone.reduce((sum, one) => sum + bitOfPage(one), 0) },
          };
        }),
    ),
    ...pillsFor(form, moment)
      .filter(({ pill }) => pill.strength === 1)
      .map(({ pill, block }) =>
        block === null
          ? {
              ...areaOf(pill, { chosen: 0, old1: 0, old2: 0, old4: 0 }),
              startsAgain: true,
            }
          : {
              ...areaOf(pill, { chosen: CHOICES.indexOf(block) + 1 }, chosen === block),
              label: `${pill.words}: block ${block}`,
            },
      ),
  ];
}

/** The name of the new words that wait in front of the SSD. */
function drawWaiting(form: Form, { words }: Moment, strength: number): Label<Tone> {
  const { at, size, anchor } = form.waiting;
  const waits = words.filter(({ from, way }) => from !== null && "waits" in from && way < 1);
  const shows = waits.map((one) => one.strength * (1 - smooth(within(one.way, 0, 0.3))));
  const isLast = waits.length === 1 && waits[0]?.word === LAST_WORD;
  return typeset<Tone>("waiting", at, isLast ? "new word" : "new words", "muted", "note", {
    size,
    anchor,
    strength: strength * Math.max(0, ...shows),
  });
}
const LAST_WORD = "pin";

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, words, note } = moment;
  const ssd = 1 - smooth(within(shot.rows, 0, 0.5));
  // While the rows come, the first block goes there as a picture of its own.
  const isMorph = shot.rows > 0;
  const tiles = words
    .filter(({ page }) => !isMorph || blockOf(page) !== 1)
    .map((shown) => drawWord(form, shown, ssd));
  const still = together(tiles.filter(({ moves }) => !moves).map(({ parts }) => parts));
  const moving = together(tiles.filter(({ moves }) => moves).map(({ parts }) => parts));
  const morph = isMorph ? drawMorph(form, moment) : { surfaces: [], labels: [] };
  const blocks = drawBlocks(form, moment, ssd);
  const rows = isMorph ? CASES.map((_, row) => drawRow(form, shot, row)) : [];
  const pills = pillsFor(form, moment).map(({ pill }) => pill);
  const labels: readonly Label<Tone>[] = [
    ...blocks.labels,
    ...still.labels,
    ...tiles.map(({ label }) => label),
    drawWaiting(form, moment, ssd),
    ...drawBills(form, moment),
    ...rows.flatMap((row) => row.labels),
    ...morph.labels,
    ...pills.map(({ text }) => text),
    ...(note === null
      ? NOTE_IDS.flatMap((id) =>
          noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
        )
      : noteLines<Tone>("note own", form, note, "text", 1)),
  ];
  return {
    boxes: [],
    surfaces: visible([
      ...blocks.surfaces,
      ...still.surfaces,
      ...rows.flatMap((row) => row.surfaces),
      ...morph.surfaces,
      ...pills.map(
        ({ key, outline, strength }): Surface<Tone> => ({
          key,
          outline,
          tone: "button",
          light: 1,
          strength,
        }),
      ),
    ]),
    lines: visible(blocks.lines),
    dots: [],
    labels: visible(labels).filter((text) => wordsOf(text) !== ""),
    areas: areasOf(form, moment),
    moving: { lines: [], ...moving },
  };
}
