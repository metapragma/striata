import { linear } from "../../timeline/easing";
import { type Beat, defineScene } from "../define";
import { listing } from "./listing";
import { type FlashModel, type FlashParams, model } from "./math";
import { shotOf } from "./math/film";
import { ADDRESSES, PAGES } from "./math/log";
import { Overlay } from "./overlay";

type FlashBeat = Beat<FlashParams, FlashModel>;

/** The picture goes to a shot. The model gives the motion its soft start and its soft end. */
const go = (duration: number, shot: string, caption: FlashBeat["caption"]): FlashBeat => ({
  duration,
  to: { shot: shotOf(shot) },
  caption,
  ease: linear,
});
const rest = (duration: number, caption: FlashBeat["caption"]): FlashBeat => ({
  duration,
  caption,
});

const pages = "An SSD keeps its data in pages.";
const empty = "It can write an empty page.";
const full = "It cannot write a full one again.";
const block = "It can only empty a whole block.";

const change = "The program writes dog to C.";
const copy = "In its place? First copy the block.";
const erase = "Then empty the whole block.";
const back = "Then write all four pages again.";
const price = "One new word, four pages written.";

const again = "Again from the start: C is cat.";
const fresh = "Now dog goes to an empty page.";
const stays = "The old word stays in page 3.";
const asks = "But the program still asks for C.";
const map = "So the SSD keeps a map.";
const says = "Now the map says: C is in page 5.";
const cheap = "One new word, one page written.";

const ask = "Write C twice more. Which page?";
const reply = ({ guess, page, before }: FlashModel): string =>
  guess === null || guess === page
    ? `${guess === null ? "Page" : "Yes, page"} ${page}: first ${before}, then ${page}.`
    : `Not ${guess}, but ${page}: first ${before}, then ${page}.`;
const same = "C stays C, but its page is new.";
const costs = "Three new words: 3 pages, not 12.";
const read = "A read of C asks the map: page 7.";

const others = "Now new words for D, A and B.";
const row = "The pages still fill in order.";

const power = "The map is in memory. Power off!";
const letters = "But each word keeps its address.";
const scan = "Power on! Now read all pages.";
const there = "The map is there again.";

const explore = ({ last, isFull }: FlashModel): string =>
  last === null
    ? "Click an address in the map."
    : isFull
      ? "No empty page is left."
      : `${last.address} is now in page ${last.to}, not in ${last.from}.`;

const written = {
  initial: 0,
  snap: true,
  control: { kind: "direct" as const, min: 0, max: ADDRESSES.length },
};

/**
 * First the two rules of flash, and what a change in its place costs. Then each write goes to the
 * next empty page, so a map must say where the newest word is. The pages can make this map again.
 */
export const scene = defineScene<FlashParams, FlashModel>({
  ...listing,
  stage: { frame: "none", camera: "flat", caption: "picture", tall: true },
  params: {
    shot: { initial: 0 },
    page: {
      initial: 0,
      snap: true,
      control: { kind: "answer", label: "Which page?", min: 1, max: PAGES },
    },
    page5: written,
    page6: written,
    page7: written,
    page8: written,
    page9: written,
    page10: written,
    page11: written,
    page12: written,
  },
  steps: [
    {
      id: "rules",
      title: "The rules of flash",
      controls: [],
      beats: [
        rest(3, pages),
        go(0.5, "comes", empty),
        rest(0.5, empty),
        go(1.2, "empty takes", empty),
        rest(1, empty),
        go(0.5, "again", full),
        rest(0.4, full),
        go(1.2, "full", full),
        rest(1.6, full),
        go(0.8, "block", block),
        rest(3, block),
      ],
    },
    {
      id: "place",
      title: "Change it in its place",
      controls: [],
      beats: [
        go(0.4, "change", change),
        rest(2.2, change),
        go(1.8, "copies", copy),
        rest(0.6, copy),
        go(1.2, "joined", copy),
        rest(0.8, copy),
        go(0.8, "emptied", erase),
        rest(1.8, erase),
        go(2.8, "back", back),
        rest(0.6, back),
        go(0.6, "price", price),
        rest(2.6, price),
        go(0.6, "real price", price),
        rest(3, price),
      ],
    },
    {
      id: "new",
      title: "Use an empty page",
      controls: [],
      beats: [
        go(0.4, "once more", again),
        rest(2, again),
        go(0.5, "waits", fresh),
        rest(0.6, fresh),
        go(1.4, "new page", fresh),
        rest(0.4, fresh),
        go(0.6, "old stays", stays),
        rest(2.8, stays),
        go(0.4, "asks", asks),
        rest(2.2, asks),
        go(0.8, "map", map),
        rest(1.6, map),
        go(1.2, "map moves", says),
        rest(3, says),
        go(0.6, "cheap", cheap),
        rest(2.8, cheap),
      ],
    },
    {
      id: "again",
      title: "The same address again",
      controls: ["page"],
      beats: [
        { ...go(0.4, "ask", ask), controls: [] },
        { ...rest(12, ask), ask: "page" },
        go(0.3, "answered", reply),
        go(3.4, "two more", reply),
        rest(1.2, reply),
        rest(2.4, same),
        go(1, "costs", costs),
        rest(2.8, costs),
        go(0.6, "asks again", read),
        rest(0.6, read),
        go(1.8, "read", read),
        rest(2, read),
      ],
    },
    {
      id: "order",
      title: "Other addresses",
      controls: [],
      beats: [
        go(0.4, "others", others),
        rest(0.8, others),
        go(4, "any order", others),
        rest(0.4, others),
        go(0.6, "one row", row),
        rest(3, row),
      ],
    },
    {
      id: "lost",
      title: "The map is lost",
      controls: [],
      beats: [
        go(0.4, "power", power),
        rest(1.6, power),
        go(0.5, "off", power),
        rest(2.4, power),
        go(0.6, "letters", letters),
        rest(2.4, letters),
        go(0.6, "order", scan),
        rest(0.6, scan),
        go(6, "scan", scan),
        rest(0.6, scan),
        go(0.6, "there again", there),
        rest(3.2, there),
      ],
    },
    {
      id: "try",
      title: "Write it yourself",
      controls: ["page5", "page6", "page7", "page8", "page9", "page10", "page11", "page12"],
      beats: [
        { ...go(0.3, "away", explore), controls: [] },
        { ...go(0.4, "own", explore), controls: [] },
        rest(5.3, explore),
      ],
    },
  ],
  model,
  // All of the picture is in the page layer, so the scene has no `View`.
  Overlay,
});
