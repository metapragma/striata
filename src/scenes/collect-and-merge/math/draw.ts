/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Line,
  lineBelow,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import {
  bandBehind,
  barAt,
  countAt,
  inLayers,
  notesAt,
  numberAt,
  rowAt,
  xOf,
} from "../../../math/lanes";
import { HALF_WORD } from "../../../math/parts";
import { COUNT_IDS, type CountId, NOTE_IDS, NOTES, OWN, type Shot } from "./film";
import type { Form } from "./form";
import {
  BAR_IDS,
  DELETED,
  type Look,
  lineOf,
  lineOfName,
  NAME_IDS,
  NAMES,
  type NameId,
  ownLook,
} from "./look";
import {
  LINES,
  type LineId,
  LOADS,
  NUMBERS,
  PAGES,
  runsWith,
  searchFor,
  WAYS,
  WRITTEN_ONCE,
  writtenBy,
} from "./rows";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** What the person has selected in the last step: how many of the oldest runs are merged, and the number to find. */
export interface Own {
  readonly merged: number;
  readonly find: number;
}
export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
  /** False: the person has not changed anything. */
  readonly touched: boolean;
}

const RADIUS = 0.6;
/** How well a ground shows, and the space between two pages. */
const GROUND = 0.7;
const GAP = 0.8;

/** The picture of the film, or the one of the person when the last shot is there. */
const sceneOf = ({ shot, own }: Moment): Shot =>
  shot.own < 1 ? shot : { ...shot, look: ownLook(own.merged, own.find) };

const heightAt = ({ room }: Form, line: number): number => room.top + line * room.height;
const is = (list: readonly number[], number: number): number => list[number - 1] ?? 0;

/** The grounds: one for each page of the index, and one for the memory. */
function drawGrounds(form: Form, look: Look): readonly Surface<Tone>[] {
  const { left, step, row } = form;
  const ground = (key: string, numbers: readonly number[], id: LineId, strength: number) => {
    const [from, height] = [left + ((numbers[0] ?? 1) - 1) * step + GAP / 2, row + 2 * form.reach];
    return boxAt<Tone>(
      key,
      [from, heightAt(form, lineOf(id)) - height / 2],
      [numbers.length * step - GAP, height],
      RADIUS,
      "empty",
      { strength: GROUND * strength },
    );
  };
  return [
    ...PAGES.map((numbers, i) => ground(`page ground ${i + 1}`, numbers, "old", look.pages)),
    ground("memory ground", NUMBERS, "memory", look.memory),
  ];
}

/** The rows that were written until now, without their numbers. */
const drawWritten = (form: Form, look: Look): readonly Surface<Tone>[] =>
  LINES.flatMap((line, i) =>
    (["first", "again"] as const).flatMap((kind) =>
      NUMBERS.filter((number) => is(look[kind][i] ?? [], number) > 0).map((number) =>
        rowAt<Tone>(
          `${kind} ${line} ${number}`,
          form,
          number,
          heightAt(form, lineOf(line)),
          form.row,
          kind === "first" ? "row" : "out",
          { light: kind === "first" ? 0 : 1, strength: is(look[kind][i] ?? [], number) },
        ),
      ),
    ),
  );

/** The rows, the bars of the pages and of the runs, the empty places, and the marker. */
function drawRows(form: Form, look: Look) {
  const { row: height } = form;

  const homes = NUMBERS.map((number) =>
    rowAt<Tone>(
      `home ${number}`,
      form,
      number,
      heightAt(form, is(look.home, number)),
      height,
      "empty",
      {
        strength: 0.6 * is(look.left, number),
      },
    ),
  );
  const bars = BAR_IDS.flatMap((id) => {
    const { from, to, y, light, done, strength } = look.bars[id];
    return strength === 0
      ? []
      : inLayers<Tone>(
          `bar ${id}`,
          (key, tone, more) =>
            barAt<Tone>(key, form, [from, to], heightAt(form, y), height, tone, more),
          { tone: "row", light, strength },
          [{ name: "out", tone: "out", k: done }],
        );
  });
  const rows = NUMBERS.flatMap((number) =>
    is(look.there, number) === 0
      ? []
      : inLayers<Tone>(
          `row ${number}`,
          (key, tone, more) =>
            rowAt<Tone>(key, form, number, heightAt(form, is(look.y, number)), height, tone, more),
          { tone: "row", light: is(look.light, number), strength: is(look.there, number) },
          [
            { name: "out", tone: "out", k: is(look.done, number) },
            { name: "found", tone: "answer", k: is(look.found, number) },
          ],
        ),
  );
  const labels = NUMBERS.map((number): Text => {
    const bright = Math.max(is(look.light, number), is(look.done, number), is(look.found, number));
    const tone: Paint<Tone> = bright > 0.5 ? "dark" : "text";
    const y = heightAt(form, is(look.y, number));
    return numberAt<Tone>(
      `number ${number}`,
      form,
      number,
      y,
      form.number,
      tone,
      is(look.there, number),
    );
  });
  return { surfaces: [...homes, ...bars, ...rows], labels };
}

