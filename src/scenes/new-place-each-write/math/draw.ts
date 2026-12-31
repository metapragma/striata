/** The picture of a shot, in one of the two forms. */
import { boxAt, cornersOf, wire } from "../../../math/cards";
import { count } from "../../../math/disk/bill";
import {
  type Area,
  between,
  type Drawing,
  inkOn,
  type Label,
  type Paint,
  type Place,
  type Plate,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, within } from "../../../math/motion";
import { areaOf, noteLines, pillsOf } from "../../../math/parts";
import { numberNow } from "../../../math/recovery/parts";
import { NOTE_IDS, NOTES, type Shot } from "./film";
import { copyOf, cornerOf, type Form, type Size } from "./form";
import {
  ADDRESSES,
  type Address,
  AGAIN,
  ALL_PAGES,
  costsOf,
  entryOf,
  FIRST_BLOCK,
  IN_BLOCK,
  type Log,
  NEW_PAGE,
  newestAt,
  OLD_PAGE,
  OWN_PAGES,
  PAGES,
  START,
  type Way,
  wordOf,
} from "./log";
import type { Tone } from "./tones";

export interface Moment {
  readonly shot: Shot;
  /** The writes of the story or of the person, and how many of them are done. */
  readonly log: Log;
}

/** A new start: the person has written nothing yet. */
const NO_CHOICE = Object.fromEntries(OWN_PAGES.map((page) => [page, 0]));

/** The names of the two rows of costs. */
const WAYS: Readonly<Record<Way, string>> = {
  place: "Changed in its place",
  new: "In a new page",
};

interface Parts {
  /** A dark ground below a word that is on its way. It makes an edge between this word and the words below. */
  readonly plates: readonly Plate[];
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}
const NOTHING: Parts = { plates: [], surfaces: [], labels: [] };
const together = (parts: readonly Parts[]): Parts => {
  const clear = parts.filter(({ surfaces }) => visible(surfaces).length > 0);
  return {
    plates: clear.flatMap(({ plates }) => plates),
    surfaces: clear.flatMap(({ surfaces }) => surfaces),
    labels: visible(clear.flatMap(({ labels }) => labels)),
  };
};

/** How a word shows: `light` is 0 for an old word, and `words` is how well its text shows. */
interface Look {
  readonly light?: number;
  readonly strength?: number;
  readonly words?: number;
  readonly tone?: "word" | "answer";
  /** 1: the scene talks about the address, so the word is quiet. */
  readonly letter?: number;
}

/** A word with its address, in a page or on its way. */
function tile(
  form: Form,
  key: string,
  at: Place,
  [address, word]: readonly [address: Address, word: string],
  { light = 1, strength = 1, words = 1, tone = "word", letter = 0 }: Look = {},
): Parts {
  const { size, letter: small, word: large } = form.page;
  const ink = inkOn(light);
  const quiet: Paint<Tone> = ink === "text" ? { from: ink, to: "muted", k: letter } : ink;
  const { around: out } = form;
  return {
    // While the word is still coming softly, the ground must not hide what is below it.
    plates:
      strength === 1
        ? [
            {
              key: `plate ${key}`,
              corners: cornersOf(shifted(at, -out, -out), [size[0] + 2 * out, size[1] + 2 * out]),
            },
          ]
        : [],
    surfaces: [boxAt<Tone>(key, at, size, form.radius, tone, { light, strength })],
    labels: [
      typeset<Tone>(`${key} address`, shifted(at, ...small.at), address, ink, "value", {
        size: small.size,
        anchor: "start",
        strength,
      }),
      typeset<Tone>(`${key} word`, shifted(at, ...large.at), word, quiet, "value", {
        size: large.size,
        strength: strength * words,
      }),
    ],
  };
}

/** The word of page 3, which changes in its place: the old one goes, and then the new one comes. */
const turnOf = (k: number): readonly [page: number, words: number] => [
  k > 0.5 ? START.length + 1 : OLD_PAGE,
  Math.abs(2 * k - 1),
];

