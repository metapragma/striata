/** Step 7: two rules, one rule, and then the person gives each table its rule. */
import {
  type Choice,
  choicesAt,
  drawChoices,
  type NamedShot,
  withWords,
  word,
} from "../../../../math/shots/parts";
import type { Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { RULE_IDS, type RuleId } from "../rules";
import { inBoxes, linksOf, lostIn, PAIRS, REMAINDER, type Rules, standBy } from "../stand";

const WORDS: Readonly<Record<RuleId, string>> = {
  rest: REMAINDER,
  range: "id range",
  turn: "in turn",
};

export const SIDES = ["pilots", "flights"] as const;

/** The rules that the person can choose for a table. */
export const choicesOf = (
  { chips }: Form,
  side: (typeof SIDES)[number],
): readonly Choice<RuleId>[] =>
  choicesAt(
    { ...chips, at: chips[side] },
    RULE_IDS.map((rule) => [rule, WORDS[rule]]),
  );

export function tryShot(form: Form, rules: Rules): Shot {
  const stand = standBy(rules);
  const lost = lostIn(stand);
  const { chips } = form;
  const base = inBoxes(form, stand, { rule: "" });
  const [pilots, flights] = SIDES.map((side) =>
    drawChoices(side, choicesOf(form, side), rules[side], chips.text),
  );
  const none = lost.length === 0;
  return withWords(
    {
      ...base,
      links: linksOf(PAIRS, { light: (pair) => (none || lost.includes(pair) ? 1 : 0) }),
      plates: { ...base.plates, ...pilots?.plates, ...flights?.plates },
      jumps: () => true,
    },
    { ...pilots?.words, ...flights?.words },
    {
      [`chosen number ${lost.length}`]: word(
        chips.count,
        `${lost.length}`,
        none ? "answer" : "text",
        "giant",
      ),
      "chosen words": word(chips.words, "lines leave", "text", "name"),
    },
  );
}

/** The rules at the end, until the person chooses. One rule for both tables: any function of the id will do. */
export const END_RULES: Rules = { pilots: "range", flights: "range" };

export const TWO_RULES: Rules = { ...END_RULES, pilots: "rest" };

/** First two different rules, and then one of them for both tables. */
export const endSteps = (form: Form): NamedShot[] => [
  ["two rules", tryShot(form, TWO_RULES)],
  ["one rule", tryShot(form, END_RULES)],
];
