/** The picture of a shot, in one of the two forms. */
import { boxAt } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  type TextAt,
  typeset,
  visible,
  written,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, mixAll, smooth, smoother, within } from "../../../math/motion";
import { type Radii, roundedBox } from "../../../math/outline";
import { HALF, HALF_WORD } from "../../../math/parts";
import { MOST_COPIES, NUMBER, PAYS, TOGETHER } from "./bank";
import {
  HEADS,
  MONEY,
  NOTES,
  type OnWay,
  ROWS,
  type Row,
  type Shot,
  SIDES,
  type Side,
  SUMS,
  type Trip,
} from "./film";
import type { Form, Places } from "./form";
import type { Tone } from "./tones";

type Text = Label<Tone>;
const PERSON = { ada: "Ada", bo: "Bo" } as const satisfies Record<Side, string>;
/** So many copies came. */
const COPIES = Array.from({ length: MOST_COPIES }, (_, i) => i + 1);

/** A box from its left end to its right end. `inner`: the radius at the end that another box can touch. */
const half = (
  key: string,
  [left, right]: readonly [left: number, right: number],
  top: number,
  height: number,
  radius: number,
  touches: "left" | "right" | "none",
  inner: number,
  tone: Tone,
  light: number,
  strength: number,
): Surface<Tone> => {
  const [atLeft, atRight] = [
    touches === "left" ? inner : radius,
    touches === "right" ? inner : radius,
  ];
  const radii: Radii = [atLeft, atRight, atRight, atLeft];
  return {
    key,
    outline: roundedBox([(left + right) / 2, top + height / 2], [right - left, height], radii),
    tone,
    light,
    strength,
  };
};

/** What the person has in the last step. */
export interface Own {
  /** So many copies came. */
  readonly copies: number;
  /**
   * A click on the group of Ada's banks. All of them send together, because they are one bank that
   * does not know in which row it is.
   */
  readonly again: Omit<Area, "corners">;
}

