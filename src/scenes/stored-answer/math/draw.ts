/** The picture of a moment, in one of the two forms. */
import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther, forAll, lit } from "../../../math/film";
import { notesAt } from "../../../math/lanes";
import { joined, type Layer } from "../../../math/layers";
import { mix, smooth, within } from "../../../math/motion";
import { inMiddle } from "../../../math/parts";
import {
  hasCopy,
  LINES,
  namesOf,
  READERS,
  tripsOf,
  tripsWith,
  turned,
  WISHES,
  type Wish,
  WRITERS,
} from "./feed";
import { NOTE_IDS, NOTES, POSTS, type Shot, TOTAL_IDS, TOTALS } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

const RADIUS = 0.8;
const PARTS = 32;
/** After this part of the way, a post comes into the place of its copy. */
const INTO = 0.85;

/** What the picture shows: a shot of the film, or in the last step the choice of the person. */
export function momentOf(shot: Shot, copies: number): Shot {
  if (shot.own < 1) {
    return shot;
  }
  const stored = lit(
    LINES,
    LINES.filter((line) => hasCopy(copies, line)),
  );
  return { ...shot, used: forAll(LINES, () => 1), pays: stored, kept: stored };
}

/** The ink on a surface on its way from quiet to bright. It changes fast, so it always stands out. */
const inkFrom = (light: number): Paint<Tone> => ({
  from: "text",
  to: "dark",
  k: within(light, 0.4, 0.6),
});

const between = ([a, b]: Place, [c, d]: Place, k: number): Place => [mix(a, c, k), mix(b, d, k)];
/** The middle of a box in its column. */
const heightOf = ({ boxes: { top, size, pitch } }: Form, i: number): number =>
  top + i * pitch + size[1] / 2;

/** How far the end of a line is above or below the middle of its box. All lines of a box share its height. */
function shiftOf({ post }: Form, line: number, end: keyof Wish): number {
  const same = LINES.filter((other) => WISHES[other]?.[end] === WISHES[line]?.[end]);
  return (same.indexOf(line) - (same.length - 1) / 2) * post.pitch;
}

/** The two ends of a line, and the place of the copy at its reader. */
function endsOf(form: Form, line: number) {
  const { boxes, post } = form;
  const { writer, reader } = WISHES[line] ?? { writer: 0, reader: 0 };
  const [width] = boxes.size;
  const from: Place = [
    boxes.writers + width,
    heightOf(form, writer) + shiftOf(form, line, "writer"),
  ];
  const to: Place = [boxes.readers, heightOf(form, reader) + shiftOf(form, line, "reader")];
  return { from, to, copy: [to[0] + post.room + post.size / 2, to[1]] as const };
}
/** The middle of the post in the box of a writer. */
const postOf = (form: Form, writer: number): Place => [
  form.boxes.writers + form.boxes.size[0] - form.post.room - form.post.size / 2,
  heightOf(form, writer),
];

/** The place of a number at the end of a line, as a part of the way. */
const endOf = ({ boxes, count }: Form): number =>
  count.width / (boxes.readers - boxes.writers - boxes.size[0]);
/** A place on a line. The two ends of the line are level, so a number can stand there. */
function placeOn(form: Form, line: number, k: number): Place {
  const { from, to } = endsOf(form, line);
  const end = endOf(form);
  return [mix(from[0], to[0], k), mix(from[1], to[1], smooth(within(k, end, 1 - end)))];
}
const wayOf = (form: Form, line: number, from = 0, to = 1): readonly Place[] =>
  Array.from({ length: PARTS + 1 }, (_, i) => placeOn(form, line, mix(from, to, i / PARTS)));
/** A post on its way: from the box of its writer, along the line, and into the place of the copy. */
const postAt = (form: Form, line: number, k: number): Place =>
  k < INTO
    ? placeOn(form, line, k / INTO)
    : between(endsOf(form, line).to, endsOf(form, line).copy, within(k, INTO, 1));

/** A post: a small square with its number. */
function drawPost(
  form: Form,
  key: string,
  [x, y]: Place,
  words: string,
  look: { readonly light: number; readonly strength: number; readonly words: number },
): { readonly surface: Surface<Tone>; readonly text: Label<Tone> } {
  const { size } = form.post;
  return {
    surface: boxAt<Tone>(key, [x - size / 2, y - size / 2], [size, size], RADIUS, "write", look),
    text: inMiddle<Tone>(key, [x, y], words, inkFrom(look.light), form.number, {
      strength: look.strength * look.words,
    }),
  };
}

