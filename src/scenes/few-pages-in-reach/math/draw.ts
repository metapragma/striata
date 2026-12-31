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
import { mix, smooth, within } from "../../../math/motion";
import { startOfWay } from "../../../math/outline";
import { ALONE, numberAt, rowOf } from "../../../math/pages/parts";
import { areaOf, noteLines, pillsOf } from "../../../math/parts";
import { type Moment, NOTE_IDS, NOTES, RUN_IDS, RUNS } from "./film";
import { type Form, pairWidth } from "./form";
import { placeAt, type Row, type State, sameRun, stateOf } from "./state";
import type { Tone } from "./tones";
import {
  DAYS,
  frameOf,
  lookUpsOf,
  ORDERS,
  PLACES,
  pageOf,
  pagesOf,
  type Run,
  readsOf,
  SIZES,
  type Size,
  STEPS,
  WEEKS,
} from "./walk";

type Text = Label<Tone>;

/** The words beside the number of look-ups. */
const WORDS = {
  weeks: "week by week",
  days: "day by day",
  large: "day by day, large pages",
} as const;
const ORDER_WORDS = { weeks: "week by week", days: "day by day" } as const;
const SIZE_WORDS = { 1: "small pages", 2: "large pages" } as const;

/** The state of the sum. If another sum starts, the old one goes and the new one comes. */
function statesOf(moment: Moment): readonly (readonly [state: State, share: number])[] {
  const { before, after, k } = moment;
  if (!sameRun(before.run, after.run)) {
    return [
      [stateOf(before.run, before.at, { ...moment, after: before, k: 0 }), 1 - k],
      [stateOf(after.run, after.at, { ...moment, before: after, k: 0 }), k],
    ];
  }
  const place = placeAt(readsOf(after.run), before.at, after.at, k);
  const state = stateOf(after.run, place, moment);
  if (!after.fast || k === 0) {
    return [[state, 1]];
  }
  // The list is always full, but it changes too fast for the eye. So its rows have no numbers until
  // the end.
  const [old = [], last = []] = [before.at, after.at].map(
    (at) => stateOf(after.run, at, moment).rows,
  );
  const part = (from: number, to: number): number => smooth(within(k, from, to));
  const rows: readonly Row[] = [
    ...old.map((row) => ({
      ...row,
      strength: row.strength * (1 - part(0.96, 1)),
      words: 1 - part(0, 0.06),
    })),
    ...last.map((row) => ({
      ...row,
      strength: row.strength * part(0.92, 0.96),
      words: part(0.96, 1),
    })),
  ];
  const asks = state.asks.map((ask) => ({
    ...ask,
    place: old.find((row) => row.page === ask.page)?.place ?? null,
  }));
  return [[{ ...state, rows, asks }, 1]];
}

const middleOf = ({ row }: Form, top: number, n: number): number => top + (n + 0.5) * row;

