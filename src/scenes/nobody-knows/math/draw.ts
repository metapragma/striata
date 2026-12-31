/** The picture of a shot, in one of the two forms. */

import { boxAt, cornersOf, textIn, wire } from "../../../math/cards";
import {
  type Area,
  between,
  type Dot,
  type Drawing,
  inkOn,
  type Label,
  type Line,
  type Place,
  type Surface,
  shifted,
  typeset,
  visible,
} from "../../../math/drawing";
import { afterOther } from "../../../math/film";
import { mix, smooth, smoother, unit, within } from "../../../math/motion";
import { EVENTS, MACHINES, MUST_WAIT, PASTS } from "./commit";
import { ACTIONS, DESKS, MARKS, type Shot, WORD_IDS, WORDS } from "./film";
import type { Form } from "./form";
import type { Tone } from "./tones";

/** A click area for the moment after so many events. */
export type MomentArea = Omit<Area, "corners"> & { readonly now: number };

/** From the middle of a small letter to its baseline, for the size 1. */
const DOWN = 0.33;

/** `areas`: the moments that the person can click. */
export function draw(form: Form, shot: Shot, areas: readonly MomentArea[] = []): Drawing<Tone> {
  const { machine, card, page, group, time, radius, rim } = form;
  const { leaves } = form;
  /** The cards go, and the names go to their lines in time. */
  const [cards, onWay] = [1 - smooth(within(shot.time, 0, 0.5)), smoother(shot.time)];
  // The words below the names go first, because the names go over their places.
  const wordsOnCards = 1 - smooth(within(shot.time, 0, 0.25));
  // The ground of a name changes when its card goes, so its color changes at the same time.
  const leaving = smooth(within(shot.time, 0.2, 0.5));
  const lanes = smooth(within(shot.time, 0.5, 1));
  const together = smoother(shot.together);

  /** A name goes from its card to its line in time. `way`: 0 on the card, 1 at the line. */
  const name = (
    key: string,
    words: string,
    from: Place,
    size: number,
    lane: number,
    ink: Tone,
    way = onWay,
  ) =>
    typeset<Tone>(
      key,
      between(from, [time.names.x, lane + DOWN * time.names.size], way),
      words,
      { from: ink, to: "text", k: leaving },
      "value",
      { anchor: "start", size: mix(size, time.names.size, way) },
    );

  const tileAt = (one: (typeof MACHINES)[number]): Place =>
    between(machine.apart[one], machine.together[one], together);
  const tiles = MACHINES.map((one) => {
    const at = tileAt(one);
    const [width, height] = machine.size;
    const light = shot.light[one];
    const ink = inkOn(light);
    const surfaces: readonly Surface<Tone>[] = [
      boxAt<Tone>(
        `frame ${one}`,
        shifted(at, -rim, -rim),
        [width + 2 * rim, height + 2 * rim],
        radius + rim,
        "card",
        { light: 0, strength: cards * (1 - together) },
      ),
      boxAt<Tone>(`machine ${one}`, at, machine.size, radius, "machine", {
        light,
        strength: cards,
      }),
    ];
    const labels: readonly Label<Tone>[] = [
      name(
        `name ${one}`,
        one,
        shifted(at, machine.name.x, machine.name.down),
        machine.name.size,
        time.lanes[one],
        ink,
      ),
      ...WORD_IDS.map((id) =>
        textIn<Tone>(
          `${one} ${id}`,
          at,
          width,
          machine.word,
          WORDS[id],
          ink,
          wordsOnCards * afterOther(shot.words[one][id]),
        ),
      ),
      textIn<Tone>(
        `lock ${one}`,
        at,
        width,
        machine.lock,
        "locked",
        ink,
        wordsOnCards * smooth(shot.locks),
      ),
    ];
    return { surfaces, labels, port: shifted(at, ...machine.port) };
  });

  const five = smoother(shot.group);
  const shownPage = (past: (typeof PASTS)[number]): number =>
    cards * smooth(shot.pages[past].there);
  // Pages that lie one on the other are one page. It stays when what is on it changes.
  const onePage =
    (1 - smooth(within(shot.apart, 0.5, 1))) *
    unit(PASTS.reduce((sum, past) => sum + shownPage(past), 0));
  const [pageAt, pageSize] = [
    between(page.together, group.at, five),
    [mix(page.size[0], group.size[0], five), mix(page.size[1], group.size[1], five)],
  ] as const;
  const rowSize = [
    pageSize[0] - 2 * page.line.at[0],
    mix(page.line.size[1], group.height, five),
  ] as const;
  const desk: readonly Surface<Tone>[] = [
    boxAt<Tone>("desk", pageAt, pageSize, radius + rim, "card", { light: 0, strength: onePage }),
    boxAt<Tone>("row", shifted(pageAt, ...page.line.at), rowSize, radius, "hole", {
      light: 0,
      strength: onePage,
    }),
  ];
  // The way of the name "desk" can cross the other names. Then it goes, and it comes back at its line.
  const [deskWay, deskShown] = time.names.isDeskCrossing
    ? [onWay < 0.5 ? 0 : 1, smooth(Math.abs(2 * onWay - 1))]
    : [onWay, 1];
  const pages = PASTS.map((past) => {
    const { cover, marks, line } = shot.pages[past];
    const strength = shownPage(past);
    const isMiddle = past === "commit";
    const alone = between(page.together, page.apart[past], smoother(shot.apart));
    const at = between(alone, group.at, five);
    const row = shifted(at, ...page.line.at);
    const open = strength * (1 - smooth(cover));
    // Two pages come out from behind the middle one. Their texts show when they are apart.
    const written = strength * (isMiddle ? 1 : smooth(within(shot.apart, 0.5, 1)));
    const isEmpty = past === "nothing";
    // One line for each desk of the group. They come out of the line of the one desk.
    const lines = DESKS.map((desk) => {
      const isFirst = desk === 0;
      const place = shifted(row, 0, desk * group.pitch * five);
      const lost = smooth(shot.lost[desk] ?? 0);
      const wrote = isEmpty ? 0 : smooth(shot.wrote[desk] ?? 0);
      const shown = isFirst ? open : open * smooth(within(five, 0, 0.3));
      const surfaces: readonly Surface<Tone>[] = [
        boxAt<Tone>(`hole ${past} ${desk}`, place, rowSize, radius, "hole", {
          light: 0,
          strength: shown,
        }),
        boxAt<Tone>(`line ${past} ${desk}`, place, rowSize, radius, "desk", {
          strength: shown * wrote * (1 - lost),
        }),
        // Nobody can see what a lost machine has written.
        boxAt<Tone>(`lost ${past} ${desk}`, place, rowSize, radius, "cover", {
          strength: shown * lost,
        }),
      ];
      const words = typeset<Tone>(
        `word ${past} ${desk}`,
        [
          place[0] + page.word.x - page.line.at[0],
          place[1] + rowSize[1] / 2 + DOWN * page.word.size,
        ],
        lost > 0.5 ? "?" : past,
        lost > 0.5 ? "text" : "dark",
        page.word.style,
        {
          anchor: "start",
          size: page.word.size,
          strength:
            written *
            // The "?" of a covered page comes to the same place.
            afterOther(1 - cover) *
            (isFirst ? 1 : smooth(within(five, 0.6, 1))) *
            afterOther(wrote) *
            Math.abs(2 * lost - 1),
        },
      );
      return { surfaces, words };
    });
    const surfaces: readonly Surface<Tone>[] = [
      boxAt<Tone>(`page ${past}`, at, pageSize, radius + rim, "card", { light: 0, strength }),
      ...lines.toReversed().flatMap((one) => one.surfaces),
      boxAt<Tone>(`cover ${past}`, row, page.line.size, radius, "cover", {
        strength: strength * smooth(cover),
      }),
    ];
    const labels: readonly Label<Tone>[] = [
      isMiddle
        ? {
            ...name(
              "name desk",
              "desk",
              shifted(at, page.heading.x, page.heading.down),
              page.heading.size,
              time.desk,
              "text",
              deskWay,
            ),
            strength: deskShown * Math.max(strength, onePage, smooth(within(shot.time, 0, 0.1))),
          }
        : textIn<Tone>(`name desk ${past}`, at, pageSize[0], page.heading, "desk", "text", written),
      textIn<Tone>(
        `cover ${past} ?`,
        at,
        pageSize[0],
        page.word,
        "?",
        "text",
        written * afterOther(cover),
      ),
      ...lines.map(({ words }) => words),
      ...MARKS.map((mark) =>
        textIn<Tone>(
          `${mark} ${past}`,
          at,
          pageSize[0],
          page.mark,
          mark,
          "text",
          strength * afterOther(marks[mark]),
        ),
      ),
    ];
    const view = wire<Tone>(
      `view ${past}`,
      shifted(card.at, ...card.port),
      shifted(alone, ...page.port),
      { ...line, strength: line.strength * strength },
      "text",
      { leaves },
    );
    return { surfaces, labels, view, isMiddle };
  });

  const deskPort = between(
    shifted(page.together, ...page.port),
    shifted(group.at, ...group.port),
    five,
  );
  const messages = MACHINES.flatMap((one, i) => {
    const port = tiles[i]?.port ?? deskPort;
    const [asks, answers] = [shot.asks[one], shot.answers[one]];
    return [
      wire<Tone>(
        `desk to ${one}`,
        deskPort,
        port,
        { ...asks, strength: asks.strength * cards },
        "text",
        { leaves },
      ),
      wire<Tone>(
        `${one} to desk`,
        port,
        deskPort,
        { ...answers, strength: answers.strength * cards },
        "text",
        { leaves },
      ),
    ];
  });

  const xOf = (event: number): number => time.left + event * time.pitch;
  const laneOf = (who: (typeof EVENTS)[number]["who"]): number =>
    who === "desk" ? time.desk : time.lanes[who];
  const lanesAt = [time.desk, ...MACHINES.map((one) => time.lanes[one])];
  const laneLines = lanesAt.map(
    (y, i): Line<Tone> => ({
      key: `lane ${i}`,
      points: [
        [xOf(0), y],
        [mix(xOf(0), time.end, lanes), y],
      ],
      width: 0.4,
      tone: "muted",
      strength: lanes,
    }),
  );
  const events = EVENTS.map(({ who, says }, i) => {
    // An event after the moment has not happened. It is quiet.
    const k = mix(1, unit(shot.now - i), smooth(shot.hasNow));
    const at: Place = [xOf(i), laneOf(who)];
    const shown = smooth(within(lanes, i / EVENTS.length / 2, 0.5 + i / EVENTS.length / 2));
    const dot: Dot<Tone> = {
      key: `event ${i}`,
      at,
      radius: 1.4,
      tone: { from: "muted", to: who === "desk" ? "desk" : "machine", k },
      strength: shown,
    };
    const words = typeset<Tone>(
      `says ${i}`,
      shifted(at, 0, -time.label.up),
      says,
      { from: "muted", to: "text", k },
      "note",
      { anchor: "middle", size: time.label.size, strength: shown },
    );
    return { dot, words };
  });
  const [firstWait = 0, lastWait = 0] = [MUST_WAIT[0], MUST_WAIT.at(-1)];
  const [bandTop, bandEnd] = time.band;
  const band = boxAt<Tone>(
    "band",
    [xOf(firstWait - 1), bandTop],
    [xOf(lastWait) - xOf(firstWait - 1), bandEnd - bandTop],
    radius,
    "cover",
    { strength: smooth(shot.band) * lanes },
  );
  const nowAt = xOf(shot.now - 0.5);
  const hasNow = smooth(shot.hasNow) * lanes;
  /** The parts of the line of the moment: one, or one for each space between two words. */
  const nowParts: readonly (readonly [top: number, bottom: number])[] = time.now.isCut
    ? [time.now.top, ...lanesAt.map((y) => y - 0.7 * time.label.up)].map((top, i) => {
        const next = lanesAt[i];
        return [top, next === undefined ? bandEnd : next - time.label.up - time.label.size];
      })
    : [[time.now.top, bandEnd]];
  const now = nowParts.map(
    ([top, bottom], i): Line<Tone> => ({
      key: `now ${i}`,
      points: [
        [nowAt, top],
        [nowAt, bottom],
      ],
      width: 0.5,
      tone: "text",
      strength: hasNow,
    }),
  );

  const wires = [...messages, ...pages.map(({ view }) => view)];
  return {
    boxes: [],
    surfaces: visible([
      band,
      boxAt<Tone>("still there", card.at, card.size, radius + rim, "card", {
        light: 0,
        strength: cards * together,
      }),
      ...tiles.flatMap(({ surfaces }) => surfaces),
      ...desk,
      // The page in the middle is over the two others, so it stays bright when they come and go.
      ...[...pages.filter((one) => !one.isMiddle), ...pages.filter((one) => one.isMiddle)].flatMap(
        ({ surfaces }) => surfaces,
      ),
    ]),
    lines: visible([...wires.map(({ line }) => line), ...laneLines, ...now]),
    dots: visible([...wires.flatMap(({ dots }) => dots), ...events.map(({ dot }) => dot)]),
    labels: visible([
      textIn<Tone>(
        "heading",
        card.at,
        card.size[0],
        card.heading,
        "still there",
        "text",
        cards * afterOther(together),
      ),
      ...tiles.flatMap(({ labels }) => labels),
      ...pages.flatMap(({ labels }) => labels),
      ...events.map(({ words }) => words),
      typeset<Tone>("lost", [nowAt, time.now.top - 1.4], "lost", "text", "value", {
        anchor: "middle",
        size: time.now.size,
        strength: hasNow,
      }),
      ...ACTIONS.map((action) =>
        typeset<Tone>(`answer ${action}`, form.answer.at, action, "answer", "big", {
          anchor: "start",
          size: form.answer.size,
          strength: afterOther(shot.answer[action]),
        }),
      ),
    ]),
    areas: areas.map(({ now: moment, ...area }) => ({
      ...area,
      // The last moment ends where the lines end.
      corners: cornersOf(
        [xOf(moment - 1), bandTop],
        [Math.min(time.pitch, time.end - xOf(moment - 1)), bandEnd - bandTop],
      ),
    })),
  };
}
