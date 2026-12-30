/** What is bright at a moment. Each scene has a list of lights, and a number that goes through this list. */
import { clamp, mix, smoother } from "../motion";

/**
 * Between two whole numbers, the light changes from one item of the list to the
 * next one. The result tells how bright a thing is, from 0 to 1, if you say in
 * which lights it is bright.
 */
export function lightAt<Light>(
  list: readonly Light[],
  number: number,
): (isLit: (light: Light) => boolean) => number {
  const at = clamp(number, 0, list.length - 1);
  const [before, after] = [list[Math.floor(at)], list[Math.ceil(at)]];
  const shareOf = (light: Light | undefined, isLit: (light: Light) => boolean): number =>
    light !== undefined && isLit(light) ? 1 : 0;
  return (isLit) =>
    mix(shareOf(before, isLit), shareOf(after, isLit), smoother(at - Math.floor(at)));
}