export function draw(form: Form, shot: Shot, own?: Own): Drawing<Tone> {
  const { radius, rim, edge, one, two, three } = form;
  const [second, third] = [within(shot.more, 0, 1), within(shot.more, 1, 2)];
  const places: Places = mixAll(mixAll(one, two, smoother(second)), three, smoother(third));
  const { tops, bank, person, money, tile, lanes, pill, note } = places;
  const [width, height] = bank;
  const leftOf = { ada: places.ada, bo: places.bo } as const satisfies Record<Side, number>;
  const alone = 1 - smooth(within(shot.more, 0, 0.4));
  const asRows = smooth(within(shot.more, 0.6, 1));
  // A row that comes out goes over the words below the row before it. So these words are away then.
  const comesOut = shot.more - Math.floor(shot.more);
  const below = 1 - smooth(Math.min(within(comesOut, 0, 0.1), 1 - within(comesOut, 0.6, 1)));
  const numbered = smoother(shot.numbered);
  const cover = smooth(shot.cover);
  const [from, to] = [leftOf.ada + width + rim, leftOf.bo - rim];

  const rows = ROWS.map((row) => {
    const now = shot.rows[row];
    const top = tops[row];
    // A row comes out from behind the row before it, so its words wait until it is out.
    const [there, words] =
      row === 0
        ? [1, 1]
        : [
            smooth(within(shot.more, row - 1, row - 0.8)),
            smooth(within(shot.more, row - 0.4, row)),
          ];
    const banks = SIDES.map((side) => partsOfBank(row, side, top, there, words));

    /** A message or an answer. It comes out from behind a bank and goes behind the other one. */
    const onWay = (name: Trip, way: OnWay) => {
      const isMessage = name === "message";
      const wide = isMessage ? pill.money + numbered * pill.number : pill.answer;
      const stops = [
        from - wide / 2 - 1,
        (from + to) / 2,
        to - form.door - wide / 2,
        to + wide / 2 + 1,
      ] as const;
      const i = Math.min(Math.floor(way.at), 2);
      const across = mix(stops[i] ?? 0, stops[i + 1] ?? 0, way.at - i);
      const x = isMessage ? across : from + to - across;
      const middle = top + lanes[name];
      const seen = way.there * words * (row === 0 ? 1 - cover : 1);
      const [left, right] = [x - wide / 2, x + wide / 2];
      const light = way.light;
      const upper = middle - pill.height / 2;
      const text = (
        key: string,
        at: number,
        size: number,
        halfWidth: number,
        content: string,
        strength: number,
      ): Text => {
        // The words are away before the bank covers them.
        const free = Math.min(at - halfWidth - from, to - at - halfWidth);
        return typeset<Tone>(
          `${name} ${row} ${key}`,
          [at, middle + (isMessage ? HALF : HALF_WORD) * size],
          content,
          inkOn(light),
          "name",
          {
            anchor: "middle",
            size,
            strength: smooth(within(seen, 0.3, 1)) * smooth(within(free, 0, 1)) * strength,
          },
        );
      };
      const part = (key: string, ends: readonly [number, number], tone: Tone, strength: number) =>
        half(
          `${name} ${row} ${key}`,
          ends,
          upper,
          pill.height,
          pill.height / 2,
          key === "money" && numbered > 0 ? "right" : key === "number" ? "left" : "none",
          mix(pill.height / 2, 0.4, numbered),
          tone,
          light,
          strength,
        );
      if (!isMessage) {
        return {
          surfaces: [part("all", [left, right], "number", seen)],
          labels: [
            text("yes", x, pill.words, wide / 2 - 1.5, "got it", afterOther(1 - shot.numbered)),
            text(
              "number",
              x,
              pill.words,
              wide / 2 - 1.5,
              `got ${NUMBER}`,
              afterOther(shot.numbered),
            ),
          ],
          number: right,
        };
      }
      const cut = left + pill.money;
      return {
        surfaces: [
          part("money", [left, cut - 0.15 * numbered], "money", seen),
          part(
            "number",
            [cut + 0.15 * numbered, right],
            "number",
            seen * smooth(within(numbered, 0, 0.3)),
          ),
        ],
        labels: [
          text("money", left + pill.money / 2 + 0.3, pill.size, pill.money / 2 - 1, `${PAYS}`, 1),
          text(
            "number",
            right - pill.number / 2 - 0.3,
            pill.size,
            pill.number / 2 - 1,
            `${NUMBER}`,
            afterOther(shot.numbered),
          ),
        ],
        number: right,
      };
    };
    const [message, answer] = [
      onWay("message", now.trips.message),
      onWay("answer", now.trips.answer),
    ];
    const equal: Line<Tone> = {
      key: `equal ${row}`,
      points: [
        [message.number, top + lanes.message],
        [leftOf.bo, top + lanes.message],
      ],
      width: 0.6,
      tone: "text",
      strength: smooth(within(now.equal, 0.7, 1)) * words,
    };
    const beside = [
      ...HEADS.map((head) =>
        written(
          `head ${row} ${head}`,
          form.head,
          head,
          "text",
          afterOther(now.head[head]) * words * asRows,
          top,
        ),
      ),
      written(
        `together ${row}`,
        form.together,
        "together",
        "text",
        afterOther(SUMS.reduce((sum, key) => sum + (now.sum[key] ?? 0), 0)) * words * asRows,
        top,
      ),
      ...SUMS.map((sum) =>
        written(
          `sum ${row} ${sum}`,
          form.sum,
          `${sum}`,
          sum === TOGETHER ? "answer" : "text",
          afterOther(now.sum[sum] ?? 0) * words * asRows,
          top,
        ),
      ),
      ...COPIES.map((count) =>
        written(
          `copies ${row} ${count}`,
          form.copies,
          count === 1 ? "1 copy" : `${count} copies`,
          "text",
          count === own?.copies ? words : 0,
          top,
        ),
      ),
    ];
    return {
      surfaces: [
        ...message.surfaces,
        ...answer.surfaces,
        ...banks.flatMap(({ surfaces }) => surfaces),
      ],
      lines: [equal],
      labels: [
        ...message.labels,
        ...answer.labels,
        ...banks.flatMap(({ labels }) => labels),
        ...beside,
      ],
    };
  });

  /** A bank: a box with the money of a person, and a place for the number of the message. */
  function partsOfBank(row: Row, side: Side, top: number, there: number, words: number) {
    const now = shot.rows[row].banks[side];
    const isAda = side === "ada";
    const left = leftOf[side];
    const seen = !isAda && row === 0 ? 1 - cover : 1;
    const joined = smoother(shot.joined[side]);
    const inner = mix(radius, 0.4, joined);
    const gap = mix(tile.gap, 0.3, joined);
    const right = left + width;
    // The money is at the outer end. The number is at the end where the messages are.
    const rest = numbered * (tile.width + gap);
    const cash = isAda ? ([left, right - rest] as const) : ([left + rest, right] as const);
    const place = isAda
      ? ([right - tile.width, right] as const)
      : ([left, left + tile.width] as const);
    const light = smooth(now.light);
    // The person, the money and the number stand on one line.
    const line = top + height / 2 + HALF * money.size;
    const text = (
      key: string,
      x: number,
      size: number,
      anchor: TextAt["anchor"],
      content: string,
      strength: number,
    ): Text =>
      typeset<Tone>(`${side} ${row} ${key}`, [x, line], content, inkOn(light), "name", {
        anchor,
        size,
        strength: strength * words * afterOther(seen),
      });
    const surfaces: readonly Surface<Tone>[] = [
      boxAt<Tone>(
        `bank ${row} ${side}`,
        [left - rim, top - rim],
        [width + 2 * rim, height + 2 * rim],
        radius + rim,
        "bank",
        { strength: there },
      ),
      half(
        `money ${row} ${side}`,
        cash,
        top,
        height,
        radius,
        isAda ? "right" : "left",
        inner,
        "money",
        light,
        there,
      ),
      half(
        `number ${row} ${side}`,
        place,
        top,
        height,
        radius,
        isAda ? "left" : "right",
        inner,
        "number",
        light,
        there * smooth(now.number) * smooth(within(numbered, 0.5, 1)),
      ),
    ];
    const labels: readonly Text[] = [
      text("person", cash[0] + person.x, person.size, "start", PERSON[side], 1),
      ...MONEY[side].map((amount) =>
        text(
          `${amount}`,
          cash[1] - money.x,
          money.size,
          "end",
          `${amount}`,
          afterOther(now.money[amount] ?? 0),
        ),
      ),
      text(
        "number",
        (place[0] + place[1]) / 2,
        tile.size,
        "middle",
        `${NUMBER}`,
        afterOther(now.number) * afterOther(shot.numbered),
      ),
      ...NOTES.map((words_) =>
        typeset<Tone>(
          `note ${row} ${side} ${words_}`,
          [left + width / 2, top + note.down],
          words_,
          "text",
          "name",
          {
            anchor: "middle",
            size: note.size,
            strength: afterOther(now.note[words_]) * words * below,
          },
        ),
      ),
    ];
    return { surfaces, labels };
  }

  const [top] = tops;
  const same = smooth(shot.same) * asRows;
  const bandAt: Place = [leftOf.ada - edge, top - edge];
  const lowest = mix(tops[1], tops[2], smoother(third));
  const bandSize = [width + 2 * edge, lowest + note.down + form.bandEnd - top + edge] as const;
  const band = boxAt<Tone>("band", bandAt, bandSize, radius + edge, "group", { strength: same });
  const coverAt: Place = [from + rim, top - rim];
  const coverSize = [leftOf.bo + width + rim - from - rim, height + 2 * rim] as const;
  return {
    boxes: [],
    surfaces: visible([
      band,
      ...[...rows].reverse().flatMap(({ surfaces }) => surfaces),
      boxAt<Tone>("cover", coverAt, coverSize, radius + rim, "cover", { strength: cover }),
    ]),
    lines: visible(rows.flatMap(({ lines }) => lines)),
    dots: [],
    labels: visible([
      ...rows.flatMap(({ labels }) => labels),
      ...SIDES.map((side) =>
        typeset<Tone>(
          `name ${side}`,
          [leftOf[side], top - form.name.up],
          `${PERSON[side]}'s bank`,
          "text",
          "name",
          { anchor: "start", size: form.name.size, strength: alone },
        ),
      ),
      typeset<Tone>(
        "cover ?",
        [coverAt[0] + coverSize[0] / 2, top + height / 2 + HALF * form.cover.size],
        "?",
        "text",
        "name",
        { anchor: "middle", size: form.cover.size, strength: afterOther(shot.cover) },
      ),
      ...SUMS.map((sum) =>
        written(
          `alone ${sum}`,
          form.alone,
          [
            { text: "together ", tone: "text" },
            { text: `${sum}`, tone: sum === TOGETHER ? "answer" : "text" },
          ],
          "text",
          afterOther(shot.rows[0].sum[sum] ?? 0) * alone,
        ),
      ),
    ]),
    areas: own === undefined ? [] : [{ ...own.again, corners: band.outline }],
  };
}
