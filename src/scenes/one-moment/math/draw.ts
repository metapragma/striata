/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  edgesOf,
  inkOn,
  LABEL_STYLES,
  type Line,
  type Paint,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { clamp, mix, mixAll, smooth, within } from "../../../math/motion";
import { areaOf, clockAt, HALF, inMiddle, piece, pillsOf, wordsOfWork } from "../../../math/parts";
import { END, NOTE_IDS, NOTES, PRICE_ROWS, type Shot, START, TIMES, VERSIONS } from "./film";
import { type Form, placeOf } from "./form";
import { ROWS, type Row, STARTS } from "./store";
import type { Tone } from "./tones";

type Soft = Surface<Tone>;
type Stroke = Line<Tone>;

/** The empty space between two versions in a row. */
const GAP = 0.5;
/** How well a version shows that the store does not have any more. */
const GONE = 0.3;
/** Its value is quiet, but a person can still read it. */
const GONE_VALUE = 0.55;
/** The place of a dot in its row, as a part of the thickness: below the price in the first row, and above it in the others. */
const ASIDE: Readonly<Record<Row, number>> = { shop: 0.28, web: -0.28, shirts: -0.28 };
/** The line of Ben starts to go to the next row after this time. */
const STAYS = 0.3;
/** A new price needs this time to come from its place beside the row into the row. */
const RISE = 0.3;

const NAMES: Readonly<Record<Row, string>> = { shop: "Shop", web: "Web", shirts: "Stock" };
/** The answers to the two questions. */
export const MOMENTS = [`At ${clockAt(2)}`, `At ${clockAt(5)}`, "Never"] as const;
export const PRICES = VERSIONS.filter(({ row }) => row === "shop")
  .slice(0, 2)
  .map(({ value }) => `${value}`);

/** What the person has set in the last step. */
export interface Choice {
  readonly start: number;
  readonly kept: boolean;
  /** What the person has chosen. If a value is not here, the picture shows its own one. */
  readonly picked: readonly ("start" | "kept")[];
}

