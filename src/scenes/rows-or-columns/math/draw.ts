/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  lineBelow,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, forAll } from "../../../math/film";
import { mix, smooth, unit, within } from "../../../math/motion";
import { HALF_WORD } from "../../../math/parts";
import { NOTE_IDS, NOTES, QUESTION_IDS, QUESTIONS, type Shot, TABLES, type TableId } from "./film";
import type { Form } from "./form";
import {
  BLOCKS,
  blockOf,
  blocksOf,
  COLUMNS,
  CUTS,
  type Cut,
  columnsAfter,
  DAYS,
  DAYS_AFTER,
  FILES,
  needsColumn,
  needsRow,
  type Question,
  RIGHTS,
  ROWS_IN_BLOCK,
  type Run,
  SALES,
  USERS,
  wasteOf,
} from "./sheet";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step. `mask`: the needed columns as one number. */
export interface Own {
  readonly cut: Cut;
  readonly question: Question;
  readonly mask: number;
}
export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
  /** False: the person has not changed anything. */
  readonly touched: boolean;
}

/** The corners of a block are a little round. */
const RADIUS = 0.6;
/** The height of the click area on the name of a column, and the width of the one on a sale. */
const HEAD = 5.2;
const SIDE = 6.4;
/** The space around a needed cell. The color of its block shows there. */
const INSET = 0.6;

const NUMBERS = SALES.map((_, i) => i + 1);
const PLACES = COLUMNS.map((_, i) => i + 1);
const HEADS: Readonly<Record<TableId, readonly string[]>> = { sales: COLUMNS, rights: FILES };
const NAMES: Readonly<Record<TableId, readonly string[]>> = {
  sales: NUMBERS.map(String),
  rights: USERS,
};
const WORDS: Readonly<Record<TableId, readonly (readonly string[])[]>> = {
  sales: SALES,
  rights: RIGHTS,
};

/** A question in the picture, and how well it shows. */
interface Asked {
  readonly key: string;
  readonly question: Question;
  readonly strength: number;
}
/** What the picture shows: the questions of the film, or the one of the person. */
interface Scene extends Shot {
  readonly asked: readonly Asked[];
}
function sceneOf({ shot, own }: Moment): Scene {
  const film = QUESTION_IDS.map((key) => ({
    key,
    question: QUESTIONS[key],
    strength: shot.asks[key],
  }));
  const asked = [...film, { key: "own", question: own.question, strength: shot.own }];
  const cuts = forAll(CUTS, (cut) => mix(shot.cuts[cut], cut === own.cut ? 1 : 0, shot.own));
  return { ...shot, cuts, asked: asked.filter(({ strength }) => strength > 0) };
}

/** When a cut opens, first its blocks are there, then the sheet goes, and then the gaps open. */
const stripsOf = (cut: number): number => within(cut, 0, 0.15);
const openOf = (cut: number): number => smooth(within(cut, 0.3, 1));

/** The places of the cells. The sheet stays in the middle of its room when the gaps close. */
function placesOf({ sheet: [left, top], cell: [width, height], gap }: Form, { cuts }: Shot) {
  const [across, down] = [openOf(cuts.across) * gap, openOf(cuts.down) * gap];
  const [columns, rows] = [COLUMNS.length, SALES.length];
  const start = [
    left + ((columns - 1) * (gap - down)) / 2,
    top + ((BLOCKS - 1) * (gap - across)) / 2,
  ] as const;
  const x = (column: number): number => start[0] + (column - 1) * (width + down);
  const y = (row: number): number =>
    start[1] + (row - 1) * height + (blockOf("across", row, 1) - 1) * across;
  return {
    width,
    height,
    x,
    y,
    size: [x(columns) + width - x(1), y(rows) + height - y(1)] as const,
  };
}
type Places = ReturnType<typeof placesOf>;

/** 1: the block was read for the question that the picture shows. */
function readOf({ asked, read, cuts }: Scene, cut: Cut, block: number): number {
  const sum = asked.reduce((all, { question, strength }) => {
    const blocks = blocksOf(cut, question);
    const place = blocks.indexOf(block);
    const now = read[cut] * blocks.length;
    return all + (place < 0 ? 0 : strength * smooth(within(now, place, place + 1)));
  }, 0);
  return unit(sum) * openOf(cuts[cut]);
}