/** The marker for the deleted row: a new row as the others, with a line through its number. */
function drawMarker(form: Form, { marker: { y, shows } }: Look) {
  const at = heightAt(form, y);
  const { row: height, number: size, step } = form;
  const x = xOf(form, DELETED);
  return {
    surface: rowAt<Tone>("marker", form, DELETED, at, height, "row", { light: 1, strength: shows }),
    label: numberAt<Tone>("marker number", form, DELETED, at, size, "dark", shows),
    line: {
      key: "marker line",
      points: [
        [x - 0.42 * step, at],
        [x + 0.42 * step, at],
      ],
      width: 0.06 * step,
      tone: "dark",
      strength: shows,
    } satisfies Line<Tone>,
  };
}

/** An upright band behind the rows, from above the first line down to the line where the search is. */
const drawBand = (form: Form, { band }: Look): Surface<Tone> =>
  bandBehind<Tone>(
    form,
    band.at,
    [form.room.top - 0.4, heightAt(form, band.end) + form.row / 2 + 0.9],
    "empty",
    band.shows,
  );

/**
 * The names of the lines. In the last step, a line below a name says that a person can click it, and
 * the name of a run that is there is bright. A run that is merged now has a quiet name.
 */
function drawNames(form: Form, { look, own }: Shot, { merged }: Own) {
  const there = runsWith(merged).map(({ id }) => id as NameId);
  const toneOf = (id: NameId): Paint<Tone> =>
    id === "memory" || id === "arrive" || id === "new"
      ? "text"
      : { from: "muted", to: there.includes(id) ? "text" : "muted", k: own };
  const names = NAME_IDS.filter((id) => look.names[id] > 0).map((id) => ({
    id,
    text: typeset<Tone>(
      `name ${id}`,
      [
        -form.half,
        form.up > 0
          ? heightAt(form, lineOfName(id)) - form.row / 2 - form.up
          : heightAt(form, lineOfName(id)) + HALF_WORD * form.small,
      ],
      NAMES[id],
      toneOf(id),
      "note",
      { anchor: "start", size: form.small, strength: afterOther(look.names[id]) },
    ),
  }));
  return {
    labels: names.map(({ text }) => text),
    lines: names
      .filter(({ id }) => mergedFrom(id) !== null)
      .map(({ text }) => lineBelow<Tone>(text, "muted", own)),
  };
}

/** A click on a run merges it with all older runs. Null: there is nothing to click. */
function mergedFrom(id: NameId): number | null {
  const load = LOADS.findIndex((_, i) => id === `run ${i + 1}`);
  return load < 0 ? null : load + 1;
}

/** The heights of the table: its head, and then one line for each way. They are parts of the room. */
const HEAD = 0.2;
const lineOfWay = (i: number): number => 0.36 + 0.17 * i;

/** The table with the three ways to merge: a head, and one line for each way. */
function drawWays(form: Form, { ways }: Look): readonly Text[] {
  const { looks, written, number, word } = form.ways;
  const strength = afterOther(ways);
  if (strength === 0) {
    return [];
  }
  const more = { anchor: "start", strength } as const;
  const textAt = (key: string, x: number, line: number, text: string, tone: Tone): Text =>
    typeset<Tone>(key, [x, heightAt(form, line)], text, tone, "note", { ...more, size: word });
  const numbersAt = (key: string, x: number, line: number, text: string): Text =>
    typeset<Tone>(key, [x, heightAt(form, line)], text, "text", "title", {
      ...more,
      size: number,
    });
  return [
    textAt("ways looks", looks, HEAD, "looks at most", "muted"),
    textAt("ways written", written, HEAD, "rows written", "muted"),
    ...WAYS.flatMap((way, i) => [
      textAt(`ways ${way.name}`, -form.half, lineOfWay(i), way.name, "text"),
      numbersAt(`ways ${way.name} looks`, looks, lineOfWay(i), way.looks),
      numbersAt(`ways ${way.name} written`, written, lineOfWay(i), `${way.written}`),
    ]),
  ];
}

