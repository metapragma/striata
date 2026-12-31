/** The picture of a moment, in one of the two forms. */
import { cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix } from "../../../math/motion";
import { linesTo, numberAt } from "../../../math/pages/parts";
import { HALF_WORD, noteLines, piece } from "../../../math/parts";
import { ADDRESS_IDS, COUNT_IDS, LOST, type Look, NOTE_IDS, NOTES, WAYS } from "./film";
import type { Form, LinesForm } from "./form";
import type { Tone } from "./tones";
import {
  APART,
  CLOCK,
  DIGITS,
  digitOf,
  entriesOf,
  nameOf,
  PAGES,
  partOf,
  type World,
} from "./world";

type Text = Label<Tone>;

/** The light of an entry with a frame. The empty entries have none. */
const FULL = 0.3;

/** The programs that the picture shows. While one goes and the other comes, both have a share. */
export interface Moment {
  readonly look: Look;
  readonly worlds: readonly { readonly world: World; readonly share: number }[];
  /** The page that the person has given to the clock. null: none. */
  readonly page: number | null;
}

const ALL = Array.from({ length: PAGES }, (_, page) => page);
const TEN = Array.from({ length: DIGITS }, (_, digit) => digit);

/** The places of the entries, while the table is one piece, cut, or beside its directory. */
function placesOf(form: Form, look: Look) {
  const left = mix(form.grid.alone, form.grid.beside, look.directory);
  const row = mix(form.row.whole, form.row.cut, look.cut);
  const width = form.grid.step - form.gap;
  return {
    left,
    row,
    width,
    x: (digit: number): number => left + digit * form.grid.step + width / 2,
    y: (part: number): number => form.top + part * row + form.height / 2,
  };
}
/** An entry, a page, or an empty place. An entry without strength is not made: there can be hundreds. */
function boxOf(
  { height, radius }: Form,
  key: string,
  at: Place,
  width: number,
  tone: Tone,
  light: number,
  strength: number,
): readonly Surface<Tone>[] {
  return strength > 0
    ? [
        {
          ...{ key, tone, light, strength },
          outline: piece(at[0] - width / 2, at[0] + width / 2, at[1], height, radius),
        },
      ]
    : [];
}

/** How much of a part of the table is kept: a sum over the programs. */
const keptOf = ({ worlds }: Moment, part: number): number =>
  worlds.reduce((sum, { world, share }) => sum + (world.parts.has(part) ? share : 0), 0);

/** The pages, and the entries in their places. */
function gridPart(form: Form, moment: Moment) {
  const { look, worlds } = moment;
  const places = placesOf(form, look);
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const box = (key: string, at: Place, tone: Tone, light: number, strength: number) =>
    boxOf(form, key, at, places.width, tone, light, strength);
  const number = (key: string, at: Place, words: string, light: number, strength: number) =>
    numberAt<Tone>(key, at, words, inkOn(light), form.size, strength);

  for (const page of ALL) {
    const [part, digit] = [partOf(page), digitOf(page)];
    const at: Place = [places.x(digit), places.y(part)];
    surfaces.push(...box(`place ${page}`, at, "empty", 0, 1));
    const users = worlds.filter(({ world }) => world.frames.has(page));
    const used = users.reduce((sum, { share }) => sum + share, 0);
    const kept = look.table * Math.max(look.all, keptOf(moment, part));

    // An empty entry goes with its part, or when only the full ones stay.
    surfaces.push(...box(`entry ${page}`, at, "table", 0, kept * look.empty * (1 - used)));

    for (const { world, share } of users) {
      const frame = world.frames.get(page) ?? 0;
      const rank = [...world.frames.keys()].indexOf(page);
      const near: Place = [
        mix(at[0], places.x(rank), look.close),
        mix(at[1], places.y(0), look.close),
      ];
      const own = page === moment.page || (page === LOST && Math.max(look.second, look.wrong) > 0);
      const bright = page === moment.page ? 1 : Math.max(look.second, look.wrong);
      const light = own ? mix(FULL, 1, bright) : FULL;
      surfaces.push(...box(`full ${page}`, near, "table", light, kept * share));
      labels.push(
        number(`full ${page}`, near, `${frame}`, light, afterOther(look.table) * afterOther(share)),
      );
    }
    // The pages show before the table comes.
    const shown = CLOCK.frames.has(page) ? 1 - look.table : 0;
    surfaces.push(...box(`page ${page}`, at, "page", look.used, shown));
    labels.push(number(`page ${page}`, at, nameOf(page), look.used, afterOther(shown)));
  }
  return { surfaces, labels };
}

