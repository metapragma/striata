/**
 * Flights from one city to another one, and the search for all cities that a person can get to. Each round
 * looks up the flights of the cities that the last round found. Then it drops each city that is in the list
 * already. If all copies stay, a ring of flights gives new rows in each round.
 */
export const CITIES = ["Oslo", "Lima", "Kyiv", "Rome", "Riga", "Cairo", "Quito"] as const;
export type City = (typeof CITIES)[number];

export interface Flight {
  readonly from: City;
  readonly to: City;
}

/** The last flight closes a ring: Lima, Rome, Cairo, Lima. */
export const FLIGHTS: readonly Flight[] = [
  { from: "Oslo", to: "Lima" },
  { from: "Oslo", to: "Kyiv" },
  { from: "Lima", to: "Kyiv" },
  { from: "Lima", to: "Rome" },
  { from: "Kyiv", to: "Riga" },
  { from: "Rome", to: "Cairo" },
  { from: "Quito", to: "Oslo" },
  { from: "Cairo", to: "Lima" },
];
/** The flight that closes the ring. */
export const BACK = FLIGHTS.length - 1;

/** A city that a round finds. */
export interface Find {
  /** Its number in the order in which the finds come, from 0 on. */
  readonly number: number;
  readonly round: number;
  readonly city: City;
  /** The number of the flight. */
  readonly flight: number;
  /** The find that the flight leaves from. `null`: the start. */
  readonly from: number | null;
  /** The first find of the same city, if there is one. */
  readonly equal: number | null;
  /** False: the search drops it, so no flight is looked up for it. */
  readonly stays: boolean;
}

export interface Search {
  readonly start: City;
  readonly finds: readonly Find[];
  /** The number of rounds, with the last one that adds nothing. `null`: it never ends. */
  readonly rounds: number | null;
}

/** The rounds that the picture has room for, if the copies stay. */
export const MOST = 7;

/** `keeps`: the copies stay. Then a ring has no end, and the search shows only its first rounds. */
export function searchFrom(start: City, flights: readonly number[], keeps: boolean): Search {
  const finds: Find[] = [];
  let last: readonly (Find | null)[] = [null];
  for (let round = 1; !keeps || round <= MOST; round++) {
    const next: Find[] = [];
    for (const from of last) {
      const city = from === null ? start : from.city;
      for (const flight of flights) {
        const row = FLIGHTS[flight];
        if (row?.from !== city) {
          continue;
        }
        const equal = finds.find((find) => find.city === row.to)?.number ?? null;
        const find: Find = {
          number: finds.length,
          round,
          city: row.to,
          flight,
          from: from?.number ?? null,
          equal,
          stays: keeps || equal === null,
        };
        finds.push(find);
        next.push(find);
      }
    }
    last = next.filter(({ stays }) => stays);
    if (last.length === 0) {
      return { start, finds, rounds: round };
    }
  }
  return { start, finds, rounds: null };
}
