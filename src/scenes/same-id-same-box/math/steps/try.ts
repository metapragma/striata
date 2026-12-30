/** Step 7: the person gives each table its rule. */
import type { Place } from "../../../../math/drawing";
import type { PlatePart, Shot, WordPart } from "../../../../math/shots/shot";
import { type Form, plateOf } from "../form";
import { BOXES, RULE_IDS, type RuleId } from "../rules";
import { inBoxes, linksOf, lostWith, PAIRS, type Rules, withWords, word } from "../stand";

const SIDES = ["pilots", "flights"] as const;
type SideName = (typeof SIDES)[number];

const WORDS: Readonly<Record<RuleId, string>> = {
  rest: `id mod ${BOXES}`,
  range: "id range",
  turn: "in turn",
};

/** A rule that the person can choose for a table. */
export interface Choice {
  readonly side: SideName;
  readonly rule: RuleId;
  readonly words: string;
  /** Its upper left corner, and its lower right corner. */
  readonly box: readonly [Place, Place];
}

export const choicesOf = ({ chips }: Form): readonly Choice[] =>
  SIDES.flatMap((side) =>
    RULE_IDS.map((rule, i): Choice => {
      const [x, y] = chips[side];
      const top = y + i * chips.pitch;
      const box = [
        [x, top],
        [x + chips.size[0], top + chips.size[1]],
      ] as const;
      return { side, rule, words: WORDS[rule], box };
    }),
  );

export function tryShot(form: Form, rules: Rules): Shot {
  const base = inBoxes(form, rules, { rule: "" });
  const lost = lostWith(rules);
  const { chips } = form;
  const choices = choicesOf(form).map((choice) => ({
    ...choice,
    key: `${choice.side} ${choice.rule}`,
  }));
  const surfaces = choices.map(({ key, side, rule, box: [from, to] }): [string, PlatePart] => [
    key,
    plateOf(from, to, chips.size[1] / 2, rules[side] === rule ? "memory" : "empty"),
  ]);
  const words = choices.map(({ key, words: text, box: [from, to] }): [string, WordPart] => [
    key,
    word(
      {
        at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.3 * chips.text],
        size: chips.text,
      },
      text,
      "text",
      "value",
      "middle",
    ),
  ]);
  const none = lost.length === 0;
  return withWords(
    {
      ...base,
      links: linksOf(PAIRS, { light: (pair) => (none || lost.includes(pair) ? 1 : 0) }),
      plates: { ...base.plates, ...Object.fromEntries(surfaces) },
    },
    Object.fromEntries(words),
    {
      "chosen number": word(chips.count, `${lost.length}`, none ? "answer" : "text", "giant"),
      "chosen words": word(chips.words, "lines leave", "text", "name"),
    },
  );
}
