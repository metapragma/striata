/**
 * The shots of the scene, in order, for each form of the picture. A shot is the
 * state of the picture at a moment of rest. The timeline goes from shot to shot.
 */
import { type Film, filmWith } from "../../../math/film";
import type { NamedShot } from "../../../math/shots/parts";
import { type Moment, mixShots } from "../../../math/shots/shot";
import { type Form, TALL, WIDE } from "./form";
import { RULE_IDS } from "./rules";
import type { Rules } from "./stand";
import { boxSteps } from "./steps/boxes";
import { breakSteps } from "./steps/break";
import { busySteps } from "./steps/busy";
import { joinSteps } from "./steps/join";
import { memorySteps } from "./steps/memory";
import { totalSteps } from "./steps/totals";
import { END_RULES, endSteps, tryShot } from "./steps/try";

const stepsOf = (form: Form): readonly NamedShot[] => [
  ...memorySteps(form),
  ...boxSteps(form),
  ...joinSteps(form),
  ...breakSteps(form),
  ...busySteps(form),
  ...totalSteps(form),
  ...endSteps(form),
];

const EVERY_RULES = RULE_IDS.flatMap((pilots) =>
  RULE_IDS.map((flights): Rules => ({ pilots, flights })),
);
const nameOf = ({ pilots, flights }: Rules): string => `${pilots} ${flights}`;

/** One film for each choice of the person. Only its last shot depends on the choice. */
function filmsOf(form: Form): (rules: Rules) => Film<Moment> {
  const steps = stepsOf(form);
  const films = new Map(
    EVERY_RULES.map((rules) => [
      nameOf(rules),
      filmWith([...steps, ["try", tryShot(form, rules)]], mixShots),
    ]),
  );
  return (rules) => {
    const film = films.get(nameOf(rules));
    if (film === undefined) {
      throw new Error(`The scene has no film for the rules "${nameOf(rules)}".`);
    }
    return film;
  };
}

export const FILMS = { wide: filmsOf(WIDE), tall: filmsOf(TALL) } as const;

/** The names and the numbers of the shots are the same in all films. */
export const { names: SHOT_NAMES, numberOf: shotOf } = FILMS.wide(END_RULES);
