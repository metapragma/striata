/** Steps 6 and 7: the person says what moves on at equal ids, and what the walk writes. */

import { HALF } from "../../../../math/parts";
import {
  type Choice,
  choicesAt,
  drawChoices,
  type NamedShot,
  NO_SHOT,
  resultOf,
  row,
  withWords,
  word,
} from "../../../../math/shots/parts";
import type { RowPart, Shot } from "../../../../math/shots/shot";
import type { Form } from "../form";
import { atRest, heightAtRest, inPairs, linksOf, middleOf, namesOf, PAIRS, rowsOf } from "../stand";
import { IDS, KEYS, SIDES, type Side } from "../tables";
import { casesOf, RULE_IDS, type RuleId, SET_IDS, type SetId, walk, writes } from "../walk";

export const RULE_WORDS: Readonly<Record<RuleId, string>> = {
  right: "right moves on",
  left: "left moves on",
  both: "both move on",
  keep: "keep the group",
};

export const rulesOf = ({ chips }: Form): readonly Choice<RuleId>[] =>
  choicesAt(
    chips,
    RULE_IDS.map((rule) => [rule, RULE_WORDS[rule]]),
  );
export const setsOf = ({ chips }: Form): readonly Choice<SetId>[] =>
  choicesAt(
    chips,
    SET_IDS.map((set) => [set, set]),
  );

/** How many pairs the walk does not find with this rule. */
export const lostBy = (rule: RuleId): number =>
  PAIRS.length - walk(IDS.left, IDS.right, rule).pairs.length;

export function ruleShot(form: Form, rule: RuleId): Shot {
  const tables = atRest(form);
  const lost = lostBy(rule);
  const pairs = walk(IDS.left, IDS.right, rule).pairs;
  const found = new Set(pairs.map(String));
  const { plates, words } = drawChoices("rule", rulesOf(form), rule, form.chips.text);
  return withWords(
    {
      ...NO_SHOT,
      plates,
      rows: rowsOf(form, tables, inPairs(pairs)),
      // The line of a lost pair is quiet.
      links: linksOf(PAIRS, { light: (pair) => (found.has(String(pair)) ? 1 : 0) }),
      words: namesOf(form, tables),
    },
    words,
    resultOf(form.chips, "lost", lost, "pairs lost", lost === 0),
  );
}

/** The ids of each table, each one time. */
const ONCE: Readonly<Record<Side, readonly number[]>> = {
  left: [...new Set(IDS.left)],
  right: [...new Set(IDS.right)],
};
export const CASES = casesOf(ONCE.left, ONCE.right);
export const written = (set: SetId): readonly number[] =>
  CASES.filter(({ is }) => writes(set, is)).map(({ id }) => id);

/**
 * Each id has its own height, the same one at both sides. All rows with this id lie
 * there on each other, and only the id of the first one shows. `done`: how many ids the
 * walk has looked at. The rows that it has not come to are quiet.
 */
export function setShot(form: Form, set: SetId | null, done: number = CASES.length): Shot {
  const { x, top, headsUp, headSize, result, chips } = form;
  const heightOf = (id: number): number =>
    heightAtRest(
      form,
      CASES.findIndex((own) => own.id === id),
    );
  const reached = CASES.slice(0, done).map(({ id }) => id);
  const ids = set === null ? reached : written(set).filter((id) => reached.includes(id));
  const rows = SIDES.flatMap((side) =>
    KEYS[side].map((key, i): [string, RowPart] => {
      const id = IDS[side][i] ?? 0;
      const place = row([x[side], heightOf(id)], ids.includes(id) ? 1 : 0);
      return [key, { ...place, words: IDS[side].indexOf(id) === i ? 1 : 0, more: 0 }];
    }),
  );
  const names = Object.fromEntries(
    Object.entries(namesOf(form, atRest(form))).filter(([key]) => /^name | id$/.test(key)),
  );
  if (set === null) {
    return { ...NO_SHOT, rows: Object.fromEntries(rows), words: names };
  }
  const { plates, words } = drawChoices("set", setsOf(form), set, chips.text);
  const middle = middleOf(form);
  return withWords(
    { ...NO_SHOT, plates, rows: Object.fromEntries(rows), words: names },
    words,
    done < CASES.length ? {} : resultOf(form.chips, "ids", ids.length, "ids", false),
    {
      [`result ${set}`]: word(
        { at: [middle, top - headsUp], size: headSize },
        set,
        "text",
        "data",
        "middle",
      ),
    },
    Object.fromEntries(
      ids.map((id) => [
        `writes ${id}`,
        word(
          { at: [middle, heightOf(id) + HALF * result], size: result },
          `${id}`,
          "answer",
          "count",
          "middle",
        ),
      ]),
    ),
  );
}

/** What the scene shows until the person chooses. With this rule the walk loses pairs, and the person finds a better one. */
export const END_RULE: RuleId = "both";
export const END_SET: SetId = "difference";

export const setSteps = (form: Form): NamedShot[] => [
  ["only ids", setShot(form, null)],
  // The walk goes through the ids, and writes one after the other.
  ...CASES.slice(1).map((_, n): NamedShot => [`union ${n + 1}`, setShot(form, "union", n + 1)]),
  ...SET_IDS.map((set): NamedShot => [set, setShot(form, set)]),
];