/** The boxes of the writers, with the newest post of each one, and the boxes of the readers. */
function drawPersons(form: Form, shot: Shot): Layer<Tone> {
  const { boxes, words, post } = form;
  const rest = 1 - shot.day;
  const persons = [
    ...WRITERS.map(({ name, posts }, i) => ({
      name,
      left: boxes.writers,
      inside: words.room,
      row: i,
      tone: "write" as const,
      light: 0,
      now: "writes",
      work: `${posts} ${posts === 1 ? "post" : "posts"}${words.after}`,
    })),
    ...READERS.map(({ name, reads }, i) => ({
      name,
      left: boxes.readers,
      inside: post.room + post.size + words.room,
      row: i,
      tone: "read" as const,
      light: shot.opens[i] ?? 0,
      now: "reads",
      work: `${reads} ${reads === 1 ? "read" : "reads"}${words.after}`,
    })),
  ];
  const posts = WRITERS.flatMap(({ name, newest }, i) => {
    const fresh = i === POSTS ? shot.fresh : 0;
    const { surface, text } = drawPost(form, `post ${name}`, postOf(form, i), `${newest}`, {
      light: 1,
      strength: rest,
      words: afterOther(1 - fresh),
    });
    const next = inMiddle<Tone>(
      `next ${name}`,
      postOf(form, i),
      `${newest + 1}`,
      "dark",
      form.number,
      {
        strength: rest * afterOther(fresh),
      },
    );
    return [{ surface, labels: [text, next] }];
  });
  return {
    surfaces: [
      ...persons.map(({ name, left, row, tone, light }) =>
        boxAt<Tone>(name, [left, boxes.top + row * boxes.pitch], boxes.size, RADIUS, tone, {
          light,
        }),
      ),
      ...posts.map(({ surface }) => surface),
    ],
    lines: [],
    labels: [
      ...persons.flatMap(({ name, left, inside, row, light, now, work }) => {
        const [x, top] = [left + inside, boxes.top + row * boxes.pitch];
        const ink = inkFrom(light);
        const small = (key: string, text: string, strength: number) =>
          typeset<Tone>(`${key} ${name}`, [x, top + words.down[1]], text, ink, "data", {
            anchor: "start",
            size: words.work,
            strength,
          });
        return [
          typeset<Tone>(`name ${name}`, [x, top + words.down[0]], name, ink, "name", {
            anchor: "start",
            size: words.name,
          }),
          small("now", now, afterOther(rest)),
          small("work", work, afterOther(shot.day)),
        ];
      }),
      ...posts.flatMap(({ labels }) => labels),
    ],
  };
}

/** The places for the copies at the readers, and the copies that lie there or come there. */
function drawCopies(form: Form, shot: Shot) {
  const { size } = form.post;
  const rest = 1 - shot.day;
  const places = LINES.map((line) => {
    const [x, y] = endsOf(form, line).copy;
    return boxAt<Tone>(
      `place ${line}`,
      [x - size / 2, y - size / 2],
      [size, size],
      RADIUS,
      "empty",
    );
  });
  const posts = WISHES.flatMap(({ writer }, line) => {
    const newest = WRITERS[writer]?.newest ?? 0;
    const [came, kept] = [shot.came[line] ?? 0, smooth(within(shot.kept[line] ?? 0, 0, 0.3))];
    const isNew = writer === POSTS;
    // The old copy is quiet until the new post is there. Its number goes before the new post comes over it.
    const done = within(shot.renewed, 0.98, 1);
    const first = drawPost(form, `copy ${line}`, postAt(form, line, came), `${newest}`, {
      light: isNew ? 1 - shot.fresh * (1 - done) : 1,
      strength: kept,
      words: rest * (isNew ? 1 - smooth(within(shot.renewed, 0.7, INTO)) : 1),
    });
    const next = drawPost(form, `new ${line}`, postAt(form, line, shot.renewed), `${newest + 1}`, {
      light: 1,
      strength: isNew ? smooth(within(shot.renewed, 0, 0.1)) * rest : 0,
      words: 1,
    });
    return [first, next];
  });
  return { places, posts };
}

