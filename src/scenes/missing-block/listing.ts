import type { SceneListing } from "../define";

export const listing: SceneListing = {
  id: "missing-block",
  title: "RAID: four disks give back the fifth",
  question: "How can the other disks give back the data of a broken disk?",
  source: [
    {
      book: "database-system-concepts",
      chapter: "12, sections 12.5.2, 12.5.3 and 12.5.5",
      pages: [
        [571, 574],
        [576, 577],
      ],
    },
    {
      book: "three-easy-pieces",
      chapter: "38, sections 38.2 and 38.6",
      pages: [
        [488, 488],
        [495, 499],
      ],
    },
  ],
  first: [],
  place: 40,
  seconds: 116,
};
