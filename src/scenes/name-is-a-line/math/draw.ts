/** The picture of a shot, in one of the two forms. */
import { cornersOf, type Reach, wire } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Line,
  type Paint,
  type Place,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mixAll, smooth, within } from "../../../math/motion";
import { drawTile, middleOf, type Tile } from "../../../math/tile";
import { COUNTS, type Cut, NOTE_IDS, NOTES, type Shot } from "./film";
import type { CardColumn, Form, RowColumn } from "./form";
import { CHANGED, FILE_OF, FILES, type FileId, HOLDERS, type Holder, TEXTS } from "./story";

export type Tone = "name" | "file" | "answer" | "program" | "empty" | "text" | "muted" | "dark";

const LINE = 0.5;
/** A line that the scene does not talk about now is weaker. */
const QUIET_LINE = 0.5;
/** A round corner of the way of the shortcut. */
const BEND = 3;
const BEND_PARTS = 10;

/** What a person can cut at the end, in words. */
const CUTS: Readonly<Record<keyof Cut, string>> = {
  quick: "Remove the shortcut quick in the folder of Ada",
  plan: "Remove the name plan in the folder of Ada",
  trip: "Remove the name trip in the folder of Ben",
  program: "End the program",
};

const rowOf = (form: Form, holder: Holder): Tile<RowColumn> => ({
  ...form.row,
  at: form.rows[holder],
});

/** The row beside which a file lies at the start. */
const FIRST_ROW: Readonly<Record<FileId, Holder>> = { 4: "list", 7: "plan", 9: "quick" };

function cardOf(form: Form, file: FileId, apart: number): Tile<CardColumn> {
  const row = rowOf(form, FIRST_ROW[file]);
  const beside = { ...form.beside, at: shifted(row.at, row.size[0], 0) };
  return mixAll(beside, { ...form.card, at: form.cards[file] }, apart);
}

/** The words of a tile. `strength` changes some of them, by the name of their column. */
const weaker = (
  labels: readonly Label<Tone>[],
  key: string,
  strengths: Readonly<Record<string, number>>,
): readonly Label<Tone>[] =>
  labels.map((text) => {
    const share = strengths[text.key.slice(key.length + 1)] ?? 1;
    return { ...text, strength: text.strength * share };
  });

/** A way with round corners. Each part of it goes along an axis. */
export function roundWay(places: readonly Place[]): readonly Place[] {
  return places.flatMap((at, i) => {
    const [before, after] = [places[i - 1], places[i + 1]];
    if (before === undefined || after === undefined) {
      return [at];
    }
    const toward = (other: Place): Place => {
      const long = Math.hypot(other[0] - at[0], other[1] - at[1]);
      const share = Math.min(BEND, long / 2) / long;
      return [at[0] + (other[0] - at[0]) * share, at[1] + (other[1] - at[1]) * share];
    };
    const [start, end] = [toward(before), toward(after)];
    return Array.from({ length: BEND_PARTS + 1 }, (_, n): Place => {
      const k = n / BEND_PARTS;
      const [a, b, c] = [(1 - k) ** 2, 2 * k * (1 - k), k ** 2];
      return [a * start[0] + b * at[0] + c * end[0], a * start[1] + b * at[1] + c * end[1]];
    });
  });
}

/** The first part of a way. */
export function startOf(way: readonly Place[], part: number): readonly Place[] {
  const lengths = way.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = way[i] ?? [x, y];
    return Math.hypot(x - fromX, y - fromY);
  });
  let left = part * lengths.reduce((sum, length) => sum + length, 0);
  const [first] = way;
  const places: Place[] = first === undefined ? [] : [first];
  lengths.forEach((length, i) => {
    const [from, to] = [way[i], way[i + 1]];
    if (left <= 0 || length === 0 || from === undefined || to === undefined) {
      return;
    }
    const k = Math.min(1, left / length);
    places.push([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]);
    left -= length;
  });
  return places;
}

/** The way from the text of the shortcut to the name that it says. */
function pathOf(form: Form, { part, strength }: Reach, lost: number) {
  const { from, lane, to } = form.path;
  const [, cardTop] = form.cards[9];
  const [, rowTop] = form.rows.trip;
  const tone: Paint<Tone> = { from: "text", to: "muted", k: lost };
  const start: Place = [from, cardTop + form.card.size[1]];
  const end: Place = [to, rowTop];
  const way = roundWay([start, [from, lane], [to, lane], end]);
  const line: Line<Tone> = {
    key: "path",
    points: startOf(way, part),
    width: LINE,
    tone,
    strength,
  };
  const dot = (key: string, at: Place, shows: number) => ({
    key,
    at,
    radius: 0.75,
    tone,
    strength: shows,
  });
  return {
    line,
    dots: [
      dot("path start", start, strength),
      dot("path end", end, part >= 1 ? strength * (1 - lost) : 0),
    ],
  };
}