/** The words that are in a page, and the copies of the first block: they rest in the memory, or are on their way. */
function wordsOf(form: Form, { shot, log }: Moment) {
  const { lost, scanned, letters, saved, joined, emptied, back, inPlace } = shot;
  const { written } = shot;
  // A word gets old when the new one arrives in its page.
  const arrived = Math.floor(written) + within(written % 1, 0.85, 1);
  const look = (page: number) => ({
    light: mix(newestAt(log, page, arrived), newestAt(log, page, scanned), lost),
    letter: letters,
  });
  const pages = log.flatMap((address, i) => {
    const page = i + 1;
    // The last word is on its way. It is not in its page yet.
    if (written < page) {
      return [];
    }
    const [from, words] = page === OLD_PAGE ? turnOf(back > 0 ? 1 : inPlace) : [page, 1];
    const strength = page > IN_BLOCK ? 1 : returned(back, page) === 1 ? 1 : 1 - emptied;
    return [
      tile(form, `page ${page}`, cornerOf(form, page), [address, wordOf(from)], {
        ...look(page),
        strength: strength * shot.words,
        words,
      }),
    ];
  });
  const copies = FIRST_BLOCK.flatMap((page) => {
    const [up, down] = [smooth(saved), smooth(returned(back, page))];
    const address = log[page - 1];
    if (up === 0 || down === 1 || address === undefined) {
      return [];
    }
    const isNew = page === OLD_PAGE && joined === 1;
    const high = up * (1 - down);
    const at = between(cornerOf(form, page), copyOf(form, page), high);
    const parts = tile(
      form,
      `copy ${page}`,
      at,
      [address, wordOf(isNew ? START.length + 1 : page)],
      {
        // The new word lies down on the old copy.
        words: page === OLD_PAGE && joined < 1 ? 1 - smooth(within(joined, 0.3, 0.6)) : 1,
      },
    );
    return [{ rests: high === 1, parts }];
  });
  return {
    still: [...pages, ...copies.flatMap(({ rests, parts }) => (rests ? [parts] : []))],
    moving: copies.flatMap(({ rests, parts }) => (rests ? [] : [parts])),
  };
}

/** The block goes to the memory as one part. Its pages come back one after the other. */
const returned = (back: number, page: number): number => within(back * IN_BLOCK, page - 1, page);

/** The new word that comes from the program: it waits there, and then it goes to its page. */
function nextOf(form: Form, { shot, log }: Moment): Parts {
  const { written, tries, joined } = shot;
  const page = Math.floor(written) + 1;
  const u = written - Math.floor(written);
  const address = log[page - 1];
  if (u === 0 || address === undefined || joined === 1) {
    return NOTHING;
  }
  const way = smooth(within(u, 0.25, 1));
  const target =
    joined > 0
      ? between(form.program, copyOf(form, OLD_PAGE), smooth(joined))
      : tries > 0
        ? between(form.program, shifted(cornerOf(form, OLD_PAGE), ...form.before), tries)
        : between(form.program, cornerOf(form, page), way);
  return tile(form, "next", target, [address, wordOf(page)], { strength: within(u, 0, 0.2) });
}

/** The address that the program asks for. It goes away when the word comes. */
function questionOf(form: Form, { asks, read }: Shot): Label<Tone> {
  const { at, size } = form.question;
  return typeset<Tone>("asks", shifted(form.program, ...at), `${AGAIN}?`, "text", "value", {
    size,
    strength: asks * (1 - smooth(within(read, 0.5, 0.8))),
  });
}

/** The newest word of the address goes back to the program. */
function answerOf(form: Form, { asks, read }: Shot): Parts {
  const at = between(cornerOf(form, NEW_PAGE), form.program, smooth(within(read, 0.1, 1)));
  return tile(form, "read", at, [AGAIN, wordOf(NEW_PAGE)], {
    tone: "answer",
    strength: asks * within(read, 0, 0.1),
  });
}

/** The dark places: the memory and each page. The pages of a block are close together. */
function groundsOf(form: Form, { memory, frame }: Shot): readonly Surface<Tone>[] {
  const { around, page, radius, flash } = form;
  const ground = (
    key: string,
    [x, y]: Place,
    [width, height]: Size,
    out: number,
    tone: Tone,
    strength: number,
  ): Surface<Tone> =>
    boxAt<Tone>(key, [x - out, y - out], [width + 2 * out, height + 2 * out], radius, tone, {
      strength,
    });
  const inBlock = IN_BLOCK - 1;
  const block: Size = [
    page.size[0] + inBlock * flash.step[0],
    page.size[1] + inBlock * flash.step[1],
  ];
  return [
    ground("memory", form.memory.at, form.memory.size, around, "empty", memory),
    ground("frame", cornerOf(form, 1), block, 3 * around, "button", frame),
    ...ALL_PAGES.map((n) => ground(`place ${n}`, cornerOf(form, n), page.size, 0, "empty", 1)),
  ];
}

/** One entry for each address, with a line to its page. */
function mapOf(form: Form, { shot, log }: Moment, address: Address) {
  const { entry, wire: ends } = form;
  const i = ADDRESSES.indexOf(address);
  const at = shifted(entry.at, i * entry.step[0], i * entry.step[1]);
  const { from, to, k, there } = entryOf(log, address, shot.mapped);
  const strength = shot.map * there;
  const light = shot.about[address];
  const [number, shows] = numberNow({ from, to, k });
  const ink = inkOn(light);
  const end = between(cornerOf(form, from), cornerOf(form, to), smooth(k));
  const line = wire<Tone>(
    `line ${address}`,
    shifted(at, ...ends.from),
    shifted(end, ...ends.to),
    { part: 1, strength: strength * (0.45 + 0.55 * light) },
    "text",
    { leaves: ends.leaves },
  );
  return {
    strength,
    line: line.line,
    dots: line.dots,
    corner: at,
    surfaces: [
      boxAt<Tone>(`entry ${address}`, at, entry.size, form.radius, "map", { light, strength }),
    ],
    labels: [
      typeset<Tone>(
        `entry ${address} address`,
        shifted(at, ...entry.letter.at),
        address,
        ink,
        "value",
        { size: entry.letter.size, anchor: "start", strength },
      ),
      typeset<Tone>(
        `entry ${address} page`,
        shifted(at, ...entry.number.at),
        `${number}`,
        ink,
        "value",
        { size: entry.number.size, anchor: "end", strength: strength * shows },
      ),
    ],
  };
}

