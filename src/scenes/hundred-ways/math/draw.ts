/** The picture of a moment, in one of the two forms. */

import { cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  edgesOf,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { clamp, mix, smooth, unit, within } from "../../../math/motion";
import { HALF, piece } from "../../../math/parts";
import {
  FULL_WAY,
  MILLION_WAY,
  NOTE_IDS,
  NOTES,
  type Shot,
  SIGNS,
  TENTH,
  TENTHS,
  timeOf,
  WAYS,
  wayIn,
  words,
} from "./film";
import type { Form, RowForm } from "./form";
import type { Tone } from "./tones";
import { askedOn, type Page } from "./tree";

type Text = Label<Tone>;
type Range = readonly [from: number, to: number];

/** What the person has selected in the last step. */
export interface Own {
  readonly keys: number;
  /** The signs that fit on a page. */
  readonly signs: number;
  /** The tenth of all keys with the key. */
  readonly tenth: number;
}

export interface Moment {
  readonly shot: Shot;
  readonly own: Own;
}

/** The parts of the time of a question: its row falls to its place, its sign comes, and one half gets bright. */
const FALLS: Range = [0, 0.45];
const SIGN: Range = [0.45, 0.65];
const BRIGHT: Range = [0.65, 1];
/** The parts of a motion in which a part changes that another part covers, so that nobody sees it. */
const COVERED: Range = [0.8, 0.9];
const HIDDEN: Range = [0.9, 1];

const part = (progress: number, [from, to]: Range): number => smooth(within(progress, from, to));
const between = ([a, b]: Range, [c, d]: Range, k: number): Range => [mix(a, c, k), mix(b, d, k)];

/** A row of the picture, from its upper edge. */
interface Row {
  readonly top: number;
  readonly height: number;
}
const bottomOf = ({ top, height }: Row): number => top + height;
const rowBetween = (a: Row, b: Row, k: number): Row => ({
  top: mix(a.top, b.top, k),
  height: mix(a.height, b.height, k),
});

/** A text that can change: the first one goes, and then the other one comes. */
interface Words {
  readonly text: string;
  readonly strength: number;
}

/** The signs of a page, or on the last page the edges of its keys. */
interface Cuts {
  readonly parts: number;
  readonly last: boolean;
  readonly strength: number;
}

/** A page of the picture: the keys that are left, and the part of them with our key. */
interface Shown {
  readonly key: string;
  readonly strength: number;
  /** The keys that are left when the search comes to this page. */
  readonly rest: Row & {
    readonly x: Range;
    readonly light: number;
    readonly strength: number;
  };
  /** The part with the key, after the last question on this page. */
  readonly chosen: Row & {
    readonly x: Range;
    readonly light: number;
    readonly strength: number;
  };
  /** The way from the chosen part of the page above. */
  readonly opened: number;
  readonly cuts: readonly Cuts[];
  /** 1: one ground for the whole page. */
  readonly ground: number;
  /** 1: the page has a frame, because the scene talks about it. */
  readonly framed: number;
  readonly keys: readonly Words[];
  readonly level: readonly Words[];
}

/** The name of a page on the way: 0 is the page with the keys, also if the tree gets a new top. */
const nameOf = (way: readonly Page[], i: number): string => `${way.length - 1 - i}`;

/** The search that the picture shows: the way of the film, or in the last step the way of the person. */
interface Search {
  readonly way: readonly Page[];
  readonly asked: number;
  readonly merged: number;
  readonly folded: number;
}
function searchOf({ shot, own }: Moment): Search {
  if (shot.own === 0) {
    return { way: FULL_WAY, asked: shot.asked, merged: shot.merged, folded: shot.folded };
  }
  const way = wayOf(own);
  return { way, asked: askedOn(way), merged: 1, folded: 1 };
}

/** The pages that the person reads for the key. */
export const wayOf = ({ keys, signs, tenth }: Own): readonly Page[] => wayIn(tenth, keys, signs);

/** The rows of the questions: for each page a list of rows. */
function rowsOf(
  form: Form,
  way: readonly Page[],
  { most, full, between: gap }: RowForm,
): readonly (readonly Row[])[] {
  const room = form.bottom - form.top;
  const each = Math.min(most, (room - (way.length - 1) * gap) / askedOn(way));
  const height = each * full;
  let top = form.top + (room - askedOn(way) * each - (way.length - 1) * gap) / 2;
  return way.map(({ questions }) => {
    const rows = questions.map((_, i): Row => ({ top: top + i * each, height }));
    top += questions.length * each + gap;
    return rows;
  });
}

/** One row for each page. */
function bandsOf(form: Form, pages: number): readonly Row[] {
  const { most, between: gap, least } = form.bands;
  const room = form.bottom - form.top;
  const height = Math.min(
    most,
    room / (pages + (pages - 1) * gap),
    (room - (pages - 1) * least) / pages,
  );
  const step = height + Math.max(gap * height, least);
  // A small number of pages is in the middle of the area.
  const first = form.top + (room - height - (pages - 1) * step) / 2;
  return Array.from({ length: pages }, (_, i) => ({ top: first + i * step, height }));
}

function placesOf(form: Form, { way, merged, folded }: Search, { near }: Shot) {
  const bands = bandsOf(form, way.length);
  const [alone, together] = [rowsOf(form, way, form.alone), rowsOf(form, way, form.together)];
  return (page: number, question: number): Row => {
    const [one, all] = [alone[page]?.[question], together[page]?.[question]];
    const row = rowBetween(
      rowBetween(one ?? form.near, all ?? form.near, merged),
      bands[page] ?? form.near,
      folded,
    );
    return page === 0 && question === 0 ? rowBetween(row, form.near, near) : row;
  };
}
/** The place of a part from left to right. */
const across = (form: Form, parts: number, at: number): number =>
  mix(-form.row, form.row, at / parts);
const partsOf = (form: Form, parts: number, [from, to]: Range): Range => [
  across(form, parts, from),
  across(form, parts, to),
];

/** 1: the part with the key is quiet on this page, because the scene talks about another page. */
const quietOf = ({ at }: Shot): Shot["at"] => ({
  first: Math.max(at.middle, at.last),
  middle: Math.max(at.first, at.last),
  last: Math.max(at.first, at.middle),
});

/** The pages while the search asks its questions, and after that. */
function searched(form: Form, moment: Moment): readonly Shown[] {
  const { shot } = moment;
  const search = searchOf(moment);
  const { way, asked, merged, folded } = search;
  const places = placesOf(form, search, shot);
  const quiet = quietOf(shot);
  let before = 0;
  return way.map((page, i) => {
    const { questions, parts, last } = page;
    const first = unit(asked - before);
    const end = unit(asked - before - questions.length + 1);
    before += questions.length;
    const falls = part(first, FALLS);
    const above = way[i - 1];
    const from =
      above === undefined
        ? null
        : {
            row: places(i - 1, above.questions.length - 1),
            x: partsOf(form, above.parts, [above.chosen, above.chosen + 1]),
          };
    const whole = partsOf(form, parts, [0, parts]);
    const own = places(i, 0);
    return {
      key: nameOf(way, i),
      strength: 1,
      rest: {
        ...(from === null ? own : rowBetween(from.row, own, falls)),
        x: from === null ? whole : between(from.x, whole, falls),
        light: from === null ? 0 : 1 - falls,
        strength: from === null ? 1 : part(first, [0, 0.1]),
      },
      chosen: {
        ...places(i, questions.length - 1),
        x: partsOf(form, parts, [page.chosen, page.chosen + 1]),
        light: 1 - quiet[i === 0 ? "first" : last ? "last" : "middle"],
        strength: part(end, BRIGHT),
      },
      opened: from === null ? 0 : falls,
      cuts: [{ parts, last, strength: part(folded, [0.5, 1]) }],
      ground: part(merged, COVERED),
      framed: last ? 0 : shot.framed,
      keys: [{ text: words(page.keys), strength: from === null ? 1 : shot.numbers }],
      level: [{ text: words(page.level), strength: shot.counts }],
    };
  });
}

/** The pages while the table grows from one tree to the next one. */
function growing(form: Form, { shot }: Moment): readonly Shown[] {
  const stage = Math.min(Math.floor(shot.grown), WAYS.length - 2);
  const k = shot.grown - stage;
  const [small, large] = [WAYS[stage] ?? [], WAYS[stage + 1] ?? []];
  const [now, then] = [bandsOf(form, small.length), bandsOf(form, large.length)];
  /** The new pages on top. */
  const added = large.length - small.length;
  return large.map((page, i) => {
    const to = then[i] ?? form.near;
    const old = small[i - added];
    const row = rowBetween(now[i - added] ?? to, to, k);
    const x = partsOf(form, page.parts, [page.chosen, page.chosen + 1]);
    const oldX = old && partsOf(form, old.parts, [old.chosen, old.chosen + 1]);
    const come = afterOther(k);
    const change = (was: string | undefined, is: string, strength = 1): readonly Words[] =>
      was === undefined || was === is
        ? [{ text: is, strength: strength * (was === undefined ? come : 1) }]
        : [
            { text: was, strength: strength * afterOther(1 - k) },
            { text: is, strength: strength * come },
          ];
    return {
      key: nameOf(large, i),
      strength: old === undefined ? come : 1,
      rest: { ...row, x: partsOf(form, 1, [0, 1]), light: 0, strength: 1 },
      chosen: { ...row, x: oldX === undefined ? x : between(oldX, x, k), light: 1, strength: 1 },
      opened: i === 0 ? 0 : i === added ? come : 1,
      cuts:
        old !== undefined && old.parts === page.parts
          ? [{ parts: page.parts, last: page.last, strength: 1 }]
          : [
              ...(old === undefined ? [] : [{ parts: old.parts, last: old.last, strength: 1 - k }]),
              { parts: page.parts, last: page.last, strength: k },
            ],
      ground: 1,
      framed: page.last ? 0 : shot.framed,
      keys: change(old && words(old.keys), words(page.keys)),
      level: change(old && words(old.level), words(page.level), shot.counts),
    };
  });
}

const box = ([left, right]: Range, { top, height }: Row, radius: number): readonly Place[] =>
  piece(left, right, top + height / 2, height, radius);

/** The ground of a page: a little larger than its rows. */
const groundOf = (form: Form, first: Row, last: Row): Row => ({
  top: first.top - form.margin,
  height: bottomOf(last) - first.top + 2 * form.margin,
});

/** The signs stand in the upper part of a page, so the parts stay visible below them. */
const SIGN_PART = 0.45;
/** The part of the width that many signs fill. So signs that are too thin to see are a weak band. */
const FILLED = 0.3;
/** Thin upright pieces between the parts of a page, as one surface. They hang on a line without height. */
function combOf(
  form: Form,
  { parts }: Cuts,
  [top, bottom]: Range,
  width: number,
): readonly Place[] {
  const half = Math.min(width, (FILLED * 2 * form.row) / parts) / 2;
  return Array.from({ length: parts - 1 }, (_, i) => across(form, parts, i + 1)).flatMap(
    (x): readonly Place[] => [
      [x - half, top],
      [x - half, bottom],
      [x + half, bottom],
      [x + half, top],
    ],
  );
}
/** Thinner parts than this are not visible one by one. */
const THINNEST = 0.6;

/** The parts of a page that lie below the rows of its questions, and above them. */
function drawPage(form: Form, page: Shown, above: Shown | undefined) {
  const { rest, chosen, strength } = page;
  const wide: Range = [-form.row - form.margin, form.row + form.margin];
  const ground = box(wide, groundOf(form, rest, chosen), 1.2);
  const radius = Math.min(0.8, rest.height / 3);
  const surface = (
    key: string,
    outline: readonly Place[],
    tone: Tone,
    light: number,
    own: number,
  ): Surface<Tone> => ({
    key: `${key} ${page.key}`,
    outline,
    tone,
    light,
    strength: own * strength,
  });

  const low = [
    surface("page", ground, "page", 0, page.ground),
    surface("frame", ground, "muted", 1, page.framed),
  ];
  if (above !== undefined) {
    // The part of the page above opens to the width of this page.
    const [from, to] = [bottomOf(above.chosen), Math.max(bottomOf(above.chosen), rest.top)];
    const [left, right] = above.chosen.x;
    low.push(
      surface(
        "opens",
        [
          [left, from],
          [right, from],
          [rest.x[1], to],
          [rest.x[0], to],
        ],
        "key",
        0,
        0.4 * page.opened,
      ),
    );
  }
  low.push(surface("rest", box(rest.x, rest, radius), "key", rest.light, rest.strength));

  const high: Surface<Tone>[] = [];
  for (const cuts of page.cuts) {
    const { top, height } = rest;
    const signs: Range = [top - 0.5 * form.margin, top + SIGN_PART * height];
    const thin = (2 * form.row) / cuts.parts < THINNEST;
    if (!thin) {
      const cut = combOf(form, cuts, [top - 0.02, top + height + 0.02], 0.5 * form.sign);
      high.push(surface(`cuts ${cuts.parts}`, cut, "page", 0, cuts.strength));
    }
    if (!cuts.last) {
      const outline = thin
        ? box(rest.x, { top: signs[0], height: signs[1] - signs[0] }, 0)
        : combOf(form, cuts, signs, form.sign);
      const strength = thin ? FILLED * cuts.strength : cuts.strength;
      high.push(surface(`signs ${cuts.parts}`, outline, "sign", 1, strength));
    }
  }
  high.push(surface("chosen", box(chosen.x, chosen, radius), "key", chosen.light, chosen.strength));
  return { low, high };
}

/** The rows of the questions, while they do not lie on each other. */
function drawQuestions(form: Form, moment: Moment) {
  const { shot } = moment;
  const search = searchOf(moment);
  const { way, asked, merged, folded } = search;
  const grounds: Surface<Tone>[] = [];
  const surfaces: Surface<Tone>[] = [];
  const lines: Line<Tone>[] = [];
  if (folded === 1) {
    return { grounds, surfaces, lines };
  }
  const places = placesOf(form, search, shot);
  const wide: Range = [-form.row - form.margin, form.row + form.margin];
  let before = 0;
  for (const [i, { questions, parts }] of way.entries()) {
    for (const [k, question] of questions.entries()) {
      const key = `${nameOf(way, i)}.${k}`;
      const now = unit(asked - before);
      const falls = before === 0 ? 1 : part(now, FALLS);
      before += 1;
      const row = places(i, k);
      const radius = Math.min(0.8, row.height / 3);
      const rowOf = (range: Range) => partsOf(form, parts, range);

      // The page of one question. When all questions of a level come to one page, the pages touch.
      const next = places(i, k === 0 ? 1 : k - 1);
      const space = questions.length === 1 ? 0 : Math.abs(next.top - row.top) - row.height;
      const edge = (outer: boolean): number =>
        mix(0.22 * space, outer ? form.margin : 0.55 * space, merged);
      const [up, down] = [edge(k === 0), edge(k === questions.length - 1)];
      grounds.push({
        key: `page ${key}`,
        outline: box(wide, { top: row.top - up, height: row.height + up + down }, radius),
        tone: "page",
        light: 0,
        strength: shot.paged * falls * (1 - part(merged, HIDDEN)),
      });

      if (k > 0) {
        const falling = rowBetween(places(i, k - 1), row, falls);
        surfaces.push({
          key: `rest ${key}`,
          outline: box(rowOf([question.from, question.to]), falling, radius),
          tone: "key",
          light: 1 - falls,
          strength: part(now, [0, 0.1]) * (1 - part(folded, HIDDEN)),
        });
      }
      if (k < questions.length - 1) {
        surfaces.push({
          key: `half ${key}`,
          outline: box(rowOf(question.left), row, radius),
          tone: "key",
          light: 1,
          strength: part(now, BRIGHT) * (1 - part(folded, [0, 0.6])),
        });
      }
      const at = across(form, parts, question.at);
      lines.push({
        key: `sign ${key}`,
        points: [
          [at, row.top - 0.3],
          [at, bottomOf(row) + 0.3],
        ],
        width: form.sign,
        tone: "sign",
        strength: part(now, SIGN) * (1 - part(folded, [0.5, 1])),
      });
    }
  }
  return { grounds, surfaces, lines };
}

/** The number of the keys when the search comes to a page, and the number of the pages on its level. */
function numbersOf(form: Form, { shot }: Moment, pages: readonly Shown[]): readonly Text[] {
  const beside = form.labels === "beside";
  const sides = [
    { name: "left", side: -1, anchor: "start", head: "keys to search", of: "keys" },
    { name: "level", side: 1, anchor: "end", head: "1 page of", of: "level" },
  ] as const;
  const middle = ({ top, height }: Row): number => top + height / 2;
  // A tree that grows can get a new first page. The names of the columns are above it before its
  // numbers come.
  const [now = form.near, old = now] = pages.map(({ rest }) => rest);
  const isNew = shot.own === 0 && shot.grown < 1 && shot.grown > 0;
  const headAt = isNew ? mix(middle(old), middle(now), part(shot.grown, [0, 0.5])) : middle(now);
  // If the scene talks about one page, only the keys that this page leaves are bright.
  const { first, middle: second } = quietOf(shot);
  const dims = [Math.max(first, second), first, second];
  const nameFor = (name: "left" | "level", text: string): string => {
    if (beside) {
      return text;
    }
    return name === "left"
      ? `${text} ${text === "1" ? "key" : "keys"}`
      : `1 of ${text} ${text === "1" ? "page" : "pages"}`;
  };
  return sides.flatMap(({ name, side, anchor, head, of }): readonly Text[] => {
    const x = side * form.half;
    const texts = pages.flatMap((page, i) =>
      page[of].map(({ text, strength }) => {
        const y = beside
          ? middle(page.rest) + HALF * form.number
          : page.rest.top - form.margin - 1.2;
        const tone: Paint<Tone> = { from: "text", to: "muted", k: dims[i] ?? 0 };
        return typeset<Tone>(
          `${name} ${page.key} ${text}`,
          [x, y],
          nameFor(name, text),
          tone,
          "value",
          {
            anchor,
            size: form.number,
            strength: page.strength * strength,
          },
        );
      }),
    );
    return beside
      ? [
          ...texts,
          typeset<Tone>(`${name} head`, [x, headAt - 4.8], head, "text", "note", {
            anchor,
            size: form.small,
            strength: name === "left" ? 1 : shot.counts,
          }),
        ]
      : texts;
  });
}

/** The name of the one key, below its place on the last page. It stays in the picture. */
function foundOf(form: Form, { shot }: Moment, last: Shown | undefined): readonly Text[] {
  if (last === undefined) {
    return [];
  }
  const { x, light, strength } = last.chosen;
  const y = bottomOf(last.chosen) + form.margin + form.found;
  const text = typeset<Tone>("found", [(x[0] + x[1]) / 2, y], "1 key", "text", "note", {
    size: form.small,
    strength: strength * light * shot.found,
  });
  const [left, right] = edgesOf(text);
  const half = (right - left) / 2;
  return [{ ...text, at: [clamp(text.at[0], half - form.half, form.half - half), text.at[1]] }];
}

/** How many pages are read, and how long it takes. */
function countsOf(form: Form, { shot, own }: Moment): readonly Text[] {
  const { y, size, time } = form.count;
  const counted = (
    key: string,
    pages: number,
    strength: number,
    tone: Paint<Tone> = "answer",
  ): readonly Text[] => {
    const number = typeset<Tone>(`${key} count`, [-form.half, y], `${pages}`, tone, "title", {
      anchor: "start",
      size,
      strength,
    });
    const right = edgesOf(number)[1] + 0.5 * form.small;
    /** The pages from the disk: all of them, or only the last one. */
    const from = (id: string, read: number, words: string, shows: number): readonly Text[] => [
      typeset<Tone>(`${key} unit${id}`, [right, y], words, "text", "note", {
        anchor: "start",
        size: form.small,
        strength: strength * shows,
      }),
      typeset<Tone>(`${key} time${id}`, [time.x, y], timeOf(read), "text", "title", {
        anchor: time.anchor,
        size,
        strength: strength * shows * smooth(shot.time),
      }),
    ];
    return [
      number,
      ...from("", pages, pages === 1 ? "page read" : "pages read", afterOther(1 - shot.memory)),
      ...from(" disk", 1, "pages, 1 from the disk", afterOther(shot.memory)),
    ];
  };
  // A page is read when its row is at its place.
  const asked = Math.max(1, Math.ceil(shot.asked - FALLS[1]));
  return [
    ...counted("each", asked, smooth(shot.read) * afterOther(1 - shot.merged), {
      from: "text",
      to: "answer",
      k: shot.time,
    }),
    // While the scene goes from page to page, the search has not read all of them.
    ...counted("first", 1, afterOther(shot.at.first), "text"),
    ...counted("middle", 2, afterOther(shot.at.middle), "text"),
    ...counted(
      "few",
      FULL_WAY.length,
      afterOther(shot.merged) *
        afterOther(1 - shot.grown) *
        afterOther(1 - Math.max(shot.at.first, shot.at.middle)),
    ),
    ...counted(
      "many",
      shot.own > 0 ? wayOf(own).length : MILLION_WAY.length,
      afterOther(shot.grown),
    ),
  ];
}

function notesOf(form: Form, { shot, own }: Moment): readonly Text[] {
  const long = shot.own > 0 && own.signs > SIGNS;
  return NOTE_IDS.map((id) => {
    const shows = long ? (id === "short" ? shot.own : 0) : shot.notes[id];
    return typeset<Tone>(`note ${id}`, [-form.half, form.note], NOTES[id], "text", "note", {
      anchor: "start",
      size: form.small,
      strength: afterOther(shows),
    });
  });
}

/** In the last step, a click in the top page takes a key in another tenth of the keys. */
function areasOf(form: Form, top: Shown | undefined, { shot, own }: Moment): readonly Area[] {
  if (shot.own === 0 || top === undefined) {
    return [];
  }
  const { top: up, height } = groundOf(form, top.rest, top.chosen);
  // The key of the film has a place only while another key is there: a click on it changes nothing
  // before. This place is the last one, so that the others keep their numbers.
  const others = Array.from({ length: TENTHS }, (_, tenth) => tenth).filter((k) => k !== TENTH);
  return [...others, ...(own.tenth === TENTH ? [] : [TENTH])].map((tenth) => {
    const [left, right] = partsOf(form, TENTHS, [tenth, tenth + 1]);
    return {
      key: `tenth ${tenth}`,
      corners: cornersOf([left, up], [right - left, height]),
      label: `Find a key in part ${tenth + 1} of ${TENTHS} of the keys`,
      pressed: own.tenth === tenth,
      tabStop: true,
      // A second click gives the key of the film back.
      set: { tenth: own.tenth === tenth ? TENTH : tenth },
    };
  });
}

export function draw(form: Form, moment: Moment): Drawing<Tone> {
  const { shot } = moment;
  const grows = shot.grown > 0 && shot.own === 0;
  const pages = grows ? growing(form, moment) : searched(form, moment);
  const drawn = pages.map((page, i) => drawPage(form, page, pages[i - 1]));
  const questions = drawQuestions(form, moment);
  return {
    boxes: [],
    surfaces: visible([
      ...questions.grounds,
      ...drawn.flatMap(({ low }) => low),
      ...questions.surfaces,
      ...drawn.flatMap(({ high }) => high),
    ]),
    lines: visible(questions.lines),
    dots: [],
    labels: visible([
      ...numbersOf(form, moment, pages),
      ...foundOf(form, moment, pages.at(-1)),
      ...countsOf(form, moment),
      ...notesOf(form, moment),
    ]),
    areas: areasOf(form, pages[0], moment),
  };
}