export function draw(form: Form, shot: Shot): Drawing<Tone> {
  const { apart } = shot;
  // In the folder, no number shows. The numbers come when the two parts leave each other.
  const numbered = smooth(within(apart, 0.7, 0.97));

  const rows = HOLDERS.map((holder) => {
    // The shortcut comes at the place of the first row, after this place is empty.
    const here = holder === "quick" ? afterOther(shot.rows.quick) : shot.rows[holder];
    const strength = holder === "list" ? smooth(within(here, 0.5, 1)) : here;
    const isProgram = holder === "program";
    const tile = drawTile<RowColumn, Tone>(
      `row ${holder}`,
      rowOf(form, holder),
      { name: holder, number: FILE_OF[holder] },
      {
        tone: isProgram ? "program" : "name",
        light: isProgram ? 0 : shot.rowLight[holder],
        strength,
        gone: shot.rowsGone[holder],
      },
    );
    return { ...tile, labels: weaker(tile.labels, `row ${holder}`, { number: numbered }) };
  });

  const cards = FILES.map((file) => {
    const here = file === 9 ? afterOther(shot.files[9]) : shot.files[file];
    const strength = file === 4 ? smooth(within(here, 0.5, 1)) : here;
    // The old words go, and then the new ones come.
    const isNew = file === 7 && shot.changed > 0.5;
    const turned = file === 7 ? Math.abs(2 * shot.changed - 1) : 1;
    const key = `file ${file}`;
    const tile = drawTile<CardColumn, Tone>(
      key,
      cardOf(form, file, apart),
      { number: file, text: isNew ? CHANGED : TEXTS[file] },
      { tone: "file", light: shot.fileLight[file], strength, gone: shot.filesGone[file] },
    );
    return { ...tile, labels: weaker(tile.labels, key, { number: numbered, text: turned }) };
  });

  const wires = HOLDERS.map((holder) => {
    const row = rowOf(form, holder);
    const card = cardOf(form, FILE_OF[holder], apart);
    const { part, strength } = shot.lines[holder];
    const isFirst = holder === "list" || holder === "plan";
    const shows = QUIET_LINE + (1 - QUIET_LINE) * shot.rowLight[holder];
    // At the start, the line gets long while the two parts leave each other.
    const reach = {
      part: isFirst ? 1 : part,
      strength: strength * shows * (isFirst ? smooth(within(apart, 0.05, 0.3)) : 1),
    };
    return wire<Tone>(
      `line ${holder}`,
      [row.at[0] + row.size[0], middleOf(row)],
      [card.at[0], middleOf(card)],
      reach,
      "text",
      { leaves: "sideways" },
    );
  });
  const path = pathOf(form, shot.path, shot.lost);

  const { titles, count } = form;
  const title = (key: string, at: Place, words: string, strength: number) =>
    typeset<Tone>(key, at, words, "text", "name", {
      anchor: "start",
      size: form.titleSize,
      strength,
    });
  const headsOver = (key: string, holder: Holder, strength: number) => {
    const { at, columns } = rowOf(form, holder);
    return columns.map(({ name, x, anchor }) =>
      typeset<Tone>(`${key} ${name}`, shifted(at, x, -form.headUp), name, "muted", "data", {
        anchor,
        size: form.headSize,
        strength: strength * (name === "number" ? numbered : 1),
      }),
    );
  };

  return {
    boxes: [],
    surfaces: visible([...rows, ...cards].flatMap(({ surfaces }) => surfaces)),
    lines: visible([...wires.map(({ line }) => line), path.line]),
    dots: visible([...wires.flatMap(({ dots }) => dots), ...path.dots]),
    labels: visible([
      title("ada", titles.ada, "Ada", 1),
      title("ben", titles.ben, "Ben", shot.ben),
      title("files", titles.files, "Files", numbered),
      ...headsOver("ada head", "list", 1),
      ...headsOver("ben head", "trip", shot.ben),
      ...[...rows, ...cards].flatMap(({ labels }) => labels),
      ...COUNTS.flatMap((n) => {
        const strength = afterOther(shot.counts[n]);
        return [
          typeset<Tone>(`count ${n}`, count.at, `${n}`, "answer", "big", {
            anchor: "start",
            size: count.size,
            strength,
          }),
          typeset<Tone>(
            `count word ${n}`,
            count.word,
            n === 1 ? "line" : "lines",
            "answer",
            "value",
            {
              anchor: "start",
              size: count.wordSize,
              strength,
            },
          ),
        ];
      }),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note.at, NOTES[id], "text", "note", {
          anchor: "start",
          size: form.note.size,
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: shot.free === 1 ? areasOf(form, shot) : [],
  };
}

/** The names and the program, which the person can take away and give back. */
const areasOf = (form: Form, shot: Shot): readonly Area[] =>
  (Object.keys(CUTS) as (keyof Cut)[]).map((holder) => {
    const { at, size } = rowOf(form, holder);
    return {
      key: `cut ${holder}`,
      corners: cornersOf(at, size),
      label: CUTS[holder],
      pressed: shot.rowsGone[holder] === 1,
      tabStop: true,
      set: { [CUT_BY[holder]]: 1 },
    };
  });

/** The parameter that takes each of them away. */
export const CUT_BY = {
  quick: "noQuick",
  plan: "noPlan",
  trip: "noTrip",
  program: "ended",
} as const;
