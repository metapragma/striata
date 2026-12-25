/**
 * The address of the page selects the scene and, if wanted, an exact moment:
 *
 *   ?scene=<id>                 open a scene
 *   &t=<seconds>                go to a time
 *   &step=<step id>             go to the start of a step (ignored if t is given)
 *   &set.<parameter>=<number>   take control of a parameter
 *
 * A screenshot test uses this to ask for a moment directly. Pure: the caller
 * supplies the query string.
 */
export interface Link {
  readonly sceneId: string | null;
  readonly t: number | null;
  readonly stepId: string | null;
  readonly overrides: Readonly<Record<string, number>>;
}

const SET_PREFIX = "set.";

export function parseLink(search: string): Link {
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
  return `?scene=${encodeURIComponent(sceneId)}`;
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
