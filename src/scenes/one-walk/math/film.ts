/**
 * The shots of the scene, in order, for each form of the picture. A shot is the
 * state of the picture at a moment of rest. The timeline goes from shot to shot.
 */
import { type Film, filmWith } from "../../../math/film";
import { type Moment, mixShots } from "../../../math/shots/shot";
import { type Form, TALL, WIDE } from "./form";
import { END_RULE, END_SET, ruleShot, setShot, setSteps } from "./steps/choose";
import { sortSteps } from "./steps/sort";
import { walkSteps } from "./steps/walk";
import { RULE_IDS, type RuleId, SET_IDS, type SetId } from "./walk";

/** What the person chooses. */
export interface Chosen {
  readonly rule: RuleId;
  readonly set: SetId;
}

/** One film for each choice of the person. Only two shots depend on the choice. */
function filmsOf(form: Form): (chosen: Chosen) => Film<Moment> {
  const [before, after] = [[...sortSteps(form), ...walkSteps(form)], setSteps(form)];
  const films = new Map(
    RULE_IDS.flatMap((rule) =>
      SET_IDS.map((set) => [
        `${rule} ${set}`,
        filmWith(
          [...before, ["rule", ruleShot(form, rule)], ...after, ["set", setShot(form, set)]],
          mixShots,
        ),
      ]),
    ),
  );
  return ({ rule, set }) => {
    const film = films.get(`${rule} ${set}`);
    if (film === undefined) {
      throw new Error(`The scene has no film for "${rule}" and "${set}".`);
    }
    return film;
  };
}

export const FILMS = { wide: filmsOf(WIDE), tall: filmsOf(TALL) } as const;

/** The names and the numbers of the shots are the same in all films. */
export const { names: SHOT_NAMES, numberOf: shotOf } = FILMS.wide({ rule: END_RULE, set: END_SET });