/** 1: a question that the picture shows needs this cell. */
const needOf = ({ asked }: Scene, row: number, column: number): number =>
  unit(
    asked.reduce(
      (sum, { question, strength }) =>
        sum + (needsRow(question, row) && needsColumn(question, column) ? strength : 0),
      0,
    ),
  );

/** A group of equal neighbours is written once, with its length. The sales of the group are beside it. */
const wordsOf = ({ value, long }: Run): string => `${long}×${value}`;
const salesOf = ({ first, long }: Run): string =>
  long === 1 ? `${first}` : `${first}-${first + long - 1}`;
/** When a day changes, the groups after it move down. */
const movedBy = (changed: number): number => smooth(within(changed, 0.2, 0.8));

/** The sheet, or its blocks if it is cut. */
function drawBlocks(places: Places, scene: Scene): readonly Surface<Tone>[] {
  const { cuts, packed, changed } = scene;
  const { x, y, width, height, size } = places;
  const [across, down] = [cuts.across, cuts.down];
  const sheet = boxAt<Tone>("sheet", [x(1), y(1)], size, RADIUS, "cell", {
    light: 0,
    strength: 1 - within(Math.max(across, down), 0.15, 0.3),
  });
  /** The block of the days gets short when equal neighbours are written once. */
  const long = (column: number): number =>
    column === 1
      ? mix(
          SALES.length,
          mix(DAYS.length, DAYS_AFTER.length, movedBy(changed)),
          smooth(within(packed, 0.25, 0.85)),
        )
      : SALES.length;
  const boxOf = {
    across: (block: number) =>
      [
        [x(1), y((block - 1) * ROWS_IN_BLOCK + 1)],
        [size[0], ROWS_IN_BLOCK * height],
      ] as const,
    down: (block: number) =>
      [
        [x(block), y(1)],
        [width, long(block) * height],
      ] as const,
  };
  const strips = CUTS.flatMap((cut) => {
    const strength = stripsOf(cuts[cut]);
    // The corners get round while the gap opens, so the closed sheet has no notches.
    const radius = RADIUS * openOf(cuts[cut]);
    return PLACES.flatMap((block) => {
      const [at, box] = boxOf[cut](block);
      return [
        boxAt<Tone>(`${cut} ${block}`, at, box, radius, "cell", { light: 0, strength }),
        boxAt<Tone>(`read ${cut} ${block}`, at, box, radius, "read", {
          strength: readOf(scene, cut, block),
        }),
      ];
    });
  });
  return [sheet, ...strips];
}