const plural = (n: number, one: string): string => `${one}${n === 1 ? "" : "s"}`;

/** The rows of the new runs, and the rows of the merge, if there is one. */
const writtenIn = (merged: number): string =>
  [WRITTEN_ONCE, writtenBy(merged)].filter((rows) => rows > 0).join(" + ");

function drawCount(form: Form, { look, counts }: Shot, { merged, find }: Own): readonly Text[] {
  const { y, size } = form.count;
  const read = (n: number): number => Math.round(n);
  const texts: Readonly<Record<CountId, readonly [n: number, words: string]>> = {
    jumps: [
      read(look.jumps),
      `${plural(read(look.jumps), "jump")} for ${read(look.rows)} new ${plural(read(look.rows), "row")}`,
    ],
    looks: [read(look.looks), `${plural(read(look.looks), "run")} looked at`],
    own: [
      read(look.looks),
      `${plural(read(look.looks), "look")} for row ${find}. Written: ${writtenIn(merged)} rows.`,
    ],
    merging: [read(look.merging), `${plural(read(look.merging), "row")} written by the merge`],
    written: [read(look.written), "rows written"],
  };
  const sizes = { large: size, small: form.small };
  return COUNT_IDS.flatMap((id) => {
    const strength = afterOther(counts[id]);
    return strength === 0
      ? []
      : countAt<Tone>(
          `${id} count`,
          [-form.half, y],
          texts[id],
          sizes,
          { large: "text", small: "text" },
          strength,
        );
  });
}

/** The note of the last step: how to begin, or where the row is. */
export function ownNote({ own: { merged, find }, touched }: Moment): string {
  const { found } = searchFor(runsWith(merged), find);
  if (!touched) {
    return "Click a number, or the name of a run to merge it.";
  }
  if (found === null) {
    return merged === LOADS.length
      ? `The one run does not have row ${find}.`
      : `No run has row ${find}, so the search looks at all.`;
  }
  const name = found === "old" || found === "new" ? `the ${NAMES[found]}` : NAMES[found];
  return `Row ${find} is in ${name}. The search stops there.`;
}

function drawNotes(form: Form, moment: Moment): readonly Text[] {
  const { notes, own } = moment.shot;
  const texts = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], notes[id]] as const),
    ["own", ownNote(moment), own] as const,
  ];
  return notesAt<Tone>(texts, [-form.half, form.note], form.small, "text");
}

/** In the last step, a click on a number searches it, and a click on the name of a run merges it with all older runs. */
function areasOf(form: Form, { shot, own }: Moment): readonly Area[] {
  if (shot.own === 0) {
    return [];
  }
  const { room, step, half, left, up, row, together } = form;
  const line = room.height / LINES.length;
  return [
    ...NUMBERS.filter((number) => number % together === 0).map((last) => {
      // On a phone, an area has two numbers. A second click takes the other one.
      const number = together > 1 && own.find === last ? last - 1 : last;
      return {
        key: `find ${last}`,
        corners: cornersOf(
          [left + (last - together) * step, room.top],
          [together * step, room.height],
        ),
        label: `Find row ${number}`,
        // The number before the first click is not a choice of the person.
        pressed: own.find === number && number !== OWN.find,
        tabStop: last % 6 === 0,
        set: { find: number },
      };
    }),
    ...NAME_IDS.flatMap((id) => {
      const merged = mergedFrom(id);
      const y = heightAt(form, lineOfName(id));
      return merged === null
        ? []
        : [
            {
              key: `merge ${id}`,
              corners: cornersOf(
                up > 0 ? [-half - 1, y + row / 2 - line] : [-half - 1, y - line / 2],
                up > 0 ? [14, line - row] : [left + half, line],
              ),
              label: `Merge ${NAMES[id]} with all older runs`,
              pressed: own.merged === merged,
              tabStop: true,
              set: { merged },
            },
          ];
    }),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const shot = sceneOf(moment);
  const { look } = shot;
  const rows = drawRows(form, look);
  const marker = drawMarker(form, look);
  const names = drawNames(form, shot, moment.own);
  return {
    boxes: [],
    surfaces: visible([
      ...drawGrounds(form, look),
      drawBand(form, look),
      ...drawWritten(form, look),
      ...rows.surfaces,
      marker.surface,
    ]),
    lines: visible([...names.lines, marker.line]),
    dots: [],
    labels: visible([
      ...names.labels,
      ...rows.labels,
      marker.label,
      ...drawCount(form, shot, moment.own),
      ...drawWays(form, look),
      ...drawNotes(form, moment),
    ]),
    areas: areasOf(form, moment),
  };
}
