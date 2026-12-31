/** The picture of a shot, in one of the two forms. */

import { boxAt, cornersOf } from "../../../math/cards";
import {
  type Area,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Paint,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, within } from "../../../math/motion";
import {
  HEADS,
  NEWEST,
  PASTS,
  type Past,
  SAYS,
  type Said,
  type Shot,
  SIDES,
  type Side,
  VERDICTS,
  WRITER_AT,
  WRITES,
  type Write,
} from "./film";
import type { Form, TextAt } from "./form";
import { CUTS, MACHINES, type Machine, VALUES } from "./split";
import type { Tone } from "./tones";

type Text = Label<Tone>;

/** A click area: it cuts the connection after so many machines, or it asks a machine. */
export type OwnArea = Omit<Area, "corners"> &
  ({ readonly cut: (typeof CUTS)[number] } | { readonly machine: Machine });

const WORDS_OF_WRITE = {
  asks: (value: string) => `write ${value}`,
  done: (value: string) => `write ${value}: done`,
  refused: (value: string) => `write ${value}: refused`,
} as const satisfies Record<Write, (value: string) => string>;

const written = (
  key: string,
  { at, anchor, size, style }: TextAt,
  words: Parameters<typeof typeset<Tone>>[2],
  tone: Paint<Tone>,
  strength: number,
  down = 0,
): Text => typeset<Tone>(key, shifted(at, 0, down), words, tone, style, { anchor, size, strength });