/** The place of page 98 in the table. The processor looks there in vain if the empty entries are gone. */
function lostPart(form: Form, { look }: Moment): Line<Tone> {
  const { x, y, width } = placesOf(form, look);
  const middle = x(digitOf(LOST));
  const [left, right] = [middle - width / 2, middle + width / 2];
  const ring = piece(left, right, y(partOf(LOST)), form.height, form.radius);
  return {
    key: "lost",
    points: [...ring, ...ring.slice(0, 2)],
    width: 0.6,
    tone: "page",
    strength: look.lost,
  };
}

/** The digits of a page: the first one at the left of its row, and the second one above its column. */
function headPart(form: Form, { look }: Moment): readonly Text[] {
  const places = placesOf(form, look);
  const { head, directory } = form;
  const { found, none } = WAYS;
  const tone = (light: number): Paint<Tone> => ({ from: "text", to: "page", k: light });
  const first = (digit: number): number =>
    digit === found.part
      ? Math.max(look.first.found, look.lost)
      : digit === none.part
        ? look.first.none
        : 0;
  return TEN.flatMap((digit) => [
    typeset<Tone>(
      `first ${digit}`,
      [directory.left - head.side, places.y(digit) + HALF_WORD * head.size],
      `${digit}`,
      tone(first(digit)),
      "note",
      { anchor: "end", size: head.size },
    ),
    typeset<Tone>(
      `second ${digit}`,
      [places.x(digit), form.top - head.up],
      `${digit}`,
      tone(digit === found.digit ? Math.max(look.second, look.lost) : 0),
      "note",
      { size: head.size },
    ),
  ]);
}

/** The directory, with a line from each entry to its part. */
function directoryPart(form: Form, moment: Moment) {
  const { look, worlds } = moment;
  const places = placesOf(form, look);
  const { directory, tag, head } = form;
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const lines: Line<Tone>[] = [];
  const middle = directory.left + directory.width / 2;
  const { found, none } = WAYS;
  // The entries go to the side first. Then the directory comes.
  const shown = afterOther(look.directory);
  const isNew = (part: number): boolean =>
    moment.page !== null && partOf(moment.page) === part && !CLOCK.parts.has(part);
  for (const part of TEN) {
    const y = places.y(part);
    const kept = keptOf(moment, part);
    const asked = part === found.part ? look.first.found : part === none.part ? look.first.none : 0;
    const light = isNew(part) ? 1 : mix(FULL * kept, 1, asked);
    const key = `directory ${part}`;
    const frame = worlds.flatMap(({ world }) => world.parts.get(part) ?? []).at(0);
    surfaces.push(...boxOf(form, key, [middle, y], directory.width, "table", light, shown));
    labels.push(
      typeset<Tone>(
        `${key} none`,
        [middle, y + HALF_WORD * form.none],
        "none",
        inkOn(light),
        "note",
        { size: form.none, strength: shown * afterOther(look.none * (1 - kept)) },
      ),
    );
    if (frame !== undefined) {
      const strength = afterOther(kept);
      const from: Place = [directory.left + directory.width, y];
      const way = part === found.part ? look.way : 0;
      labels.push(
        numberAt<Tone>(key, [middle, y], `${frame}`, inkOn(light), form.size, shown * strength),
        typeset<Tone>(
          `part ${part}`,
          [places.left - head.side, y + HALF_WORD * head.size],
          `${frame}`,
          "text",
          "note",
          { anchor: "end", size: head.size, strength: look.joined * strength },
        ),
      );
      lines.push(
        ...linesTo<Tone>(
          `to part ${part}`,
          from,
          [places.left - tag, y],
          { quiet: "muted", tone: "table" },
          { strength: look.joined * strength, way, light: look.first.found },
        ),
      );
    }
  }
  return { surfaces, labels, lines };
}

/** The names above the pages or the entries, and above the directory. */
function namePart(form: Form, { look }: Moment): readonly Text[] {
  const { name, half, top } = form;
  const text = (key: string, x: number, words: string, strength: number): Text =>
    typeset<Tone>(key, [x, top - name.up], words, "text", "name", {
      anchor: "start",
      size: name.size,
      strength: afterOther(strength),
    });
  return [
    text("name pages", -half, "pages of the program clock", 1 - look.table),
    text("name table", -half, "table of the clock", Math.min(look.table, 1 - look.directory)),
    text("name directory", -half, "directory", look.directory),
    text("name parts", name.parts, "parts of the table", look.directory),
  ];
}

const nameText = ({ name }: LinesForm, form: Form, words: string, strength: number): Text =>
  typeset<Tone>(words, name, words, "text", "name", {
    anchor: "start",
    size: form.name.size,
    strength,
  });

