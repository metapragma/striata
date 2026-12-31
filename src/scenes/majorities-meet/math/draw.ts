/** The picture of a shot, in one of the two forms. */

import { boxAt, cornersOf, textIn } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Part,
  type Place,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { COPIES, type Copy, VALUE_IDS, VALUES, type ValueId } from "./copies";
import { SAID, SAID_IDS, type Shot, type Sum } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** The sentence about two groups. Each number has the color of its group. */
function wordsOf(said: string | Sum): string | readonly Part<Tone>[] {
  if (typeof said === "string") {
    return said;
  }
  const { written, read, copies } = said;
  return [
    { text: `${written}`, tone: "copy" },
    { text: " + ", tone: "text" },
    { text: `${read}`, tone: "read" },
    { text: written + read > copies ? " is more than " : " is not more than ", tone: "text" },
    { text: `${copies}`, tone: "text" },
  ];
}

/** A click area for one copy. */
export type CopyArea = Omit<Area, "corners"> & { readonly copy: Copy };

/** `own`: the choice of the person, if the person can click. */
export function draw(
  form: Form,
  shot: Shot,
  own: { readonly sum: Sum | null; readonly areas: readonly CopyArea[] } | null = null,
): Drawing<Tone> {
  const { width, radius, rim, edge, copy: copyTile, read: readTile } = form;
  const leftOf = (slot: number): number => form.left + slot * form.pitch;
  /** The base and its number. While a copy changes, the old words go and then the new ones come. */
  const value = (
    key: string,
    place: Place,
    tile: Form["copy"],
    weights: Shot["has"][Copy],
    tone: Paint<Tone>,
    strength: number,
  ): readonly Text[] =>
    VALUE_IDS.flatMap((id) => {
      const shown = afterOther(weights[id]) * strength;
      const { base, version } = VALUES[id];
      return [
        textIn<Tone>(`${key} ${base}`, place, width, tile.base, base, tone, shown),
        textIn<Tone>(
          `${key} ${version}`,
          place,
          width,
          tile.version,
          `${version}`,
          tone,
          shown * smooth(shot.versions),
        ),
      ];
    });

  const isOnWay = COPIES.some((copy) => !Number.isInteger(shot.slot[copy]));
  const columns = COPIES.map((copy) => {
    const left = leftOf(shot.slot[copy]);
    const [off, light] = [smooth(shot.off[copy]), shot.light[copy]];
    const at: Place = [left, copyTile.top];
    const k = smoother(shot.read[copy]);
    // The answer comes down from behind the copy.
    const answer: Place = [left, mix(copyTile.top + 2, readTile.top, k)];
    const [middle, end] = [left + width / 2, copyTile.top + copyTile.height + rim];
    const line: Line<Tone> = {
      key: `line ${copy}`,
      points: [
        [middle, end],
        [middle, Math.max(end, answer[1])],
      ],
      width: 0.5,
      tone: "text",
      strength: smooth(within(k, 0.6, 1)),
    };
    const frame = boxAt<Tone>(
      `machine ${copy}`,
      [left - rim, copyTile.top - rim],
      [width + 2 * rim, copyTile.height + 2 * rim],
      radius + rim,
      "machine",
      { light: 0 },
    );
    const surfaces: readonly Surface<Tone>[] = [
      boxAt<Tone>(`answer ${copy}`, answer, [width, readTile.height], radius, "read", {
        strength: smooth(within(k, 0, 0.3)),
      }),
      boxAt<Tone>(`hole ${copy}`, at, [width, copyTile.height], radius, "hole", {
        light: 0,
        // It is there before the copy goes, so the answer never shows through.
        strength: smooth(within(shot.off[copy], 0, 0.3)),
      }),
      boxAt<Tone>(`copy ${copy}`, at, [width, copyTile.height], radius, "copy", {
        light,
        strength: 1 - off,
      }),
    ];
    const ink: Paint<Tone> = off > 0.5 ? "muted" : inkOn(light);
    const labels: readonly Text[] = [
      ...value(`copy ${copy}`, at, copyTile, shot.has[copy], ink, 1),
      textIn<Tone>(`off ${copy}`, at, width, form.off, "off", "muted", smooth(within(off, 0.5, 1))),
      textIn<Tone>(`lock ${copy}`, at, width, form.off, "locked", ink, smooth(shot.locked[copy])),
      ...value(
        `answer ${copy}`,
        answer,
        readTile,
        shot.got[copy],
        "dark",
        smooth(within(k, 0.6, 1)),
      ),
    ];
    // A machine that changes its place goes over the others, if it goes to the right.
    const moves = isOnWay && shot.slot[copy] > copy;
    return { line, frame, surfaces, labels, moves };
  });
  const [still, onWay] = [columns.filter((one) => !one.moves), columns.filter((one) => one.moves)];

  /** The empty places of the reader. They stay when the machines move. */
  const places = COPIES.map((slot) =>
    boxAt<Tone>(
      `place ${slot}`,
      [leftOf(slot), readTile.top],
      [width, readTile.height],
      radius,
      "machine",
      { light: 0 },
    ),
  );
  /** A band around the places from `from` to `to`, from the top of a row to the end of a row. */
  const band = (
    key: string,
    [from, to]: readonly [from: number, to: number],
    [upper, lower]: readonly [upper: Form["copy"], lower: Form["copy"]],
    strength: number,
  ): Surface<Tone> => {
    const last = leftOf(COPIES.length - 1) + width;
    // A band without a place is at the end of the row, not outside of it.
    const [start, stop] = [Math.min(leftOf(from), last), leftOf(to) - form.pitch + width];
    return boxAt<Tone>(
      key,
      [start - edge, upper.top - edge],
      [Math.max(0, stop - start) + 2 * edge, lower.top + lower.height - upper.top + 2 * edge],
      radius + edge,
      "group",
      { strength: smooth(strength) },
    );
  };
  const { writeStrip, readStrip } = shot;

  const saying = (key: string, said: string | Sum, strength: number): Text =>
    typeset<Tone>(key, form.said.at, wordsOf(said), "text", "name", {
      anchor: "start",
      size: form.said.size,
      strength,
    });
  /** The value that the reader takes. An old one is quiet. */
  const answer = (key: string, id: ValueId, tone: Tone, weights: Shot["answer"]): Text =>
    typeset<Tone>(`${key} ${VALUES[id].base}`, form.answer.at, VALUES[id].base, tone, "big", {
      anchor: "end",
      size: form.answer.size,
      strength: afterOther(weights[id]),
    });
  const names = (["copy", "read"] as const).map((row) =>
    typeset<Tone>(
      `name ${row}`,
      form.names[row],
      row === "copy" ? "copies" : "read",
      "text",
      "name",
      { anchor: "start", size: form.names.size },
    ),
  );
  return {
    boxes: [],
    surfaces: visible([
      ...places,
      ...still.map(({ frame }) => frame),
      band("both", [readStrip.from, writeStrip.to], [copyTile, readTile], shot.joint),
      band("write", [writeStrip.from, writeStrip.to], [copyTile, copyTile], writeStrip.strength),
      band("read", [readStrip.from, readStrip.to], [readTile, readTile], readStrip.strength),
      ...still.flatMap(({ surfaces }) => surfaces),
    ]),
    lines: visible(still.map(({ line }) => line)),
    dots: [],
    labels: visible([
      ...names,
      ...still.flatMap(({ labels }) => labels),
      ...SAID_IDS.map((id) => saying(`said ${id}`, SAID[id], afterOther(shot.said[id]))),
      ...(own?.sum ? [saying("own sum", own.sum, 1)] : []),
      ...VALUE_IDS.flatMap((id) => [
        answer("the answer", id, "answer", shot.answer),
        answer("the old answer", id, "muted", shot.oldAnswer),
      ]),
    ]),
    areas: (own?.areas ?? []).map(({ copy, ...area }) => ({
      ...area,
      corners: cornersOf(
        [leftOf(shot.slot[copy]) - rim, copyTile.top - rim],
        [width + 2 * rim, readTile.top + readTile.height - copyTile.top + 2 * rim],
      ),
    })),
    moving: {
      plates: [],
      surfaces: visible(onWay.flatMap(({ frame, surfaces }) => [frame, ...surfaces])),
      lines: visible(onWay.map(({ line }) => line)),
      labels: visible(onWay.flatMap(({ labels }) => labels)),
    },
  };
}
