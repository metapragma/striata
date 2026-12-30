import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type FirstModel, type FirstParams, model, type Reply } from "./math";
import { AROUND, shotOf } from "./math/film";
import { PEOPLE } from "./math/mix";
import { Overlay } from "./overlay";

type FirstBeat = Beat<FirstParams, FirstModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: FirstBeat["caption"]): FirstBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FirstBeat["caption"]): FirstBeat => ({
  duration,
  caption,
});

const three = "A shirt has three prices.";
const two = "Each person changes two of them.";
const turns = "Is this mix as good as taking turns?";

const uses = ({ good: { arrows } }: FirstModel): string =>
  `${arrows.shop.to} uses the price that ${arrows.shop.from} wrote.`;
const must = ({ good: { arrows } }: FirstModel): string =>
  `So ${arrows.shop.from}'s turn comes before ${arrows.shop.to}'s.`;
const onWeb = ({ good: { arrows } }: FirstModel): string =>
  `On the web, ${arrows.web.from} is before ${arrows.web.to}.`;
const inApp = ({ good: { arrows } }: FirstModel): string =>
  `In the app, ${arrows.app.from} is before ${arrows.app.to}.`;

const once = "Now put each person in one place.";
const stay = "Each price is one arrow.";
const who = "Who can take the first turn?";
const before = ({ said, before }: Reply): string => `Not ${said}. ${before} comes before ${said}.`;
const replyOne = ({ one }: FirstModel): string =>
  one.said === null
    ? "Look where the arrows go."
    : one.said === "nobody"
      ? "Somebody can. Look at the arrows."
      : one.before === null
        ? `Right, ${one.said}.`
        : before(one);
const winner = ({ good }: FirstModel): string => `No arrow goes to ${good.order?.[0]}.`;
const first = ({ good }: FirstModel): string => `${good.order?.[0]} goes first. Now ask again.`;
const next = ({ good }: FirstModel): string =>
  `${good.order?.[1]} is next, and ${good.order?.[2]} is last.`;
const row = "Now each arrow goes forward.";
const pass = "Steps in different rows can pass.";
const stays = "In one row, the order stays.";
const good = "It is as good as taking turns.";

const back = "Now change one thing in the mix.";
const change = ({ ring: { arrows } }: FirstModel): string =>
  `In the app, ${arrows.app.from} is now before ${arrows.app.to}.`;
const whoNow = "Who can take the first turn now?";
const replyTwo = ({ two }: FirstModel): string =>
  two.said === null ? each : two.said === "nobody" ? "Right, nobody can." : before(two);
const each = "An arrow goes to each of them.";
const along =
  (i: number) =>
  ({ around }: FirstModel): string =>
    `${i === AROUND.length - 1 ? "And " : ""}${around[i]?.from} comes before ${around[i]?.to}.`;
const ring = "The arrows make a ring.";
const pairs = "Any two arrows fit. Three do not.";
const none = "No order keeps all three arrows.";

const graph = "This is the precedence graph.";
const name = "A ring: not conflict serializable.";
const wrong = "With a ring, a price can be wrong.";

const explore = ({ turned, touched }: FirstModel): string =>
  turned.order !== null
    ? `No ring: ${turned.order[0]}, then ${turned.order[1]}, then ${turned.order[2]}.`
    : touched
      ? "A ring again. Nobody can be first."
      : "Can you open the ring?";

const ANSWERS = [...PEOPLE, "Nobody"];

/**
 * Who comes first in a mix of three transactions. Each price gives one arrow, from
 * the person who comes first there to the other one. The picture has no codes: an
 * arrow goes from the first step to the second one, and then the same names lie on
 * each other.
 */
export const scene = defineScene<FirstParams, FirstModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    one: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: who, min: 1, max: ANSWERS.length, options: ANSWERS },
    },
    two: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: whoNow, min: 1, max: ANSWERS.length, options: ANSWERS },
    },
    shop: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    web: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
    app: { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } },
  },
  steps: [
    {
      id: "mix",
      title: "Three people, three prices",
      controls: [],
      beats: [
        rest(2.4, three),
        ...[1, 2, 3, 4, 5, 6].map((i) => go(0.75, `step ${i}`, two)),
        rest(0.7, two),
        go(0.6, "turns", turns),
        rest(3, turns),
      ],
    },
    {
      id: "arrows",
      title: "Each price gives an arrow",
      controls: [],
      beats: [
        go(0.7, "shop", uses),
        rest(2.2, uses),
        go(1, "shop arrow", must),
        rest(1.9, must),
        go(0.6, "web", onWeb),
        go(1.1, "web arrow", onWeb),
        rest(1.2, onWeb),
        go(0.6, "app", inApp),
        go(1, "app arrow", inApp),
        rest(1.2, inApp),
      ],
    },
    {
      id: "graph",
      title: "Who can be first?",
      controls: ["one"],
      beats: [
        ...[
          go(1.4, "ready", once),
          go(1.9, "fly 1", once),
          rest(0.3, once),
          go(1.9, "fly 2", once),
          rest(0.3, stay),
          go(1.9, "fly 3", stay),
          rest(0.8, stay),
          go(0.6, "who", who),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, who), ask: "one" as const },
        go(0.5, "chosen", replyOne),
        rest(1.9, replyOne),
        go(0.5, "winner", winner),
        rest(1.5, winner),
        go(0.5, "next", first),
        rest(1.8, first),
        go(1.8, "row", next),
        rest(0.3, next),
        rest(1.9, row),
        go(2.2, "apart", pass),
        rest(0.3, pass),
        rest(2, stays),
        go(0.7, "order", good),
        rest(1, good),
        go(0.5, "started", good),
        rest(2.2, good),
      ],
    },
    {
      id: "ring",
      title: "One arrow turns",
      controls: ["two"],
      beats: [
        ...[
          go(2.3, "back", back),
          go(0.6, "app away", change),
          go(0.8, "app out", change),
          go(0.05, "app empty", change),
          go(0.8, "app first", change),
          go(0.8, "app second", change),
          go(0.8, "app turned", change),
          rest(1.4, change),
          go(0.6, "who now", whoNow),
        ].map((beat) => ({ ...beat, controls: [] })),
        { ...rest(12, whoNow), ask: "two" as const },
        go(0.5, "chosen now", replyTwo),
        rest(1.5, replyTwo),
        go(0.5, "each", each),
        rest(1.5, each),
        ...AROUND.flatMap((where, i) => {
          const caption = along(i);
          return [go(0.5, `around ${where}`, caption), rest(1.3, caption)];
        }),
        go(0.5, "ring", ring),
        rest(1.8, ring),
        rest(2.8, pairs),
        go(0.6, "stuck", none),
        rest(2.4, none),
      ],
    },
    {
      id: "name",
      title: "The name of this picture",
      controls: [],
      beats: [
        go(0.6, "graph", graph),
        rest(1.8, graph),
        go(0.6, "name", name),
        rest(3, name),
        go(0.6, "luck", wrong),
        rest(2.6, wrong),
      ],
    },
    {
      id: "try",
      title: "Turn the arrows",
      controls: ["shop", "web", "app"],
      beats: [{ ...go(0.6, "try", explore), controls: [] }, rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