/** What the writes cost, in one row for each way. */
function costRow(form: Form, way: Way, times: number, strength: number): readonly Label<Tone>[] {
  const { at, pages, blocks, number, word } = form.costs;
  const row = at[way];
  // The number of writes changes only while no cost shows.
  const costs = costsOf(Math.round(times))[way];
  const cost = (key: "pages" | "blocks", place: Place, one: string, done: string) => {
    const n = costs[key];
    const words = count(n, one).replace(/^\d+ /, "");
    const spot = shifted(row, ...place);
    return [
      typeset<Tone>(`cost ${way} ${key}`, spot, `${n}`, "text", "value", {
        size: number,
        anchor: "end",
        strength,
      }),
      typeset<Tone>(
        `cost ${way} ${key} words`,
        shifted(spot, 1.4, 0),
        `${words} ${done}`,
        "muted",
        "note",
        { size: word, anchor: "start", strength },
      ),
    ];
  };
  return [
    typeset<Tone>(`cost ${way}`, row, WAYS[way], "text", "note", {
      size: word,
      anchor: "start",
      strength,
    }),
    ...cost("pages", pages, "page", "written"),
    ...cost("blocks", blocks, "block", "emptied"),
  ];
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot, log } = moment;
  const { names } = form;
  const free = shot.free === 1;
  const grounds = groundsOf(form, shot);
  const map = ADDRESSES.map((address) => mapOf(form, moment, address));
  const all = wordsOf(form, moment);
  const words = together(all.still);
  const moving = together([...all.moving, nextOf(form, moment), answerOf(form, shot)]);
  const isFull = log.length === PAGES;
  const pills = pillsOf<Tone>(
    form.pill,
    "again",
    ["Start again"],
    free && log.length > START.length ? 1 : 0,
    { on: "dark", off: "text" },
  );
  const named = (
    key: "program" | "memory" | "flash" | "map" | "page",
    strength: number,
    anchor: "start" | "end" = "start",
  ): Label<Tone> =>
    typeset<Tone>(`name ${key}`, names[key], key, "muted", "note", {
      size: names.size,
      anchor,
      strength,
    });

  return {
    boxes: [],
    surfaces: visible([
      ...grounds,
      ...map.flatMap(({ surfaces }) => surfaces),
      ...words.surfaces,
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
    lines: visible(map.map(({ line }) => line)),
    dots: visible(map.flatMap(({ dots }) => dots)),
    labels: visible([
      named("program", 1),
      named("memory", shot.memory),
      named("flash", 1),
      named("map", Math.max(...map.map(({ strength }) => strength)), "end"),
      named("page", 1, names.ends),
      questionOf(form, shot),
      ...ALL_PAGES.map((page) =>
        typeset<Tone>(
          `number ${page}`,
          shifted(cornerOf(form, page), ...form.number.at),
          `${page}`,
          "muted",
          "note",
          { size: form.number.size, anchor: form.number.anchor },
        ),
      ),
      ...map.flatMap(({ labels }) => labels),
      ...words.labels,
      ...costRow(form, "place", shot.times, afterOther(shot.placeCost)),
      ...costRow(form, "new", shot.times, afterOther(shot.newCost)),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(shot.notes[id])),
      ),
    ]),
    areas: [
      ...(shot.ask === 1 ? ALL_PAGES.map((page) => pageArea(form, page, { page })) : []),
      ...(free && !isFull
        ? ADDRESSES.map(
            (address, i): Area => ({
              key: `write ${address}`,
              corners: cornersOf(map[i]?.corner ?? [0, 0], form.entry.size),
              label: `Write ${address} again`,
              tabStop: true,
              set: { [`page${log.length + 1}`]: i + 1 },
            }),
          )
        : []),
      ...pills
        .filter(({ strength }) => strength === 1)
        .map((pill): Area => ({ ...areaOf(pill, NO_CHOICE), startsAgain: true })),
    ],
    moving: { lines: [], ...moving },
  };
}

/** The place for a click on a page, which answers the question. */
const pageArea = (form: Form, page: number, set: Area["set"]): Area => ({
  key: `page ${page}`,
  corners: cornersOf(cornerOf(form, page), form.page.size),
  label: `Page ${page}`,
  tabStop: true,
  set,
});
