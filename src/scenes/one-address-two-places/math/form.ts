/** The places and the sizes of the two forms of the picture. */
import * as pages from "../../../math/pages/form";
import type { Form } from "./draw";

export const WIDE: Form = {
  ...pages.WIDE,
  card: {
    top: -24,
    height: 66,
    middle: 3,
    room: 7,
    name: { y: -12, size: 6.89 },
    address: { y: 11, size: 22 },
    word: { y: 33, size: 22 },
  },
};

export const TALL: Form = {
  ...pages.TALL,
  card: {
    top: -36,
    height: 62,
    middle: 1.2,
    room: 4,
    name: { y: -27, size: 5.2 },
    address: { y: -6, size: 14 },
    word: { y: 13, size: 14 },
  },
};