/** The address that the clock reads, and its place in the memory. */
function addressPart(form: Form, { look }: Moment): readonly Text[] {
  const { address } = form;
  const line = (
    key: string,
    n: number,
    text: Parameters<typeof typeset<Tone>>[2],
    note: string | null,
    strength: number,
  ): readonly Text[] => {
    const y = address.y + n * address.step;
    return [
      typeset<Tone>(key, [address.number, y], text, "text", "title", {
        anchor: "start",
        size: address.size,
        strength,
      }),
      ...(note === null
        ? []
        : [
            typeset<Tone>(`${key} note`, [address.words, y], note, "text", "note", {
              anchor: "start",
              size: address.note,
              strength,
            }),
          ]),
    ];
  };
  // One address comes while the other one goes, and the name stays.
  const shown = look.address.found + look.address.none;
  return [
    nameText(address, form, "address", afterOther(shown)),
    ...ADDRESS_IDS.flatMap((id) => {
      const { address: number, place } = WAYS[id];
      const [first = "", second = "", ...rest] = `${number}`;
      const lit = (k: number): Paint<Tone> => ({ from: "text", to: "page", k });
      const digits = [
        { text: first, tone: lit(look.first[id]) },
        { text: second, tone: lit(id === "found" ? look.second : 0) },
        { text: rest.join(""), tone: "text" as const },
      ];
      const strength = afterOther(look.address[id]);
      return [
        ...line(`address ${id}`, 0, digits, "in the clock", strength),
        ...(place === null
          ? line("stopped", 1, "stopped", null, strength * afterOther(look.stopped))
          : line("place", 1, `${place}`, "in the memory", strength * afterOther(look.place))),
      ];
    }),
  ];
}

/** How many entries each table has. */
function countPart(form: Form, { look, worlds }: Moment): readonly Text[] {
  const { entries } = form;
  const own = worlds.find(({ world }) => world !== APART)?.world ?? CLOCK;
  const count = { whole: PAGES, parts: entriesOf(own), apart: entriesOf(APART) };
  const words = {
    whole: "in one table",
    parts: `with ${own.parts.size} parts`,
    apart: `with ${APART.parts.size} parts`,
  };
  const shown = Math.max(...COUNT_IDS.map((id) => look.counts[id]));
  return [
    nameText(entries, form, "entries", afterOther(shown)),
    ...COUNT_IDS.flatMap((id, n) => {
      const y = entries.y + n * entries.step;
      const strength = afterOther(look.counts[id]);
      const tone: Paint<Tone> = { from: "text", to: "answer", k: look.result[id] };
      return [
        typeset<Tone>(`count ${id}`, [entries.number, y], `${count[id]}`, tone, "title", {
          anchor: "end",
          size: entries.size,
          strength,
        }),
        typeset<Tone>(`count ${id} words`, [entries.words, y], words[id], "text", "note", {
          anchor: "start",
          size: entries.note,
          strength,
        }),
      ];
    }),
  ];
}

/** In the last step, each page is an area for a click. */
function areasOf(form: Form, { look, page: own }: Moment): readonly Area[] {
  if (look.own < 1) {
    return [];
  }
  const places = placesOf(form, look);
  return ALL.map((page): Area => {
    const digit = digitOf(page);
    return {
      key: `page ${nameOf(page)}`,
      corners: cornersOf(
        [places.x(digit) - places.width / 2, places.y(partOf(page)) - places.row / 2],
        [form.grid.step, places.row],
      ),
      label: CLOCK.frames.has(page)
        ? `Page ${nameOf(page)}: the clock has it`
        : `Give the clock page ${nameOf(page)}`,
      pressed: page === own,
      tabStop: TAB_STOPS.has(page),
      set: { page: page + 1 },
    };
  });
}
/**
 * The Tab key stops at one page in each part that the clock does not use, and at one page that it uses.
 * In part 4, it is the page of the note.
 */
const TAB_STOPS: ReadonlySet<number> = new Set([
  ...TEN.map((part) => (part === WAYS.none.part ? WAYS.none.page : part * DIGITS + DIGITS / 2)),
  LOST,
]);

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const grid = gridPart(form, moment);
  const directory = directoryPart(form, moment);
  return {
    boxes: [],
    surfaces: visible([...grid.surfaces, ...directory.surfaces]),
    lines: visible([...directory.lines, lostPart(form, moment)]),
    dots: [],
    labels: visible([
      ...grid.labels,
      ...headPart(form, moment),
      ...directory.labels,
      ...namePart(form, moment),
      ...addressPart(form, moment),
      ...countPart(form, moment),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(moment.look.notes[id])),
      ),
    ]),
    areas: areasOf(form, moment),
  };
}
