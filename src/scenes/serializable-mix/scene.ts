import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { type MixModel, type MixParams, model } from "./math";
import { CHOICES, SWAPS } from "./math/draw";
import { shotOf } from "./math/film";
import { Overlay } from "./overlay";

type MixBeat = Beat<MixParams, MixModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: MixBeat["caption"]): MixBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
/** The steps go out, and the grooves are empty. */
const clear = (duration: number, shot: string, caption: MixBeat["caption"]): MixBeat[] => [
  go(duration, shot, caption),
  go(0.05, `${shot}, empty`, caption),
];
const rest = (duration: number, caption: MixBeat["caption"]): MixBeat => ({ duration, caption });

/** The four steps of a mix come one after the other. */
const come = (each: number, name: string, caption: MixBeat["caption"]): MixBeat[] =>
  [1, 2, 3, 4].map((i) => go(each, `${name} ${i}`, caption));

const costs = (m: MixModel): string => `A shirt costs ${m.start}.`;
const agree = "At the end, both must agree.";
const ada = (m: MixModel): string => `Ada adds ${m.adds} to both prices.`;
const ben = "Then Ben halves both prices.";
const adaFirst = ({ adaFirst: { shop, web } }: MixModel): string =>
  `${shop} and ${web}. They agree.`;
const again = "The same again, but Ben goes first.";
const benFirst = ({ benFirst: { shop, web } }: MixModel): string =>
  `${shop} and ${web}. They agree, too.`;

const both = "Now their steps are mixed.";
const wrong = ({ wrong: { shop, web } }: MixModel): string =>
  `${shop} and ${web}. One shirt, two prices.`;

const another = "Another mix of the same steps.";
const good = ({ good: { shop, web } }: MixModel): string =>
  `${shop} and ${web}, like Ada first. Why?`;
const neighbours = "Three pairs are neighbours in time.";
const which = "Which swap changes no number?";
const chosen = ({ swap }: MixModel): string =>
  swap === "free"
    ? "Right, the one in the middle."
    : swap === "none"
      ? "Look at each pair."
      : "Not that one. Look why.";
const firstPair = ({ inTheWay }: MixModel): string =>
  `The first? The ${inTheWay.good} is in the way.`;
const lastPair = ({ inTheWay }: MixModel): string =>
  `The last? The ${inTheWay.good} is in the way, too.`;
const middle = "The middle: two different prices.";
const swaps = "They swap. No number changes.";
const oneByOne = "As if Ada went first, then Ben.";
const safe = "It slides apart, so it is safe.";

const more = "One more mix.";
const can = "Can this one slide apart?";
const reply = ({ first }: MixModel): string =>
  first === "nobody"
    ? "Right, it cannot. Look why."
    : first === null
      ? "It cannot. Look why."
      : `${first} cannot be first. Look why.`;
const web = ({ inTheWay }: MixModel): string => `Ada first? The ${inTheWay.web} is in the way.`;
const shop = ({ inTheWay }: MixModel): string => `Ben first? The ${inTheWay.shop} is in the way.`;
const nobody = "No order fits both. It is stuck.";
const twoPrices = ({ stuck: { shop, web } }: MixModel): string =>
  `And again two prices: ${shop} and ${web}.`;

const adds = ({ addsToo }: MixModel): string => `But if Ben adds ${addsToo}, they agree.`;
const warning = "Stuck is not always wrong.";

const goodAgain = "The good mix once more.";
const free = "The pair without a conflict swaps.";
const serial = "Now it is serial: Ada, then Ben.";
const name = "That mix is conflict serializable.";

/** A step tries to go before the step that is in its way. */
const tries = (shot: string, caption: MixBeat["caption"]): MixBeat[] => [
  go(0.5, `${shot} back`, caption),
  go(0.2, shot, caption),
  go(0.4, `${shot} back again`, caption),
  go(0.2, `${shot} again`, caption),
  rest(0.5, caption),
  go(0.35, `${shot} is stuck`, caption),
];

