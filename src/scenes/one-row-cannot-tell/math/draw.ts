/** The picture: a story with the places of one form. */
import {
  type Area,
  type Drawing,
  type Label,
  type Paint,
  type Surface,
  typeset,
  visible,
} from "../../../math/drawing";
import { drawTile, outlineOf } from "../../../math/tile";
import { type Form, type Layout, layoutOf } from "./places";
import type { Shown, Story } from "./story";
import { CODE, FLIES, namesOf, PILOTS } from "./tables";

/** What a color means in this scene. */
export type Tone = "pilot" | "flight" | "answer" | "text" | "dark" | "muted" | "empty";

const text = typeset<Tone>;

interface Drawn {
  readonly surfaces: readonly Surface<Tone>[];
  readonly labels: readonly Label<Tone>[];
}

export function draw(form: Form, story: Story, pick: number): Drawing<Tone> {
  const at = layoutOf(form, story.together);
  const parts = [...drawRows(at, story), ...drawNone(at)];
  return {
    boxes: [],
    surfaces: visible(parts.flatMap(({ surfaces }) => surfaces)),
    lines: [],
    dots: [],
    labels: visible([
      ...parts.flatMap(({ labels }) => labels),
      ...drawHeads(form, at),
      ...drawAnswers(form, story),
    ]),
    areas: story.free ? areasOf(at, pick) : [],
  };
}

const look = (tone: Tone, shown: Shown | undefined) => ({
  tone,
  light: shown?.light ?? 0,
  gone: shown?.gone ?? 0,
  strength: 1,
});

const drawRows = (at: Layout, { pilots, flights }: Story): readonly Drawn[] => [
  ...at.pilots.map((tile, i) =>
    drawTile<string, Tone>(`pilot-${i}`, tile, { ...PILOTS[i] }, look("pilot", pilots[i])),
  ),
  ...at.flights.map((tile, j) =>
    drawTile<string, Tone>(`flight-${j}`, tile, { ...FLIES[j] }, look("flight", flights[j])),
  ),
];

/** Words say that a pilot has no flight, because nobody sees what is only missing. They have no tile: this is not a row. */
const drawNone = ({ none, shown }: Layout): readonly Drawn[] =>
  none.map(({ pilot, tile }) => {
    const words = { none: "no flight" };
    const look = { tone: "empty", light: 0, strength: shown } as const;
    return {
      surfaces: [],
      labels: drawTile<string, Tone>(`none-${pilot}`, tile, words, look).labels,
    };
  });

/** The names of the two tables. */
const drawHeads = ({ head }: Form, { tables }: Layout): readonly Label<Tone>[] =>
  (["pilot", "flies"] as const).map((name, n) => {
    const [x, y] = tables[n] ?? [0, 0];
    return text(`table-${name}`, [x, y - head.up], name, "text", "name", {
      anchor: "start",
      size: head.size,
    });
  });

/** The answer of the filter, and the right answer. Only the right names are cream. Beside them, the other names are quiet. */
const drawAnswers = (form: Form, { wrong, right }: Story): readonly Label<Tone>[] => {
  const quieter = { from: "text", to: "muted", k: right.strength } as const;
  const answers: readonly (Story["wrong"] & {
    readonly key: string;
    readonly words: string;
    readonly tone: Paint<Tone>;
  })[] = [
    { key: "wrong", words: `The filter “not ${CODE}” finds`, tone: quieter, ...wrong },
    { key: "right", words: `Never flew ${CODE}`, tone: "answer", ...right },
  ];
  return answers.flatMap(({ key, words, tone, pilots, strength }, n) => {
    const [x, y] = form.answers[n] ?? [0, 0];
    const more = { anchor: "start" as const, strength };
    return [
      text(`${key}-question`, [x, y], words, "muted", "note", { ...more, size: form.question }),
      text(`${key}-names`, [x, y + form.names.down], namesOf(pilots), tone, "title", {
        ...more,
        size: form.names.size,
      }),
    ];
  });
};

/** Each flight is a place for a click. A second click brings it back. */
const areasOf = ({ flights }: Layout, pick: number): readonly Area[] =>
  flights.map((tile, j): Area => {
    const pressed = pick === j + 1;
    return {
      key: `take-${j}`,
      corners: outlineOf(tile),
      label: `Take away the flight ${Object.values(FLIES[j] ?? {}).join(" ")}`,
      pressed,
      tabStop: true,
      set: { pick: pressed ? 0 : j + 1 },
    };
  });