/** The cells: the needed ones are bright, and each one has its word. */
function drawCells(form: Form, places: Places, scene: Scene) {
  const { packed, changed, tables, cuts } = scene;
  const { x, y, width, height } = places;
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const asks = unit(scene.asked.reduce((sum, { strength }) => sum + strength, 0));
  const word = (
    key: string,
    column: number,
    middle: number,
    words: string,
    tone: Paint<Tone>,
    strength: number,
  ) =>
    typeset<Tone>(
      key,
      [x(column) + width / 2, middle + HALF_WORD * form.data],
      words,
      tone,
      "data",
      { size: form.data, strength },
    );
  for (const row of NUMBERS) {
    for (const column of PLACES) {
      const need = needOf(scene, row, column);
      surfaces.push(
        boxAt<Tone>(
          `cell ${row} ${column}`,
          [x(column) + INSET, y(row) + INSET],
          [width - 2 * INSET, height - 2 * INSET],
          RADIUS,
          "cell",
          { strength: need },
        ),
      );
      const isRead = CUTS.reduce(
        (sum, cut) => sum + readOf(scene, cut, blockOf(cut, row, column)) * cuts[cut],
        0,
      );
      const covered = unit(Math.max(need, isRead));
      // Without a question, the scene talks about all words. Then only about the bright cells.
      const quiet = Math.max(asks, column === 1 ? 0 : packed);
      const tone: Paint<Tone> =
        covered > 0
          ? { from: asks < 1 ? "text" : "muted", to: "dark", k: covered }
          : { from: "text", to: "muted", k: quiet };
      const run = DAYS.findIndex(({ first, long }) => first <= row && row < first + long);
      const first = DAYS[run]?.first ?? 0;
      const isDay = column === 1;
      const to = isDay ? run + 1 : row;
      const middle = mix(y(row), y(to), smooth(within(packed, 0.25, 0.85))) + height / 2;
      // The first one of equal neighbours stays, until its word gets a number.
      const goes = row === first ? within(packed, 0.85, 0.92) : within(packed, 0, 0.25);
      const stays = isDay ? 1 - goes : 1;
      for (const table of TABLES) {
        const words = WORDS[table][row - 1]?.[column - 1] ?? "";
        if (words !== "") {
          const strength = afterOther(tables[table]) * (table === "sales" ? stays : 1);
          labels.push(word(`${table} ${row} ${column}`, column, middle, words, tone, strength));
        }
      }
    }
  }
  const group = (run: Run, place: number, now: number): readonly Text[] => {
    const [words, middle] = [wordsOf(run), y(1) + (place + 0.5) * height];
    const strength = now * within(packed, 0.92, 1);
    const sales = typeset<Tone>(
      `numbers ${words}`,
      [x(1) - form.beside, middle + HALF_WORD * form.data],
      salesOf(run),
      "muted",
      "data",
      { size: form.data, strength, anchor: "end" },
    );
    return [word(`days ${words}`, 1, middle, words, "text", strength), sales];
  };
  /** A group has a place in the other list too, if the change does not touch it. */
  const placeIn = (days: typeof DAYS, run: Run): number =>
    days.findIndex((other) => wordsOf(other) === wordsOf(run));
  for (const [i, run] of DAYS.entries()) {
    const to = placeIn(DAYS_AFTER, run);
    labels.push(
      ...(to < 0
        ? group(run, i, 1 - within(changed, 0, 0.2))
        : group(run, mix(i, to, movedBy(changed)), 1)),
    );
  }
  for (const [i, run] of DAYS_AFTER.entries()) {
    if (placeIn(DAYS, run) < 0) {
      labels.push(...group(run, i, within(changed, 0.8, 1)));
    }
  }
  return { surfaces, labels };
}

/** The names of the columns above the sheet, and of the rows beside it. The names of a question are bright. */
function namesOf(form: Form, places: Places, scene: Scene): readonly Text[] {
  const { asked, tables, packed } = scene;
  const { x, y, width, height } = places;
  const sumOf = (isNeeded: (question: Question) => boolean): number =>
    unit(
      asked.reduce((sum, { question, strength }) => sum + (isNeeded(question) ? strength : 0), 0),
    );
  return TABLES.flatMap((table) => {
    const strength = afterOther(tables[table]);
    const more = { size: form.data, strength } as const;
    const heads = PLACES.map((column) => {
      const k = sumOf((question) => needsColumn(question, column));
      return typeset<Tone>(
        `${table} column ${column}`,
        [x(column) + width / 2, y(1) - 1.5],
        HEADS[table][column - 1] ?? "",
        { from: "muted", to: "text", k },
        "data",
        more,
      );
    });
    const rows = NUMBERS.map((row) => {
      const k = sumOf((question) => question.row === row);
      return typeset<Tone>(
        `${table} row ${row}`,
        [x(1) - form.beside, y(row) + height / 2 + HALF_WORD * form.data],
        NAMES[table][row - 1] ?? "",
        { from: "muted", to: "text", k },
        "data",
        // A packed column has no longer one place for each sale. Its groups have their own numbers.
        { size: form.data, strength: strength * (1 - within(packed, 0, 0.25)), anchor: "end" },
      );
    });
    return [...heads, ...rows];
  });
}