/**
 * When a mix of two transactions is safe. The picture has no codes: a step fills
 * its groove, so two steps on the same price cannot pass each other. The number
 * between them is the reason.
 */
export const scene = defineScene<MixParams, MixModel>({
  id: "serializable-mix",
  title: "Serializability: slide it apart",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "17, section 17.6",
    pages: [812, 819],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    swap: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Which swap changes no number?",
        min: 1,
        max: SWAPS.length,
        options: SWAPS,
      },
    },
    first: {
      initial: 0,
      snap: true,
      control: {
        kind: "answer",
        label: "Can this one slide apart?",
        min: 1,
        max: CHOICES.length,
        options: CHOICES,
      },
    },
  },
  steps: [
    {
      id: "one-by-one",
      title: "One after the other",
      controls: [],
      beats: [
        rest(2.2, costs),
        rest(2.6, agree),
        go(1.1, "ada shop", ada),
        rest(0.5, ada),
        go(1.1, "ada web", ada),
        rest(1.6, ada),
        go(1.1, "ben shop", ben),
        rest(0.4, ben),
        go(1.1, "ben web", ben),
        rest(0.4, ben),
        go(0.5, "ada first", adaFirst),
        rest(2.2, adaFirst),
        ...clear(1, "again", again),
        ...come(0.7, "ben", again),
        go(0.5, "ben first", benFirst),
        rest(2.4, benFirst),
      ],
    },
    {
      id: "mixed",
      title: "The steps are mixed",
      controls: [],
      beats: [
        ...clear(1, "same time", both),
        rest(0.6, both),
        ...come(0.85, "wrong", both),
        rest(0.4, both),
        rest(3.4, wrong),
      ],
    },
    {
      id: "swap",
      title: "Swap two steps",
      controls: ["swap"],
      beats: [
        ...[
          ...clear(1, "another", another),
          ...come(0.7, "good", another),
          rest(0.3, another),
          rest(2.6, good),
          go(0.4, "pair 1", neighbours),
          rest(0.7, neighbours),
          go(0.4, "pair 2", neighbours),
          rest(0.7, neighbours),
          go(0.4, "pair 3", neighbours),
          rest(0.7, neighbours),
          go(0.6, "which swap", which),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, which), ask: "swap" as const },
        go(0.4, "chosen", chosen),
        rest(1.2, chosen),
        ...tries("first pair", firstPair),
        rest(1.6, firstPair),
        ...tries("last pair", lastPair),
        rest(1.4, lastPair),
        go(0.5, "this swap", middle),
        rest(1.9, middle),
        go(1.9, "apart", swaps),
        rest(1.8, swaps),
        go(0.8, "safe", oneByOne),
        rest(1.8, oneByOne),
        rest(2.8, safe),
      ],
    },
    {
      id: "stuck",
      title: "One more mix",
      controls: ["first"],
      beats: [
        ...[...clear(1, "one more", more), ...come(0.7, "stuck", more), go(0.6, "can it", can)].map(
          (beat) => ({
            ...beat,
            controls: [],
          }),
        ),
        { ...rest(12, can), ask: "first" as const },
        go(0.4, "why", reply),
        rest(1.4, reply),
        ...tries("web", web),
        rest(1.5, web),
        ...tries("shop", shop),
        rest(1.5, shop),
        go(0.5, "nobody", nobody),
        rest(2.8, nobody),
        go(0.6, "prices", twoPrices),
        rest(2.4, twoPrices),
      ],
    },
    {
      id: "warning",
      title: "Stuck is a warning",
      controls: [],
      beats: [go(1.4, "ben adds", adds), rest(3, adds), rest(3.4, warning)],
    },
    {
      id: "name",
      title: "The name of such a mix",
      controls: [],
      beats: [
        ...clear(1, "last", goodAgain),
        ...come(0.45, "last", goodAgain),
        rest(0.6, goodAgain),
        go(1.4, "last apart", free),
        rest(0.8, free),
        go(0.7, "name", serial),
        rest(1.6, serial),
        rest(4, name),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
