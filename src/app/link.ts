/**
 * The address of the page selects what the app shows. The links in the app use the
 * short form, which works without a new load of the page:
 *
 *   #<scene id>                 open a scene
 *   #scenes                     the start page
 *
 * The long form can also name an exact moment. If an address has both, the short
 * form wins:
 *
 *   ?scene=<id>                 open a scene
 *   &t=<seconds>                go to a time
 *   &step=<step id>             go to the start of a step (ignored if t is given)
 *   &set.<parameter>=<number>   take control of a parameter
 *
 * A screenshot test uses this to ask for a moment directly. Pure: the caller
 * supplies the end of the address, from the "?" or the "#".
 */
export interface Link {
  readonly sceneId: string | null;
  readonly t: number | null;
  readonly stepId: string | null;
  readonly overrides: Readonly<Record<string, number>>;
}

const SET_PREFIX = "set.";

/** No scene can have this id. */
export const START_PAGE = "scenes";

export const startHref = `#${START_PAGE}`;

export function parseLink(address: string): Link {
  const [search = "", ...rest] = address.split("#");
  const place = rest.join("#");
  if (place !== "") {
    return { sceneId: place === START_PAGE ? null : place, t: null, stepId: null, overrides: {} };
  }
  const query = new URLSearchParams(search);
  const overrides: [string, number][] = [];
  for (const [name, text] of query) {
    if (name.startsWith(SET_PREFIX) && name.length > SET_PREFIX.length) {
      const value = toNumber(text);
      if (value !== null) {
        overrides.push([name.slice(SET_PREFIX.length), value]);
      }
    }
  }
  return {
    sceneId: nonEmpty(query.get("scene")),
    t: toNumber(query.get("t")),
    stepId: nonEmpty(query.get("step")),
    // fromEntries makes plain own properties, also for a name such as "__proto__".
    overrides: Object.fromEntries(overrides),
  };
}

export function sceneHref(sceneId: string): string {
  return `#${sceneId}`;
}

function nonEmpty(text: string | null): string | null {
  return text === null || text === "" ? null : text;
}

function toNumber(text: string | null): number | null {
  if (text === null || text.trim() === "") {
    return null;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}
