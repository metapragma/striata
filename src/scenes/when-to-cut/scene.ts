import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { lightOf, model, SECONDS, type WhenModel, type WhenParams } from "./math";
import { Overlay } from "./overlay";

type WhenBeat = Beat<WhenParams, WhenModel>;

/** A beat with an even motion. The model gives each part its soft start and its soft end. */
const move = (
  duration: number,
  to: Partial<WhenParams>,
  caption: WhenBeat["caption"],
): WhenBeat => ({ duration, to, caption, ease: linear });

const rest = (duration: number, caption: WhenBeat["caption"]): WhenBeat => ({ duration, caption });

const table = "Pilots and flights, in one table.";
const each = ({ first }: WhenModel): string => `Each ${first.name} here is in ${first.base}.`;
const names = "The same name, the same base.";
const ids = "The same id, the same base, too.";
const luck = "Are both of them rules, or luck?";
const comes = ({ guest }: WhenModel): string => `A new pilot comes: a second ${guest.name}.`;
const people = "Two people can share a name.";
const takes = "So the table must take this row.";
const onlyLuck = "So the name was only luck.";

const again = ({ first }: WhenModel): string => `Go back, and try the id ${first.id}.`;
const twoBases = ({ first }: WhenModel): string => `Then pilot ${first.id} has two bases.`;
const never = "But a pilot has only one base.";
const refuses = "So the table must refuse this row.";
const decides = "The id decides the base.";
const decidesName = "And the id decides the name, too.";
const dependency = "This is a functional dependency.";
const proof = "No table can prove such a rule.";
const promise = "It is a promise about every row.";

const two = "Now take two rows of the table.";
const code = "They have the same code.";
const what = "What else must be equal, then?";
const nothing = "The code alone decides nothing.";
const noCopy = "Equal values alone are not a copy.";

const day = "Now let the day be the same, too.";
const pilot = "A flight on one day has one pilot.";
const theRest = "And the id decides the rest.";
const everything = "All must be equal: it is one row.";
const key = "Code and day together are a key.";

const id = "Now two rows with the same id.";
const some = "Name and base must be equal, too.";
const others = "But not the code, and not the day.";
const copy = "Some, but not all: this is a copy.";

const cut = "Cut here. Both parts keep the id.";
const pilotKey = "In this part, the id is a key.";
const flightKey = "In this one, code and day are.";
const noMore = "Here, the id decides nothing else.";
const onlyKeys = "In each part, only a key decides.";
const normal = "This is Boyce-Codd normal form.";
const back = "Back to two rows of the one table.";

/** The sentence says what must be equal. The word in the picture says what this means. */
const explore = ({ picked }: WhenModel): string => {
  if (picked === null) {
    return "Click columns to make them equal.";
  }
  const { more, result, isMore } = picked;
  switch (result) {
    case "nothing":
      return "Nothing else has to be equal.";
    case "everything":
      return isMore ? "Code and day are already enough." : everything;
    case "some":
      // If the person clicked the name and the base, too, the id still decides them.
      return more.length === 0
        ? "The id decides name and base."
        : more.length === 1
          ? `The ${more[0]} must be equal, too.`
          : "Name and base must be equal, too.";
  }
};

const PICK = { initial: 0, snap: true, control: { kind: "direct", min: 0, max: 1 } } as const;

/**
 * When to cut. The rows are the ones of the other scenes about normalization, and
 * equal cells melt in the same way. The picture has no codes: each mark is a name,
 * a number, a row, or a line between two equal values.
 */