/** The numbers of the days, each week on its page. */
function gridPart(form: Form, { look, after }: Moment, states: ReturnType<typeof statesOf>) {
  const { grid, page } = form;
  const [left, top] = grid.at;
  const { weeks, size } = after.run;
  const light = new Map<string, number>();
  for (const [state, share] of states) {
    for (const one of state.lights) {
      const key = `${one.week} ${one.day}`;
      light.set(key, (light.get(key) ?? 0) + one.light * smooth(share));
    }
  }
  const pages = states.map(([state, share]) => [state.pages, share] as const);
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  for (const [week, numbers] of STEPS.entries()) {
    const y = middleOf(form, top, week);
    const counts = week < weeks;
    for (const [day, steps] of numbers.entries()) {
      const x = left + day * grid.step + (grid.step - form.gap) / 2;
      const key = `day ${week} ${day}`;
      const own = Math.max(
        light.get(`${week} ${day}`) ?? 0,
        week === 0 ? look.week : 0,
        day === 0 ? look.day : 0,
      );
      surfaces.push(
        rowOf<Tone>(key, form, [x, y], grid.step - form.gap, ALONE, 1, counts ? "steps" : "empty", {
          light: counts ? own : 0,
        }),
      );
      if (counts) {
        labels.push(numberAt<Tone>(key, [x, y], `${steps}`, inkOn(own), grid.size, 1));
      }
    }
    // Two weeks on one page: their boxes become one box.
    const [first, last] = [week % 2 === 0, week % 2 === 1];
    const partner = last ? week - 1 : week + 1;
    if (Math.min(week, size === 2 ? partner : week) < weeks) {
      const own = Math.max(
        0,
        ...pages.map(([lights, share]) => (lights.get(pageOf(week, size)) ?? 0) * share),
      );
      const x = page.left + page.width / 2;
      const number = (name: string, at: number, words: number, strength: number): Text =>
        numberAt<Tone>(name, [x, at], `${words}`, inkOn(own), page.size, look.pages * strength);
      surfaces.push(
        rowOf<Tone>(
          `page ${week}`,
          form,
          [x, y],
          page.width,
          look.large > 0 ? { at: week % 2, of: 2 } : ALONE,
          1 - look.large,
          "steps",
          { light: own, strength: look.pages },
        ),
      );
      labels.push(number(`page ${week}`, y, week, afterOther(1 - look.large)));
      if (first) {
        const at = y + form.row / 2;
        labels.push(number(`large page ${week / 2}`, at, week / 2, afterOther(look.large)));
      }
    }
  }
  const head = (key: string, x: number, words: string, strength: number): Text =>
    typeset<Tone>(`head ${key}`, [x, top - form.head.up], words, "text", "note", {
      size: form.head.size,
      strength,
    });
  labels.push(
    typeset<Tone>("steps", [left, top - form.name.up], "steps", "text", "name", {
      anchor: "start",
      size: form.name.size,
    }),
    ...DAYS.map((day, n) => head(day, left + n * grid.step + (grid.step - form.gap) / 2, day, 1)),
    head("page", page.left + page.width / 2, "page", look.pages),
  );
  return { surfaces, labels };
}

/** A row with the number of a page and its frame, from its upper left corner. */
function pairOf(
  form: Form,
  key: string,
  [left, y]: Place,
  page: number,
  size: Size,
  light: number,
  strength: number,
) {
  const { pair } = form;
  const [a, b] = [left + pair.page / 2, left + pair.page + pair.space + pair.frame / 2];
  const ink = inkOn(light);
  return {
    surfaces: [
      rowOf<Tone>(`${key} page`, form, [a, y], pair.page, ALONE, 1, "table", { light, strength }),
      rowOf<Tone>(`${key} frame`, form, [b, y], pair.frame, ALONE, 1, "table", {
        light,
        strength,
      }),
    ],
    labels: [
      numberAt<Tone>(`${key} page`, [a, y], `${page}`, ink, pair.size, strength),
      numberAt<Tone>(`${key} frame`, [b, y], `${frameOf(page, size)}`, ink, pair.size, strength),
    ],
  };
}

/** The names above a table. */
const namesOf = (form: Form, key: string, [left, top]: Place, words: string, strength: number) => {
  const { pair, head, name } = form;
  const above = (text: string, x: number): Text =>
    typeset<Tone>(`${key} head ${text}`, [x, top - head.up], text, "text", "note", {
      size: head.size,
      strength,
    });
  return [
    typeset<Tone>(key, [left, top - name.up], words, "text", "name", {
      anchor: "start",
      size: name.size,
      strength: afterOther(strength),
    }),
    above("page", left + pair.page / 2),
    above("frame", left + pair.page + pair.space + pair.frame / 2),
  ];
};