/** For each cut: how many blocks the question reads, and how many cells come for nothing. */
function billsOf(form: Form, scene: Scene): readonly Text[] {
  const { read, asked, cuts, own, tables } = scene;
  return CUTS.flatMap((cut) => {
    const [left, top] = form.bills[cut];
    const { count: toCount, waste: toWaste, size } = form.bill;
    const isNow = mix(1, cuts[cut], own);
    const name = typeset<Tone>(
      `${cut} name`,
      [left, top],
      `cut ${cut}`,
      { from: "muted", to: "text", k: isNow },
      "note",
      {
        anchor: "start",
        size: form.small,
        strength: Math.max(afterOther(cuts[cut]), smooth(within(read[cut], 0, 0.2))),
      },
    );
    const bills = asked.flatMap(({ key, question, strength }) => {
      const all = blocksOf(cut, question).length;
      const now = Math.max(1, Math.round(read[cut] * all));
      const shows = afterOther(strength) * smooth(within(read[cut], 0, 0.2));
      const tone: Paint<Tone> = { from: "text", to: "answer", k: within(read[cut], 0.9, 1) };
      const large = typeset<Tone>(
        `${key} ${cut} count`,
        [left, top + toCount],
        `${now}`,
        tone,
        "title",
        {
          anchor: "start",
          size,
          strength: shows,
        },
      );
      const more = { anchor: "start", size: form.small } as const;
      const useless = wasteOf(cut, question, now);
      return [
        large,
        typeset<Tone>(
          `${key} ${cut} unit`,
          [edgesOf(large)[1] + 0.5 * form.small, top + toCount],
          `${now === 1 ? "block" : "blocks"} to read`,
          "text",
          "note",
          { ...more, strength: shows },
        ),
        typeset<Tone>(
          `${key} ${cut} waste`,
          [left, top + toWaste],
          `${count(useless, "cell")} for nothing`,
          "text",
          "note",
          // A real list of rights has no empty cells, so the scene does not count them.
          { ...more, strength: shows * (1 - tables.rights) },
        ),
      ];
    });
    return [name, ...bills];
  });
}

/** The note of the last step: how to begin, or which cut fits. */
function ownNote({ own: { question }, touched }: Moment): string {
  const [across, down] = CUTS.map((cut) => blocksOf(cut, question).length) as [number, number];
  return !touched
    ? "Click the names of columns, and the number of a sale."
    : across === down
      ? "Both cuts read the same number of blocks here."
      : across > down
        ? "All sales, 5 columns or fewer: the cut down wins."
        : "One sale, 2 columns or more: the cut across wins.";
}

function notesOf(form: Form, moment: Moment): readonly Text[] {
  const { notes, own } = moment.shot;
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), own] as const,
  ];
  return texts.map(([id, words, strength]) =>
    typeset<Tone>(`note ${id}`, [-form.half, form.note], words, "text", "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(strength),
    }),
  );
}

/** In the last step, a click on a name changes the question. A line below a name says that it is a button. */
function buttonsOf(places: Places, { shot, own }: Moment, names: readonly Text[]) {
  if (shot.own === 0) {
    return { areas: [], lines: [] };
  }
  const { x, y, width, height } = places;
  const { mask, question } = own;
  const areaAt = (key: string, at: Place, size: Place, label: string, set: Area["set"]): Area => ({
    key,
    corners: cornersOf(at, size),
    label,
    tabStop: true,
    set,
  });
  const columns = PLACES.map((column) => {
    const next = columnsAfter(mask, column);
    const name = COLUMNS[column - 1];
    const label =
      next > mask && !needsColumn(question, column)
        ? `Ask for ${name} too`
        : next > mask
          ? "Ask for all columns"
          : `Do not ask for ${name}`;
    return areaAt(`column ${column}`, [x(column), y(1) - HEAD], [width, HEAD], label, {
      columns: next,
    });
  });
  const rows = NUMBERS.map((row) => {
    const isOnly = question.row === row;
    return areaAt(
      `row ${row}`,
      [x(1) - SIDE, y(row)],
      [SIDE, height],
      isOnly ? "Ask for all sales" : `Ask only for sale ${row}`,
      { sale: isOnly ? 0 : row },
    );
  });
  const lines = names
    .filter(({ key }) => /^sales (column|row)/.test(key))
    .map((text) => lineBelow<Tone>(text, "muted", shot.own));
  return { areas: [...columns, ...rows], lines };
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const scene = sceneOf(moment);
  const places = placesOf(form, scene);
  const cells = drawCells(form, places, scene);
  const names = namesOf(form, places, scene);
  const { areas, lines } = buttonsOf(places, moment, names);
  return {
    boxes: [],
    surfaces: visible([...drawBlocks(places, scene), ...cells.surfaces]),
    lines,
    dots: [],
    labels: visible([...names, ...cells.labels, ...billsOf(form, scene), ...notesOf(form, moment)]),
    areas,
  };
}
