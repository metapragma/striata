/** The picture of a shot, in one of the two forms. */
import {
  type Area,
  type Drawing,
  inkOn,
  LABEL_STYLES,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { mix, smooth, within } from "../../../math/motion";
import { roundedBox } from "../../../math/outline";
import { NOTE_IDS, NOTES, PUSHED, type Shot, TIMES } from "./film";
import { type Form, middleAt } from "./form";
import {
  BOTH_ADD,
  HALVES,
  PEOPLE,
  PLACES,
  pricesOf,
  STEP_IDS,
  STEPS,
  type StepId,
  type Where,
} from "./mix";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** How much a number grows when a step pushes against it. */
const JAMMED = 0.2;
/** Half of the height of the letters, for the size 1: a text with this baseline is in the middle. */
const HALF = 0.327;

/** The words on the clock at a time. The first time is 1. */
const clockAt = (time: number): string => `9:0${time}`;
const TIMES_OF_CLOCK = Array.from({ length: TIMES }, (_, i) => i + 1);

/** The possible answers to the two questions of the scene, in words. */
export const SWAPS = TIMES_OF_CLOCK.slice(0, -1).map(
  (time) => `${clockAt(time)} and ${clockAt(time + 1)}`,
);
export const CHOICES = ["Yes, Ada first", "Yes, Ben first", "No, it is stuck"] as const;

/** A step shows when it comes over the end of its groove. */
const thereAt = (time: number): number => smooth(within(5.3 - time, 0, 0.5));
/** Its words are away before the edge of the picture cuts them. */
const wordsAt = (time: number): number => smooth(within(4.95 - time, 0, 0.4));
/** When one text goes and another one comes at the same place, the first one is away before the second one shows. */
const afterOther = (strength: number): number => smooth(within(strength, 0.5, 1));
/** The price after a step shows when the step has left the place of the price. */
const madeAt = (time: number): number => smooth(within(4.14 - time, 0, 0.13));

/** The text of a number, with the middle of its digits at a place. */
const numberAt = (key: string, at: Place, words: string, tone: Paint<Tone>, size: number): Text =>
  typeset<Tone>(key, shifted(at, 0, HALF * size), words, tone, "count", { size });

/** All that the picture shows for one of the two prices. */
function groove(form: Form, shot: Shot, where: Where) {
  const { place, size, thickness, radius, block, step, ends, price } = form;
  const across = form.groove[where];
  const own = STEP_IDS.filter((id) => STEPS[id].where === where).sort(
    (a, b) => shot.at[a] - shot.at[b],
  );
  const work = shot.adds >= 0.5 ? BOTH_ADD : HALVES;
  // Between the two kinds of work, the words and the numbers go away and come back.
  const changing = Math.abs(2 * shot.adds - 1);
  const prices = pricesOf(own, where, work);
  const middleOf = (id: StepId): number => middleAt(form, shot.at[id]);

  const surfaces: Surface<Tone>[] = own.map((id) => ({
    key: id,
    outline: roundedBox(place(middleOf(id), across), size(block, thickness), [
      radius,
      radius,
      radius,
      radius,
    ]),
    tone: STEPS[id].person,
    light: shot.light[id],
    strength: thereAt(shot.at[id]),
  }));

  const words: Text[] = own.flatMap((id) => {
    const { person } = STEPS[id];
    const [x, y] = place(middleOf(id), across);
    const tone = inkOn(shot.light[id]);
    const text = (
      key: string,
      said: string,
      { at, anchor, style, size: high }: Form["person"],
      strength: number,
    ) =>
      typeset<Tone>(`${id} ${key}`, [x + at[0], y + at[1] + HALF * high], said, tone, style, {
        anchor,
        size: high,
        strength: strength * wordsAt(shot.at[id]),
      });
    return [
      text("person", person, form.person, 1),
      text("change", work[person].words, form.change, person === "Ben" ? changing : 1),
    ];
  });

  // The "?" goes away first, and then the price comes to its place.
  const [goes, tells] = [within(shot.known, 0, 0.5), within(shot.known, 0.5, 1)];
  // The number before a step lies directly before it: the step pushes it there.
  const numbers: Text[] = prices.map((number, i) => {
    const [before, next] = [own[i - 1], own[i]];
    const edge = next === undefined ? Number.POSITIVE_INFINITY : middleOf(next) - block / 2;
    // From 0 at the end of the groove to 1 between two steps. Two steps that go out together keep it between them.
    const gap =
      before === undefined ? Number.POSITIVE_INFINITY : edge - middleOf(before) - block / 2;
    const inside = Math.max(
      smooth(within(price + form.priceRoom - edge, 0, 0.6 * step)),
      smooth(within(gap, 2 * step, step)),
    );
    const pushedTo = Math.min(price, edge - mix(form.priceRoom, (step - block) / 2, inside));
    const jam = next === undefined ? 0 : shot.push[next];
    // A number that is in the way stays in the middle between the two steps.
    const at = pushedTo + (jam * PUSHED * step) / 2;
    const waits = 1 - inside;
    const made = before === undefined ? 1 : madeAt(shot.at[before]);
    return {
      ...numberAt(
        `${where} number ${i}`,
        place(at, across),
        `${number}`,
        "text",
        mix(form.priceSize, form.numberSize, inside) * (1 + JAMMED * jam),
      ),
      strength: made * mix(1, tells, waits) * (i === 0 ? 1 : changing),
    };
  });
  // The price at the end of the groove now. None while a step is making the next one.
  const made = own.map((id) => madeAt(shot.at[id]));
  const now = made.every((part) => part === 0 || part === 1)
    ? prices[made.filter((part) => part === 1).length]
    : undefined;

  return {
    now,
    hole: {
      key: `groove ${where}`,
      outline: roundedBox(
        place((ends[0] + ends[1]) / 2, across),
        size(ends[1] - ends[0], thickness),
        [radius, radius, radius, radius],
      ),
      tone: "empty",
      light: 0,
      strength: 1,
    } satisfies Surface<Tone>,
    surfaces,
    labels: [
      ...words,
      ...numbers,
      {
        ...numberAt(`${where} unknown`, place(price, across), "?", "muted", form.priceSize),
        // It comes when the last step has left its place.
        strength: (1 - goes) * Math.min(...made),
      },
    ],
  };
}

export function draw(form: Form, shot: Shot): Drawing<Tone> {
  const { place, step, block, price, clock } = form;
  const grooves = PLACES.map((where) => groove(form, shot, where));
  const [shop, web] = grooves;

  // A line between two equal prices, as between all equal numbers in the scenes.
  const equal =
    shop?.now !== undefined &&
    shop.now === web?.now &&
    shot.known === 1 &&
    (shot.adds === 0 || shot.adds === 1);
  const lines: Line<Tone>[] = [];
  if (equal) {
    lines.push({
      key: "equal",
      points: [
        place(price, form.groove.shop + form.clear),
        place(price, form.groove.web - form.clear),
      ],
      width: 0.5,
      tone: "text",
      strength: 1,
    });
  }

  const orderTone: Paint<Tone> = { from: "text", to: "answer", k: shot.answer };
  const order: Text[] = PEOPLE.flatMap((person) => {
    const other = PEOPLE.find((name) => name !== person);
    return [`${person} first,`, `then ${other}`].map((said, i) =>
      typeset<Tone>(`${person} first ${i}`, form.words[i] ?? [0, 0], said, orderTone, "name", {
        size: form.wordSize,
        strength: afterOther(shot.first[person]),
      }),
    );
  });
  const { bar } = form;
  if (bar !== null) {
    for (const [key, from] of [
      ["first", 1],
      ["then", 3],
    ] as const) {
      lines.push({
        key: `bar ${key}`,
        points: [
          place(middleAt(form, from) - block / 2, bar),
          place(middleAt(form, from + 1) + block / 2, bar),
        ],
        width: 0.5,
        tone: orderTone,
        strength: afterOther(Math.max(shot.first.Ada, shot.first.Ben)),
      });
    }
  }

  const between = TIMES_OF_CLOCK.slice(0, -1).map((time) => ({
    time,
    outline: roundedBox(place(middleAt(form, time) + step / 2, clock), form.swap, [
      form.swap[1] / 2,
      form.swap[1] / 2,
      form.swap[1] / 2,
      form.swap[1] / 2,
    ]),
  }));
  const choices = CHOICES.flatMap((said, i) => {
    const at = form.choices?.at[i];
    if (form.choices === null || at === undefined) {
      return [];
    }
    const half = form.choices.size[1] / 2;
    return [{ said, i, at, outline: roundedBox(at, form.choices.size, [half, half, half, half]) }];
  });
  const button = (key: string, outline: readonly Place[], strength: number): Surface<Tone> => ({
    key,
    outline,
    tone: "button",
    light: 1,
    strength,
  });
  const small = LABEL_STYLES.note.size;
  const clockWords: Text[] = TIMES_OF_CLOCK.map((time) =>
    typeset<Tone>(
      `time ${time}`,
      shifted(place(middleAt(form, time), clock), 0, HALF * small),
      clockAt(time),
      "muted",
      "note",
    ),
  );
  const swapWords: Text[] = between.map(({ time }) =>
    typeset<Tone>(
      `swap ${time}`,
      shifted(place(middleAt(form, time) + step / 2, clock), 0, 0.26 * small),
      "swap",
      "text",
      "note",
      { strength: shot.swaps },
    ),
  );

  return {
    boxes: [],
    surfaces: visible([
      ...grooves.map(({ hole }) => hole),
      ...between.map(({ time, outline }) => button(`swap ${time}`, outline, shot.swaps)),
      ...choices.map(({ said, outline }) => button(said, outline, shot.choices)),
      ...grooves.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: visible(lines),
    dots: [],
    labels: visible([
      ...PLACES.map((where) => {
        const { at, anchor, style, size: high } = form.name[where];
        const said = where === "shop" ? "Shop" : "Web";
        return typeset<Tone>(where, shifted(at, 0, HALF * high), said, "text", style, {
          anchor,
          size: high,
        });
      }),
      ...clockWords,
      ...swapWords,
      ...grooves.flatMap(({ labels }) => labels),
      ...order,
      ...choices.map(({ said, at }) =>
        typeset<Tone>(said, shifted(at, 0, 0.3 * LABEL_STYLES.value.size), said, "text", "value", {
          strength: shot.choices,
        }),
      ),
      ...NOTE_IDS.map((id) =>
        typeset<Tone>(`note ${id}`, form.note, NOTES[id], "text", "note", {
          anchor: "start",
          strength: afterOther(shot.notes[id]),
        }),
      ),
    ]),
    areas: [
      ...(shot.swaps === 1
        ? between.map(
            ({ time, outline }): Area => ({
              key: `swap ${time}`,
              corners: outline,
              label: `Swap the steps at ${SWAPS[time - 1]}`,
              tabStop: true,
              set: { swap: time },
            }),
          )
        : []),
      ...(shot.choices === 1
        ? choices.map(
            ({ said, i, outline }): Area => ({
              key: said,
              corners: outline,
              label: said,
              tabStop: true,
              set: { first: i + 1 },
            }),
          )
        : []),
    ],
  };
}