/** The table with a row for each page, and the list with a few of these rows. */
function tablePart(form: Form, moment: Moment, states: ReturnType<typeof statesOf>) {
  const { look, after } = moment;
  const [[listLeft, listTop], [left, top]] = [form.list, form.table];
  const surfaces: Surface<Tone>[] = [];
  const labels: Text[] = [];
  const moving = { surfaces: [] as Surface<Tone>[], labels: [] as Text[] };
  for (const size of SIZES) {
    const share = afterOther(size === 2 ? look.large : 1 - look.large);
    for (let page = 0; page < pagesOf({ weeks: after.run.weeks, size }); page += 1) {
      const light = Math.max(
        0,
        ...states.map(([state, part]) => (state.table.get(page) ?? 0) * part),
      );
      const at: Place = [left, middleOf(form, top, page)];
      const row = pairOf(form, `table ${size} ${page}`, at, page, size, light, look.table * share);
      surfaces.push(...row.surfaces);
      labels.push(...row.labels);
    }
  }
  for (let place = 0; place < PLACES; place += 1) {
    const { surfaces: empty } = pairOf(
      form,
      `place ${place}`,
      [listLeft, middleOf(form, listTop, place)],
      0,
      1,
      0,
      look.list,
    );
    surfaces.push(...empty.map((surface) => ({ ...surface, tone: "empty" as const })));
  }
  const several = states.length > 1;
  for (const [i, [state, share]] of states.entries()) {
    const { size } = (several && i === 0 ? moment.before : after).run;
    for (const { key, page, place, from, light, strength, words } of state.rows) {
      const at: Place = [
        mix(listLeft, left, from),
        mix(middleOf(form, listTop, place), middleOf(form, top, page), from),
      ];
      const shown = strength * (several ? afterOther(share) : 1);
      const row = pairOf(form, `kept ${key}`, at, page, size, light, shown);
      const layer = from > 0 || place > PLACES - 1 ? moving : { surfaces, labels };
      layer.surfaces.push(...row.surfaces);
      layer.labels.push(
        ...row.labels.map((label) => ({ ...label, strength: label.strength * words })),
      );
    }
  }
  labels.push(
    ...namesOf(form, "TLB", form.list, "TLB", look.list),
    ...namesOf(form, "table", form.table, "table", look.table),
  );
  return { surfaces, labels, moving };
}

/** The way of a read: from its page to the list, and from the list to the table. */
function linePart(form: Form, moment: Moment, states: ReturnType<typeof statesOf>) {
  const { page, list, table, bend } = form;
  const { size } = moment.after.run;
  const right = list[0] + pairWidth(form);
  const middle = list[1] + (PLACES / 2) * form.row;
  const line = (
    key: string,
    way: readonly Place[],
    part: number,
    tone: Tone,
    strength: number,
  ): Line<Tone> => ({
    key,
    points: startOfWay(way, part),
    width: 0.6,
    tone,
    // A line without a length would be a dot.
    strength: part > 0.001 ? strength : 0,
  });
  return states.flatMap(([state, share]) => [
    ...state.asks.map(({ key, page: asked, part, place, near, strength }) => {
      const y = form.grid.at[1] + (asked + 0.5) * size * form.row;
      const end = place === null ? middle : mix(middle, middleOf(form, list[1], place), near);
      const way: readonly Place[] = [
        [page.left + page.width, y],
        [list[0], end],
      ];
      return line(key, way, part, "steps", strength * share);
    }),
    ...state.looks.map(({ key, page: asked, part, strength }) => {
      const y = middleOf(form, table[1], asked);
      const way: readonly Place[] =
        bend === null
          ? [
              [right, middle],
              [table[0], y],
            ]
          : [
              [right, middle],
              [bend, middle],
              [bend, y],
              [table[0] + pairWidth(form), y],
            ];
      return line(key, way, part, "table", strength * share);
    }),
  ]);
}