export const scene = defineScene<WhenParams, WhenModel>({
  id: "when-to-cut",
  title: "Normalization: when to cut",
  source: {
    book: "Abraham Silberschatz, Henry F Korth, S. Sudarshan, Database System Concepts (2019, 7th edition)",
    chapter: "7, sections 7.2 to 7.4",
    pages: [309, 325],
  },
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    light: { initial: lightOf("table") },
    guest: { initial: 0 },
    renumber: { initial: 0 },
    names: { initial: 0 },
    ids: { initial: 0 },
    zoom: { initial: 0 },
    pair: { initial: 0 },
    code: { initial: 0 },
    day: { initial: 0 },
    id: { initial: 0 },
    rest: { initial: 0 },
    cut: { initial: 0 },
    lines: { initial: 0 },
    answer: { initial: 0 },
    pickName: PICK,
    pickBase: PICK,
    pickId: PICK,
    pickCode: PICK,
    pickDay: PICK,
  },
  steps: [
    {
      id: "luck",
      title: "Rule or luck?",
      controls: [],
      beats: [
        rest(2.4, table),
        move(0.9, { light: lightOf("ada"), names: 1 }, each),
        rest(1.4, each),
        move(0.7, { light: lightOf("names"), names: 0 }, names),
        rest(1.8, names),
        move(0.7, { light: lightOf("ids") }, ids),
        rest(1.8, ids),
        move(0.7, { light: lightOf("luck") }, luck),
        rest(2, luck),
        move(1, { light: lightOf("comes"), guest: 1 }, comes),
        rest(1.8, comes),
        move(1.3, { light: lightOf("sameName"), names: 2 }, people),
        rest(1.6, people),
        move(1, { guest: 2 }, takes),
        rest(1.4, takes),
        rest(2.4, onlyLuck),
      ],
    },
    {
      id: "rule",
      title: "The id is a rule",
      controls: [],
      beats: [
        move(0.9, { light: lightOf("again"), names: 0, guest: 1 }, again),
        move(0.8, { renumber: 1 }, again),
        rest(1, again),
        move(1.3, { light: lightOf("sameId"), ids: 2 }, twoBases),
        rest(1.6, twoBases),
        rest(2.2, never),
        move(1, { ids: 0, guest: 0 }, refuses),
        rest(1.4, refuses),
        move(0.7, { light: lightOf("rule") }, decides),
        rest(1.9, decides),
        move(0.7, { light: lightOf("ruleAll") }, decidesName),
        rest(1.7, decidesName),
        rest(2.6, dependency),
        rest(2.4, proof),
        rest(2.6, promise),
      ],
    },
    {
      id: "nothing",
      title: "The same code",
      controls: [],
      beats: [
        move(1.8, { light: lightOf("two"), zoom: 1 }, two),
        rest(0.8, two),
        move(1.2, { light: lightOf("code"), code: 1 }, code),
        rest(1.2, code),
        rest(2.2, what),
        rest(2.4, nothing),
        move(0.6, { answer: 1 }, noCopy),
        rest(2, noCopy),
      ],
    },
    {
      id: "everything",
      title: "The same code and day",
      controls: [],
      beats: [
        move(0.5, { answer: 0 }, day),
        move(1.4, { light: lightOf("codeDay"), day: 1 }, day),
        rest(0.8, day),
        // First the reason, and then what it does.
        rest(0.9, pilot),
        move(1.4, { light: lightOf("pilot"), id: 1 }, pilot),
        rest(0.8, pilot),
        rest(0.8, theRest),
        move(1.4, { light: lightOf("everything"), rest: 1 }, theRest),
        rest(0.7, theRest),
        rest(2.4, everything),
        move(0.6, { answer: 1 }, key),
        rest(2.4, key),
      ],
    },
    {
      id: "some",
      title: "The same id",
      controls: [],
      beats: [
        move(0.5, { answer: 0 }, id),
        move(0.05, { pair: 1 }, id),
        move(1.4, { light: lightOf("apart"), code: 0, day: 0, id: 0, rest: 0 }, id),
        move(1.2, { light: lightOf("id"), id: 1 }, id),
        rest(0.6, id),
        rest(0.7, some),
        move(1.2, { light: lightOf("some"), rest: 1 }, some),
        rest(1, some),
        move(0.7, { light: lightOf("others") }, others),
        rest(1.8, others),
        move(0.7, { light: lightOf("copy"), answer: 1 }, copy),
        rest(2.8, copy),
      ],
    },
    {
      id: "cut",
      title: "Cut there",
      controls: [],
      beats: [
        move(0.5, { answer: 0 }, cut),
        move(1.1, { light: lightOf("parts"), cut: 1 }, cut),
        rest(0.3, cut),
        move(1.7, { cut: 2 }, cut),
        move(0.8, { lines: 1 }, cut),
        rest(0.6, cut),
        move(0.7, { light: lightOf("pilotKey") }, pilotKey),
        rest(1.6, pilotKey),
        move(0.7, { light: lightOf("flightKey") }, flightKey),
        rest(1.6, flightKey),
        rest(2.4, noMore),
        move(0.7, { light: lightOf("end") }, onlyKeys),
        rest(1.8, onlyKeys),
        rest(2.8, normal),
        move(0.6, { lines: 0 }, back),
        move(1.4, { cut: 0 }, back),
        move(1.3, { light: lightOf("quiet"), pair: SECONDS.length - 1, id: 0, rest: 0 }, back),
      ],
    },
    {
      id: "try",
      title: "Test the columns",
      controls: ["pickName", "pickBase", "pickId", "pickCode", "pickDay"],
      beats: [rest(6, explore)],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
