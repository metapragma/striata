import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "woken-not-served",
  title: "Condition variable: awake is not inside",
  question: "Why can somebody be woken for bread, and find none?",
  source: {
    book: "three-easy-pieces",
    chapter: "30, section 30.2, and appendix D, sections D.2 to D.5",
    pages: [
      [388, 392],
      [396, 396],
      [800, 806],
    ],
  },
  first: ["lost-wakeup"],
  place: 20,
  seconds: 116,
};