/** How many look-ups each sum needs. */
function resultPart(form: Form, moment: Moment, states: ReturnType<typeof statesOf>) {
  const { look, before, after, k } = moment;
  const { name, at, step, size, words, space } = form.result;
  const [state] = states.at(-1) ?? [];
  const line = (
    key: string,
    n: number,
    count: number,
    text: string,
    tone: Paint<Tone>,
    shown: number,
  ) => {
    const y = at[1] + n * step;
    const strength = afterOther(shown);
    return [
      typeset<Tone>(`${key} count`, [at[0], y], `${count}`, tone, "title", {
        anchor: "end",
        size,
        strength,
      }),
      typeset<Tone>(`${key} words`, [at[0] + space, y], text, "text", "note", {
        anchor: "start",
        size: words,
        strength,
      }),
    ];
  };
  const shown = Math.max(look.own, ...RUN_IDS.map((id) => look.results[id]));
  return [
    typeset<Tone>("look-ups", name, "look-ups", "text", "name", {
      anchor: "start",
      size: form.name.size,
      strength: afterOther(shown),
    }),
    ...RUN_IDS.flatMap((id, n) => {
      const run: Run = RUNS[id];
      const [was, is] = [sameRun(run, before.run), sameRun(run, after.run)];
      const count = is ? (state?.count ?? 0) : lookUpsOf(readsOf(run));
      const tone: Paint<Tone> = is
        ? "answer"
        : was
          ? { from: "answer", to: "text", k: smooth(k) }
          : "text";
      return line(id, n, count, WORDS[id], tone, look.results[id]);
    }),
    ...line(
      "own",
      0,
      state?.count ?? 0,
      `for ${after.run.weeks * DAYS.length} numbers`,
      "answer",
      look.own,
    ),
  ];
}

/** What the person has selected: a count of weeks, and places in `ORDERS` and `SIZES`, from 1. 0: nothing. */
export interface Choice {
  readonly weeks: number;
  readonly order: number;
  readonly size: number;
}

/** The buttons for the order and for the size of a page, and the areas for a click. */
function pillPart(form: Form, { look, after: { run } }: Moment, choice: Choice) {
  const inPills = { on: "dark", off: "text" } as const;
  const strength = afterOther(look.own);
  const orders = pillsOf<Tone>(
    form.orders,
    "order",
    ORDERS.map((order) => ORDER_WORDS[order]),
    strength,
    inPills,
    (i) => ORDERS[i] === run.order,
  );
  const sizes = pillsOf<Tone>(
    form.sizes,
    "size",
    SIZES.map((size) => SIZE_WORDS[size]),
    strength,
    inPills,
    (i) => SIZES[i] === run.size,
  );
  const pills = [...orders, ...sizes];
  const { page, grid } = form;
  const [left, top] = grid.at;
  const areas: readonly Area[] =
    look.own < 1
      ? []
      : [
          ...Array.from({ length: WEEKS }, (_, week): Area => {
            const weeks = week + 1;
            return {
              key: `week ${week}`,
              corners: cornersOf(
                [left, top + week * form.row],
                [page.left + page.width - left, form.row],
              ),
              label: weeks === 1 ? "Add only the first week" : `Add the first ${weeks} weeks`,
              pressed: choice.weeks === weeks,
              tabStop: true,
              set: { weeks },
            };
          }),
          ...orders.map((pill, i) => areaOf(pill, { order: i + 1 }, choice.order === i + 1)),
          ...sizes.map((pill, i) => areaOf(pill, { size: i + 1 }, choice.size === i + 1)),
        ];
  return {
    surfaces: pills.map(
      ({ key, outline, on }): Surface<Tone> => ({
        key,
        outline,
        tone: on ? "chosen" : "button",
        light: 1,
        strength,
      }),
    ),
    labels: pills.map(({ text }) => text),
    areas,
  };
}

export function draw(form: Form, moment: Moment, choice: Choice): Drawing<Tone> {
  const states = statesOf(moment);
  const grid = gridPart(form, moment, states);
  const tables = tablePart(form, moment, states);
  const pills = pillPart(form, moment, choice);
  return {
    boxes: [],
    surfaces: visible([...grid.surfaces, ...tables.surfaces, ...pills.surfaces]),
    lines: visible(linePart(form, moment, states)),
    dots: [],
    labels: visible([
      ...grid.labels,
      ...tables.labels,
      ...resultPart(form, moment, states),
      ...pills.labels,
      ...NOTE_IDS.flatMap((id) =>
        noteLines<Tone>(`note ${id}`, form, NOTES[id], "text", afterOther(moment.look.notes[id])),
      ),
    ]),
    areas: pills.areas,
    moving: {
      plates: [],
      lines: [],
      surfaces: visible(tables.moving.surfaces),
      labels: visible(tables.moving.labels),
    },
  };
}