/** `areas`: what the person can click. */
export function draw(form: Form, shot: Shot, areas: readonly OwnArea[] = []): Drawing<Tone> {
  const { radius, rim, edge, one, two, says } = form;
  const apart = smoother(shot.apart);
  const [width, height] = [
    mix(one.size[0], two.size[0], apart),
    mix(one.size[1], two.size[1], apart),
  ];
  /** Each cut at the left of a machine puts it to the right, and each cut at its right puts it to the left. */
  const leftOf = (machine: Machine): number => {
    const shift = CUTS.reduce(
      (sum, cut) => sum + smoother(shot.cut[cut]) * (machine < cut ? -0.5 : 0.5),
      0,
    );
    const at = ({ left, pitch, gap }: Form["one"]): number => left + machine * pitch + shift * gap;
    return mix(at(one), at(two), apart);
  };
  /** The second row comes out from behind the first one. */
  const topOf = (past: Past): number =>
    mix(one.top, two.top + PASTS.indexOf(past) * two.down, apart);
  const word = {
    x: mix(one.word.x, two.word.x, apart),
    down: mix(one.word.down, two.word.down, apart),
    size: mix(one.word.size, two.word.size, apart),
  };
  const cover = smooth(shot.cover);
  /** A cover can hide the left side of the first row, and nothing else. */
  const seenOf = (machine: Machine): number => (machine <= shot.sides.left.to ? 1 - cover : 1);
  const alone = 1 - smooth(within(shot.apart, 0, 0.4));
  const asPair = smooth(within(shot.apart, 0.6, 1));

  /** From the left end of the first machine of a side to the right end of its last machine. */
  const extentOf = (side: Side): readonly [left: number, width: number] => {
    const { from, to } = shot.sides[side];
    const [first, last] = [MACHINES[from], MACHINES[to]];
    if (first === undefined || last === undefined) {
      return [leftOf(4) + width, 0];
    }
    return [leftOf(first), leftOf(last) + width - leftOf(first)];
  };

  /** The value that the right side says, or has said last. */
  const answer = VALUES.find((value) => shot.sides.right.says[value] >= 0.5) ?? "";

  const rows = PASTS.map((past) => {
    const row = shot.rows[past];
    const isFirst = past === "moved";
    const top = topOf(past);
    const down = PASTS.indexOf(past) * two.down;
    // The second row starts behind the first one, so its words wait until it is out.
    const there = isFirst ? 1 : smooth(within(row.there, 0, 0.2));
    const words = isFirst ? 1 : smooth(within(shot.apart, 0.6, 1)) * there;
    const network = MACHINES.slice(1).flatMap((machine): readonly Line<Tone>[] => {
      const cut = CUTS[machine - 1];
      const before = MACHINES[machine - 1];
      if (cut === undefined || before === undefined) {
        return [];
      }
      // Below the words, so that a line and a word are never one mark.
      const y = top + 0.82 * height;
      const [from, to] = [leftOf(before) + width, leftOf(machine)];
      const broken = smoother(shot.cut[cut]);
      // The two ends of a broken line go back to their machines.
      const end = mix((to - from) / 2, rim + 1, broken);
      const part = (name: string, of: Machine, start: number, stop: number): Line<Tone> => ({
        key: `line ${past} ${cut} ${name}`,
        points: [
          [start, y],
          [stop, y],
        ],
        width: 0.7,
        tone: "text",
        strength: isFirst ? seenOf(of) : there,
      });
      return [part("left", before, from, from + end), part("right", machine, to - end, to)];
    });
    const machines = MACHINES.map((machine) => {
      const at: Place = [leftOf(machine), top];
      const asked = isFirst ? smooth(shot.asked[machine]) : 0;
      const box = (key: string, space: number, tone: Tone, light: number, strength: number) =>
        boxAt<Tone>(
          `${key} ${past} ${machine}`,
          shifted(at, -space, -space),
          [width + 2 * space, height + 2 * space],
          radius + space,
          tone,
          { light, strength },
        );
      const seen = isFirst ? seenOf(machine) : 1;
      const surfaces: readonly Surface<Tone>[] = [
        box("machine", rim, "machine", 0, there),
        box("asked", rim, "read", 1, asked),
        box("copy", 0, "copy", 1, there),
      ];
      const labels = VALUES.map((value) =>
        typeset<Tone>(
          `${past} ${machine} ${value}`,
          shifted(at, word.x, word.down),
          value,
          "dark",
          "name",
          {
            anchor: "start",
            size: word.size,
            strength: afterOther(row.has[machine][value]) * words * afterOther(seen),
          },
        ),
      );
      return { surfaces, labels };
    });
    const beside = [
      ...HEADS.map((head) =>
        written(
          `head ${past} ${head}`,
          two.head,
          head,
          "text",
          afterOther(row.head[head]) * asPair,
          down,
        ),
      ),
      ...VALUES.map((value) =>
        written(
          `newest ${past} ${value}`,
          two.newest,
          value,
          "answer",
          afterOther(row.newest[value]) * asPair,
          down,
        ),
      ),
      ...VERDICTS.map((verdict) =>
        written(
          `verdict ${past} ${verdict}`,
          two.verdict,
          two.verdict.isSentence && verdict !== "no help" ? `${answer} is ${verdict}` : verdict,
          "text",
          afterOther(row.verdict[verdict]),
          down,
        ),
      ),
    ];
    return {
      surfaces: machines.flatMap(({ surfaces }) => surfaces),
      labels: [...machines.flatMap(({ labels }) => labels), ...beside],
      network,
    };
  });
  const [first, second] = [rows[0], rows[1]];

  const saysTop = mix(says.top.one, says.top.two, apart);
  const tiles = SIDES.map((side) => {
    const [left, wide] = extentOf(side);
    const { says: said, write, from, to } = shot.sides[side];
    const total = SAYS.reduce((sum, key) => sum + said[key], 0);
    const bright = VALUES.reduce((sum, value) => sum + said[value], 0);
    const middle = left + wide / 2;
    // It comes down from behind the machines.
    const k = smoother(total);
    const at: Place = [
      left,
      mix(topOf("moved") + height - says.height - 1, saysTop, shot.apart > 0 ? 1 : k),
    ];
    const surface = boxAt<Tone>(`says ${side}`, at, [wide, says.height], radius, "read", {
      light: total > 0 ? bright / total : 0,
      strength: smooth(within(total, 0, 0.3)),
    });
    const shown = (key: Said): number => afterOther(said[key]);
    const ink = inkOn(bright);
    const line = (key: string, words: string, down: number, size: number, strength: number): Text =>
      typeset<Tone>(`says ${side} ${key}`, [middle, at[1] + down], words, ink, "name", {
        anchor: "middle",
        size,
        strength,
      });
    const down = says.height / 2 + 0.33 * says.size;
    const labels = [
      ...(["?", ...VALUES] as const).map((key) => line(key, key, down, says.size, shown(key))),
      ...says.lines.map(({ words, down: lower }) =>
        line(words, words, lower, says.noAnswer, shown("no answer")),
      ),
    ];
    const isLeft = side === "left";
    const [start, end] = [leftOf(0), leftOf(4) + width];
    const writes = WRITES.map((key) =>
      typeset<Tone>(
        `write ${side} ${key}`,
        [isLeft ? start : end, topOf("moved") - form.write.up],
        WORDS_OF_WRITE[key](WRITER_AT[side]),
        "text",
        "name",
        {
          anchor: isLeft ? "start" : "end",
          size: form.write.size,
          strength: afterOther(write[key]) * alone,
        },
      ),
    );
    const count = typeset<Tone>(
      `count ${side}`,
      [left, form.count.y],
      `${to - from + 1} of ${MACHINES.length}`,
      "text",
      "name",
      {
        anchor: "start",
        size: form.count.size,
        strength: wide > 0 ? smooth(shot.counts) : 0,
      },
    );
    return { surface, labels: [...labels, ...writes, count] };
  });

  const [rightAt, rightWidth] = extentOf("right");
  const same = smooth(shot.same) * asPair;
  const band = boxAt<Tone>(
    "band",
    [rightAt - edge, topOf("moved") - edge],
    [rightWidth + 2 * edge, saysTop + says.height - topOf("moved") + 2 * edge],
    radius + edge,
    "group",
    { strength: same },
  );
  const equals = MACHINES.slice(3).map((machine): Line<Tone> => {
    const x = leftOf(machine) + width / 2;
    return {
      key: `equal ${machine}`,
      points: [
        [x, topOf("moved") + height + rim],
        [x, topOf("nobody") - rim],
      ],
      width: 0.5,
      tone: "text",
      strength: same,
    };
  });

  const [leftAt, leftWidth] = extentOf("left");
  const top = topOf("moved");
  return {
    boxes: [],
    surfaces: visible([
      band,
      ...tiles.map(({ surface }) => surface),
      ...(second?.surfaces ?? []),
      ...(first?.surfaces ?? []),
      boxAt<Tone>(
        "cover",
        [leftAt - rim, top - rim],
        [leftWidth + 2 * rim, height + 2 * rim],
        radius + rim,
        "cover",
        { strength: cover },
      ),
    ]),
    lines: visible([...rows.flatMap(({ network }) => network), ...equals]),
    dots: [],
    labels: visible([
      ...rows.flatMap(({ labels }) => labels),
      ...tiles.flatMap(({ labels }) => labels),
      typeset<Tone>(
        "cover ?",
        [leftAt + leftWidth / 2, top + height / 2 + 0.33 * form.cover.size],
        "?",
        "text",
        "name",
        { anchor: "middle", size: form.cover.size, strength: afterOther(shot.cover) },
      ),
      ...NEWEST.map((newest) =>
        written(
          `newest ${newest}`,
          form.newest,
          [
            { text: "newest: ", tone: "text" },
            { text: newest, tone: "answer" },
          ],
          "text",
          afterOther(shot.newest[newest]) * alone,
        ),
      ),
    ]),
    areas: areas.map((area): Area => {
      const { key, label, tabStop, set, pressed } = area;
      const [from, to] =
        "cut" in area
          ? [leftOf(MACHINES[area.cut - 1] ?? 0) + width, leftOf(MACHINES[area.cut] ?? 0)]
          : [leftOf(area.machine), leftOf(area.machine) + width];
      const inside = form.reach - (one.pitch - one.size[0]) / 2;
      const space = "cut" in area ? inside : -inside;
      return {
        key,
        label,
        tabStop,
        set,
        ...(pressed === undefined ? {} : { pressed }),
        corners: cornersOf([from - space, top - rim], [to - from + 2 * space, height + 2 * rim]),
      };
    }),
  };
}