/** The lines. The one who pays gives the color, and the trips of a day give the width. */
function drawLines(form: Form, shot: Shot): Partial<Layer<Tone>> {
  const { line: widths, count } = form;
  // A line stops where its number starts.
  const place = endOf(form);
  const drawn = WISHES.map((wish, line) => {
    const [used, pays] = [shot.used[line] ?? 0, shot.pays[line] ?? 0];
    const trips = mix(tripsOf(wish, false), tripsOf(wish, true), pays);
    const width = mix(widths.now, trips * widths.trip, shot.day);
    // A weak line has no number.
    const shows = smooth(within(shot.day, 0.5, 1)) * smooth(within(used, 0.5, 1));
    const byWrite = shows * pays;
    const byRead = shows * (1 - pays);
    const [start, end] = [place * byWrite, 1 - place * byRead];
    // When the write takes over the work, its color comes from the writer. When the read does, from the reader.
    const border = mix(start, end, pays);
    const points = wayOf(form, line, start, end);
    const lines: readonly Line<Tone>[] = [
      { key: `around ${line}`, points, width: width + 1.2, tone: "ground", strength: 1 },
      {
        key: `idle ${line}`,
        points,
        width: widths.idle,
        tone: "idle",
        strength: (1 - used) * (1 - shot.day),
      },
      {
        key: `write ${line}`,
        points: wayOf(form, line, start, border),
        width,
        tone: "write",
        strength: pays > 0 ? used : 0,
      },
      {
        key: `read ${line}`,
        points: wayOf(form, line, border, end),
        width,
        tone: "read",
        strength: pays < 1 ? used : 0,
      },
    ];
    const number = (who: string, k: number, isStored: boolean, strength: number) =>
      inMiddle<Tone>(
        `trips ${who} ${line}`,
        placeOn(form, line, k),
        `${tripsOf(wish, isStored)}`,
        "text",
        count.size,
        // The number is away before the line comes to its place.
        { strength: smooth(within(strength, 0.6, 1)) },
      );
    return {
      lines,
      labels: [
        number("read", 1 - place / 2, false, byRead),
        number("write", place / 2, true, byWrite),
      ],
    };
  });
  return joined(drawn);
}

/** The large number of trips, and its words. */
function drawTotal(form: Form, shot: Shot, copies: number): readonly Label<Tone>[] {
  const { at, size, anchor, words, small } = form.total;
  const totals =
    shot.own < 1
      ? TOTAL_IDS.map((id) => [id, ...TOTALS[id], shot.totals[id]] as const)
      : [["said", tripsWith(copies), TOTALS.said[1], 1] as const];
  return totals.flatMap(([id, trips, text, strength]) => [
    typeset<Tone>(`total ${id}`, at, `${trips}`, "answer", "title", {
      anchor,
      size,
      strength: afterOther(strength),
    }),
    typeset<Tone>(`unit ${id}`, words, text, "answer", "note", {
      anchor: "start",
      size: small,
      strength: afterOther(strength),
    }),
  ]);
}

/** The person can give each line a copy at its reader, or take it away. */
function areasOf(form: Form, { own }: Shot, copies: number, start: number): readonly Area[] {
  if (own < 1) {
    return [];
  }
  const { size, room, pitch } = form.post;
  return WISHES.map((wish, line) => {
    const { to } = endsOf(form, line);
    const { writer, reader } = namesOf(wish);
    const next = turned(copies, line);
    return {
      key: `copy ${line}`,
      corners: cornersOf([to[0] - size, to[1] - pitch / 2], [2 * size + 2 * room, pitch]),
      label: `A copy of the posts of ${writer} for ${reader}`,
      tabStop: true,
      set: { copies: next },
      // This press gives the first copies back.
      pressed: next === start,
    };
  });
}

export function draw(
  form: Form,
  film: Shot,
  copies: number,
  start: number,
  own: string,
): Drawing<Tone> {
  const shot = momentOf(film, copies);
  const { places, posts } = drawCopies(form, shot);
  const { surfaces, lines, labels } = joined<Tone>([
    drawPersons(form, shot),
    { surfaces: places },
    drawLines(form, shot),
  ]);
  const notes = [
    ...NOTE_IDS.map((id) => [id, NOTES[id], shot.notes[id]] as const),
    ["own", own, shot.tells] as const,
  ];
  return {
    boxes: [],
    surfaces: visible(surfaces),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...labels,
      ...drawTotal(form, shot, copies),
      ...notesAt<Tone>(notes, form.note.at, form.note.size, "text"),
    ]),
    areas: areasOf(form, shot, copies, start),
    moving: {
      plates: [],
      surfaces: visible(posts.map(({ surface }) => surface)),
      lines: [],
      labels: visible(posts.map(({ text }) => text)),
    },
  };
}
