import { expect, test } from "vitest";
import css from "../design/base.css?raw";
import { PHONE } from "./phone";

test("the page changes its form at the same width as the picture", () => {
  expect(css).toContain(`@media ${PHONE} {`);
});