export function draw(form: Form, shot: Shot, choice: Choice): Drawing<Tone> {
  const { radius, ends } = form;
  const { row, thickness, name, ada, ben } = mixAll(form.rows.two, form.rows.three, shot.third);
  const x = (time: number): number => placeOf(form, clamp(time, START, END));
  /** The third row comes in when the other rows have made room for it. */
  const showOf = (which: Row): number => (which === "shirts" ? afterOther(shot.third) : 1);

  // The versions: from the time at which each one begins to the next one, or to the time now.
  const bars = VERSIONS.flatMap(({ id, row: own, value }, i) => {
    const next = VERSIONS[i + 1];
    const from = Math.max(shot.begins[id], START);
    const to = Math.min(shot.now, next?.row === own ? shot.begins[next.id] : END);
    if (to <= from) {
      return [];
    }
    const [left, right] = [
      x(from) + (from > START ? GAP / 2 : 0),
      x(to) - (to < END ? GAP / 2 : 0),
    ];
    const strength = mix(GONE, 1, shot.kept[id]) * showOf(own);
    const ofValue = mix(GONE_VALUE, 1, shot.kept[id]) * showOf(own);
    const text = inMiddle<Tone>(
      id,
      [left + form.room, row[own]],
      `${value}`,
      inkOn(shot.light[id]),
      form.value,
      {
        anchor: "start",
      },
    );
    const [, end] = edgesOf(text);
    return right <= left
      ? []
      : [
          {
            surface: {
              key: id,
              outline: piece(left, right, row[own], thickness, radius),
              tone: "price",
              light: shot.light[id],
              strength,
            } satisfies Soft,
            // The price shows when its version is long enough.
            text: { ...text, strength: ofValue * smooth(within(right, end, end + form.room)) },
          },
        ];
  });

  // A new price that is not finished lies beside its row. At the end of the work it goes into the row.
  const drafts = PRICE_ROWS.flatMap((own) => {
    const written = shot.draft[own];
    const finished = shot.begins[`${own} 1`];
    if (shot.now <= written) {
      return [];
    }
    const rise = smooth(within(shot.now, finished, finished + RISE));
    const { height, gap, size } = form.draft;
    const beside = row[own] + thickness / 2 + gap + height / 2;
    const [left, right] = [x(written), x(Math.min(shot.now, Math.max(finished, written)))];
    const strength = 1 - rise;
    const light = shot.light[`${own} 1`];
    const value = VERSIONS.find(({ id }) => id === `${own} 1`)?.value;
    const text = inMiddle<Tone>(
      `draft ${own}`,
      [left + form.room / 1.5, beside],
      `${value}`,
      inkOn(light),
      size,
      {
        anchor: "start",
      },
    );
    return [
      {
        surface: {
          key: `draft ${own}`,
          outline: piece(
            left,
            right,
            mix(beside, row[own], rise),
            mix(height, thickness, rise),
            radius,
          ),
          tone: "price",
          light,
          strength,
        } satisfies Soft,
        text: {
          ...text,
          strength: strength * smooth(within(right, edgesOf(text)[1], edgesOf(text)[1] + 1)),
        },
      },
    ];
  });

  // The work of the people. A piece in which Ada waits is empty.
  const work = (
    key: string,
    words: string,
    from: number,
    until: number,
    y: number,
    tone: "price" | "reader" | "empty",
  ) => {
    const to = Math.min(until, shot.now);
    const [left, right] = [x(from), x(to)];
    if (to - from < 1e-6 || right <= left) {
      return [];
    }
    return [
      {
        surface: {
          key,
          outline: piece(left, right, y, form.work, form.work / 4),
          tone,
          light: tone === "empty" ? 0 : 1,
          strength: 1,
        } satisfies Soft,
        texts: wordsOfWork<Tone>(key, words, [left, right], y, form.inWork, {
          inside: tone === "empty" ? "text" : "dark",
          // When Ada stops waiting, her work takes the place beside the piece.
          beside: tone === "empty" && until <= shot.now ? null : "text",
        }),
      },
    ];
  };
  const people = [
    ...work("wait", "Ada waits", shot.asks, shot.ada.start, ada, "empty"),
    ...work("ada", "Ada", shot.ada.start, shot.ada.end, ada, "price"),
    ...work("again", "Ada", shot.again.start, shot.again.end, ada, "price"),
    ...work("ben", "Ben", shot.ben.start, shot.ben.end, ben, "reader"),
  ];

  // Ben: a dot at each value, and a line through the dots. Without a way back, the line leans.
  const rows = ROWS.filter((own) => showOf(own) > 0 && shot.reads[own] <= END);
  const placeIn = (own: Row): Place => [
    x(mix(shot.reads[own], shot.ben.start, shot.back[own])),
    row[own] + ASIDE[own] * thickness,
  ];
  const done = (own: Row): number =>
    smooth(within(shot.now, shot.reads[own], shot.reads[own] + 0.1));
  /** The way of Ben through the rows, up to the time now. */
  const way: Place[] = [];
  rows.forEach((own, i) => {
    const before = rows[i - 1];
    if (before === undefined) {
      if (done(own) > 0) {
        way.push(placeIn(own));
      }
      return;
    }
    const part = within(shot.now, shot.reads[before] + STAYS, shot.reads[own]);
    if (part > 0) {
      const [a, b] = [placeIn(before), placeIn(own)];
      way.push([mix(a[0], b[0], part), mix(a[1], b[1], part)]);
    }
  });
  const from = ben - form.work / 2;
  const lines: Stroke[] = [];
  const shownWay = Math.min(1, ...rows.map(showOf));
  const stroke = (
    key: string,
    points: readonly Place[],
    width: number,
    tone: Paint<Tone>,
    strength: number,
  ) => lines.push({ key, points, width, tone, strength });
  /** A line up from the work of Ben to a height. It goes behind the work of Ada. */
  const upFrom = (at: number, top: number): readonly (readonly Place[])[] => {
    const isHidden = [shot.ada, shot.again].some(
      ({ start, end }) => x(start) <= at && at <= x(Math.min(end, shot.now)) && start < shot.now,
    );
    const breaks = isHidden ? [ada + form.work / 2, ada - form.work / 2] : [];
    const heights = [from, ...breaks, top];
    return heights
      .flatMap((y, i) => (i % 2 === 0 ? [[y, heights[i + 1] ?? y] as const] : []))
      .map(([low, high]) => [
        [at, low],
        [at, high],
      ]);
  };
  // The time of each read: a thin line from the work of Ben to the row, and the way back along the row.
  for (const own of rows) {
    const [at, y] = [x(shot.reads[own]), placeIn(own)[1]];
    const back = placeIn(own)[0];
    const strength = done(own) * showOf(own);
    upFrom(at, y).forEach((points, i) => {
      stroke(`read ${own} ${i}`, points, form.line / 3, "reader", strength);
    });
    if (at - back > 0.01) {
      stroke(
        `back ${own}`,
        [
          [at, y],
          [back, y],
        ],
        form.line / 3,
        "reader",
        strength,
      );
    }
  }
  // If Ben goes back to the start, the line stands on the work of Ben.
  const [top] = way;
  if (top !== undefined) {
    const stands = shot.back.web * done("web");
    upFrom(...top).forEach((points, i) => {
      stroke(`foot ground ${i}`, points, form.line * 2.4, "dark", stands);
      stroke(`foot ${i}`, points, form.line, "reader", stands);
    });
  }
  if (way.length > 1) {
    stroke("way ground", way, form.line * 2.4, "dark", shownWay);
    stroke("way", way, form.line, "reader", shownWay);
  }
  // An upright line, to look at one moment.
  stroke(
    "look",
    [
      [x(shot.look.at), row.shop - thickness / 2 - 1.5],
      [x(shot.look.at), mix(row.web, row.shirts, shot.third) + thickness / 2 + 1.5],
    ],
    form.line * 0.7,
    "text",
    shot.look.shown,
  );

  const dots = rows.flatMap((own) => {
    const strength = done(own) * showOf(own);
    const at = placeIn(own);
    return [
      { key: `dot ${own} ground`, at, radius: form.dot * 1.55, tone: "dark" as const, strength },
      { key: `dot ${own}`, at, radius: form.dot, tone: "reader" as const, strength },
    ];
  });

  // The values that Ben gets: each one is the version at the dot.
  const versionAt = (own: Row, time: number) =>
    VERSIONS.filter((version) => version.row === own && shot.begins[version.id] <= time).at(-1);
  const tone: Paint<Tone> = { from: "text", to: "answer", k: shot.one };
  const got = ROWS.map((own) => {
    const turned = shot.back[own] >= 0.5;
    const [late, early] = [
      versionAt(own, shot.reads[own])?.value,
      versionAt(own, shot.ben.start)?.value,
    ];
    // If the way back changes the value, the first value goes away before the second one comes.
    const changing = late === early ? 1 : Math.abs(2 * shot.back[own] - 1);
    return {
      own,
      value: turned ? early : late,
      strength: shot.got[own] * done(own) * changing * showOf(own),
    };
  });
  const [shop, web] = got;
  if (shop !== undefined && web !== undefined && shop.value === web.value) {
    stroke(
      "equal",
      [
        [form.got.x, row.shop + form.got.clear],
        [form.got.x, row.web - form.got.clear],
      ],
      0.5,
      tone,
      afterOther(Math.min(shop.strength, web.strength)),
    );
  }

  const small = LABEL_STYLES.note.size;
  const clock = Array.from({ length: TIMES }, (_, i) => {
    const time = i + 1;
    const start = STARTS.some((one) => one === time);
    const chosen = start && time === choice.start ? shot.buttons : 0;
    const text = typeset<Tone>(
      `time ${time}`,
      [x(time), form.clock + HALF * small],
      clockAt(time),
      (start && shot.buttons > 0.5) || (shot.look.at === time && shot.look.shown > 0.5)
        ? "text"
        : "muted",
      "note",
    );
    const [left, right] = edgesOf(text);
    const [room, high] = form.button;
    return {
      time,
      start,
      chosen,
      text,
      outline: piece(left - room, right + room, form.clock, high, high / 2),
    };
  });

  const inPills = { on: "dark", off: "text" } as const;
  const whenPills = pillsOf<Tone>(form.pills, "when", MOMENTS, shot.when, inPills);
  const whichPills = pillsOf<Tone>(form.pills, "which", PRICES, shot.which, inPills);
  const keepPills = pillsOf<Tone>(
    form.pills,
    "kept",
    ["Old values stay", "New replaces old"],
    shot.buttons,
    inPills,
    (i) => choice.kept === (i === 0),
  );
  const pills = [...whenPills, ...whichPills, ...keepPills];

  return {
    boxes: [],
    surfaces: visible([
      ...ROWS.map(
        (own): Soft => ({
          key: `row ${own}`,
          outline: piece(ends[0], ends[1], row[own], thickness, radius),
          tone: "empty",
          light: 0,
          strength: showOf(own),
        }),
      ),
      ...drafts.map(({ surface }) => surface),
      ...bars.map(({ surface }) => surface),
      ...people.map(({ surface }) => surface),
      ...clock
        .filter(({ start }) => start)
        .map(
          ({ time, outline, chosen }): Soft => ({
            key: `button ${time}`,
            outline,
            tone: chosen > 0 ? "reader" : "button",
            light: 1,
            strength: shot.buttons,
          }),
        ),
      ...pills.map(
        ({ key, outline, strength, on }): Soft => ({
          key,
          outline,
          tone: on ? "reader" : "button",
          light: 1,
          strength,
        }),
      ),
    ]).filter(({ outline }) => outline.length > 0),
    lines: visible(lines),
    dots: visible(dots),
    labels: visible([
      ...ROWS.map((own) =>
        typeset<Tone>(own, [form.note[0], name[own]], NAMES[own], "text", "name", {
          anchor: "start",
          size: form.nameSize,
          strength: showOf(own),
        }),
      ),
      ...clock.map(({ text, chosen }) =>
        chosen > 0.5
          ? { ...text, parts: text.parts.map((part) => ({ ...part, tone: "dark" as const })) }
          : text,
      ),
      ...bars.map(({ text }) => text),
      ...drafts.map(({ text }) => text),
      ...people.flatMap(({ texts }) => texts),
      typeset<Tone>(
        "ben gets",
        [form.got.x, form.clock + HALF * small],
        "Ben gets",
        "muted",
        "note",
        {
          strength: Math.max(...got.map(({ strength }) => strength)),
        },
      ),
      ...got.map(({ own, value, strength }) =>
        inMiddle<Tone>(`got ${own}`, [form.got.x, row[own]], `${value}`, tone, form.got.size, {
          strength,
        }),
      ),
      ...pills.map(({ text }) => text),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...(shot.when === 1 ? whenPills.map((pill) => areaOf(pill, { when: pill.i + 1 })) : []),
      ...(shot.which === 1 ? whichPills.map((pill) => areaOf(pill, { which: pill.i + 1 })) : []),
      ...(shot.buttons === 1
        ? [
            ...STARTS.map((time): Area => {
              const half = (x(2) - x(1)) / 2;
              return {
                key: `start ${time}`,
                corners: [
                  [x(time) - half, form.clock - form.button[1] / 2],
                  [x(time) + half, form.clock - form.button[1] / 2],
                  [x(time) + half, row.shirts + thickness / 2],
                  [x(time) - half, row.shirts + thickness / 2],
                ],
                label: `Ben starts at ${clockAt(time)}`,
                pressed: choice.start === time && choice.picked.includes("start"),
                tabStop: true,
                set: { start: time },
              };
            }),
            ...keepPills.map((pill) =>
              areaOf(pill, { store: pill.i + 1 }, pill.on && choice.picked.includes("kept")),
            ),
          ]
        : []),
    ],
  };
}
