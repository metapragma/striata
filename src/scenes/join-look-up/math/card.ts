/** The large card in the middle: the number of the flight, and the number of the pilot beside it. */
import { edgesOf, type Line, type Place, type Surface } from "../../../math/drawing";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { cutOut } from "../../../math/outline";
import { columnOf, rowOutline } from "../../../math/table";
import type { Form, Layout } from "./places";
import type { Story } from "./story";
import { JOIN, PARTNERS } from "./tables";
import { type Side, SLIT, type Tone, text } from "./tones";

/**
 * The way of a number out of its row, in heights of the row: how far its upright
 * side comes out, how wide its surface is, and the space beside the number.
 */
const OUT = { way: 1.77, width: 1.27, space: 0.25 } as const;
/**
 * The places of a number in its surface, for the size 1: the space beside it, and
 * from the middle of the surface down to the baseline. The numbers of the card
 * are higher than that, because their names are below them.
 */
const NUMBER = { space: 0.29, down: 0.327, higher: 0.115 } as const;
/** From the middle of the card down to the baseline of a name, for a card with the height 1. */
const NAME_DOWN = 0.335;
/** The question mark: its place in the empty half from the seam to the left, its baseline, and its size. */
const QUESTION = { left: 0.46, down: 0.36, size: 1.08 } as const;
/** The sign between the numbers, for their size 1: half of its width, the places and the width of its lines, and its room in the seam. */
const EQUAL = { half: 0.165, up: 0.06, width: 0.032, room: 0.21 } as const;

/** One half of the card, from its round end to the seam. */
const halfCard = (side: Side, [round, straight]: readonly [number, number], y: number, h: number) =>
  rowOutline(
    [Math.min(round, straight), y],
    { width: Math.abs(straight - round), height: h, radius: h / 2 },
    side === "pilot" ? "right" : "left",
  );

/**
 * One of the two large numbers. It comes out of the edge of its row, goes to the
 * middle and grows. The two numbers together have the form of a long row.
 */
function largeNumber(form: Form, at: Layout, side: Side, u: number) {
  const row = JOIN[0];
  const home = side === "pilot" ? at.pilot(PARTNERS[0] ?? 0) : at.flight(0);
  if (row === undefined || u <= 0) {
    return { surfaces: [], labels: [] };
  }
  const { card, tall } = form;
  const { pilotRow } = form.open;
  const left = side === "pilot";
  const direction = left ? 1 : -1;
  const out = smoother(u / 0.5);
  const down = smoother(tall ? within(u, 0.22, 0.82) : within(u, 0.25, 1));
  const grown = tall ? smoother(within(u, 0.55, 1)) : down;
  const edge = left ? at.edge : form.seam;

  // The upright side comes out first. It ends in the middle of the card.
  const first = edge + direction * OUT.way * pilotRow.height * out;
  const straight = mix(first, card.middle, grown);
  const round = mix(
    first - direction * OUT.width * pilotRow.height,
    left ? card.left : card.right,
    grown,
  );
  const y = mix(home[1], card.y, down);
  const whole = halfCard(side, [round, straight], y, mix(pilotRow.height, card.height, grown));
  // In the tall form, the number is out of its row before it goes down over the other rows.
  const free = tall && grown > 0;
  const cut = edge + direction * SLIT;
  const outline = cutOut(
    whole,
    left && !free ? cut : Number.NEGATIVE_INFINITY,
    left || free ? Number.POSITIVE_INFINITY : cut,
  );

  const size = mix(columnOf(pilotRow, "id").size, card.size, grown);
  const space = mix(OUT.space * pilotRow.height, NUMBER.space * card.size, grown);
  const number = text(
    `large-${side}`,
    [straight - direction * space, y + NUMBER.down * size - NUMBER.higher * card.size * grown],
    `${row[side].id}`,
    "dark",
    "big",
    { anchor: left ? "end" : "start", size },
  );
  const [start, end] = edgesOf(number);
  // How much of the way out of the row the number has behind it.
  const clear = left ? start - edge : edge - end;
  const words = left ? row.pilot.name : `${row.flight.code} ${row.flight.day}`;
  return {
    surfaces: [
      { key: `large-${side}`, outline, whole, tone: side, light: 1, strength: 1 } as Surface<Tone>,
    ],
    labels: [
      { ...number, strength: free ? 1 : smooth(within(clear, 0.9, 3.5)) },
      text(
        `large-${side}-name`,
        [(start + end) / 2, y + NAME_DOWN * card.height],
        words,
        "dark",
        "value",
        { size: card.wordSize, strength: smooth(within(grown, 0.86, 1)) },
      ),
    ],
  };
}

/** The large card: an empty place with a question mark, and then the number of the pilot in it. */
export function drawCard(form: Form, at: Layout, { large }: Story) {
  const { card } = form;
  const [flight, pilot] = [
    largeNumber(form, at, "flight", large.flight),
    largeNumber(form, at, "pilot", large.pilot),
  ];
  const empty: Surface<Tone> = {
    key: "empty",
    outline: halfCard("pilot", [card.left, card.middle], card.y, card.height),
    tone: "empty",
    light: 0,
    strength: large.empty,
  };
  const question = text(
    "question",
    [mix(card.middle, card.left, QUESTION.left), card.y + QUESTION.down * card.size],
    "?",
    "text",
    "big",
    { size: QUESTION.size * card.size, strength: large.question },
  );
  // The seam of the card is open where the sign is, so the sign lies on both halves.
  const y = card.y - NUMBER.higher * card.size;
  const [half, open] = [card.height / 2 + 0.1, EQUAL.room * card.size * large.equal];
  const sign = (key: string, points: readonly Place[], width: number, tone: Tone): Line<Tone> => ({
    key,
    points,
    width,
    tone,
    strength: large.equal,
  });
  const upright = (from: number, to: number): readonly Place[] => [
    [card.middle, from],
    [card.middle, to],
  ];
  const level = (down: number): readonly Place[] => [
    [card.middle - EQUAL.half * card.size, y + down * card.size],
    [card.middle + EQUAL.half * card.size, y + down * card.size],
  ];
  return {
    surfaces: [empty, ...flight.surfaces, ...pilot.surfaces],
    lines: [
      sign("card-seam-1", upright(card.y - half, y - open), SLIT, "ground"),
      sign("card-seam-2", upright(y + open, card.y + half), SLIT, "ground"),
      sign("equal-1", level(-EQUAL.up), EQUAL.width * card.size, "dark"),
      sign("equal-2", level(EQUAL.up), EQUAL.width * card.size, "dark"),
    ],
    labels: [question, ...flight.labels, ...pilot.labels],
  };
}
