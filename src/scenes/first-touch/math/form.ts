/** The places and the sizes of the two forms of the picture. */
import * as pages from "../../../math/pages/form";
import type { Form } from "./draw";

export const WIDE: Form = {
  ...pages.WIDE,
  page: { width: 16, number: 4.6 },
  tile: { width: 14, space: 0.6, number: 4.6 },
  read: { left: 3.4, right: 2.2, size: 3 },
  times: { y: 25.4, step: 6.4, size: 5.4, note: 3, space: 2 },
};

export const TALL: Form = {
  ...pages.TALL,
  page: { width: 6.8, number: 4.4 },
  tile: { width: 10, space: 0.5, number: 4.4 },
  read: { left: 2.9, right: 1.7, size: 2.5 },
  times: { y: 21, step: 6, size: 4.6, note: 2.8, space: 1.4 },
};
