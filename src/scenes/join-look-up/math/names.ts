/** The names of the two tables, and at the end the formula that they make. */
import type { Line, Paint, Place } from "../../../math/drawing";
import { mix, smooth, smoother, within } from "../../../math/motion";
import { columnOf } from "../../../math/table";
import type { Form, Layout } from "./places";
import type { Story } from "./story";
import { blend, type Side, type Text, type Tone, text } from "./tones";

/** The names of the tables, and at the end the formula: pilot join flies. */
export function drawNames(form: Form, at: Layout, { name }: Story) {
  const { formula, flightsName, seam } = form;
  const strength = name.shown ? 1 : 0;
  const tableName = (
    key: string,
    place: Place,
    word: string,
    dot: Paint<Tone>,
    more: Partial<Pick<Text, "anchor" | "size" | "strength">>,
    tone: Paint<Tone> = "text",
  ) => text(key, place, [{ text: word, tone, dot }], tone, "name", { anchor: "start", ...more });

  const gap = mix(formula.wordGap, formula.signGap, name.sign);
  const home: Place = [seam + columnOf(form.flightRow, "id").x, flightsName.y];
  const pilotAt = form.left + columnOf(at.pilotRow, "name").x;
  const [half, height] = formula.sign;
  const foot = formula.y - 0.02 * formula.size;
  const [upper, lower] = [foot - height, foot];
  const corners: readonly Place[] = [
    [seam - half, upper],
    [seam - half, lower],
    [seam + half, upper],
    [seam + half, lower],
  ];

  // A copy of the name of each column "id" goes up and says whose id it is.
  const { open, flightRow } = form;
  const side = (word: string, own: Side, k: number, from: number): Text => {
    const direction = own === "pilot" ? -1 : 1;
    const start = at.flightTop - columnOf(flightRow, "id").headUp;
    const y = mix(start, formula.conditionY, k);
    return text(
      `condition-${own}`,
      [seam + direction * mix(from, formula.conditionGap, k), y],
      [
        { text: `${word}.`, tone: blend("ground", "text", smoother(within(k, 0.45, 1))) },
        { text: "id", tone: blend("muted", "text", k) },
      ],
      "text",
      "data",
      {
        anchor: own === "pilot" ? "end" : "start",
        size: mix(form.headSize, formula.conditionSize, k),
        // It comes only when it is above the name that it is a copy of.
        strength: smooth(within(k, 0.5, 0.75)) * strength,
      },
    );
  };

  return {
    lines: [
      {
        key: "join-sign",
        points: [...corners, ...corners.slice(0, 2)],
        width: form.line[0],
        tone: "text",
        strength: smoother(within(name.sign, 0.3, 1)) * strength,
      } as Line<Tone>,
    ],
    labels: [
      tableName(
        "pilot",
        [pilotAt, at.pilotName.y],
        "pilot",
        blend("pilot", "ground", 0.33 * name.past),
        { size: at.pilotName.size },
        blend("text", "muted", name.past),
      ),
      tableName(
        "flies",
        [mix(home[0], seam + gap, name.flights), mix(home[1], formula.y, name.flights)],
        "flies",
        "flight",
        { size: mix(flightsName.size, formula.size, name.flights), strength },
      ),
      tableName("flies-back", home, "flies", "flight", {
        size: flightsName.size,
        strength: name.back,
      }),
      // The word of the formula comes from the side of its table. It does not fly out of the old word.
      tableName(
        "formula-pilot",
        [seam - gap - formula.way * (1 - name.pilot), formula.y],
        "pilot",
        "pilot",
        {
          anchor: "end",
          size: formula.size,
          strength: name.pilot * strength,
        },
      ),
      text("join", [seam, mix(formula.y, formula.wordY, name.sign)], "join", "text", "value", {
        size: mix(formula.size, formula.wordSize, name.sign),
        strength: name.word * strength,
      }),
      side("pilot", "pilot", name.sides[0], open.pilotRow.width - columnOf(open.pilotRow, "id").x),
      side("flies", "flight", name.sides[1], columnOf(flightRow, "id").x),
      text("condition-equal", [seam, formula.conditionY], "=", "text", "data", {
        size: formula.conditionSize,
        strength: name.equal * strength,
      }),
    ],
  };
}
