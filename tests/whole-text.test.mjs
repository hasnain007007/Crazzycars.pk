import { test } from "node:test";
import assert from "node:assert/strict";
import { wholeText } from "../storecraft-store/lib/wholeText.js";

test("text that was cut in the middle ends on a finished sentence", () => {
  assert.equal(
    wholeText("Set of 2 covers made for the Vitz, easy to fit at home. Physical shop in Gujran"),
    "Set of 2 covers made for the Vitz, easy to fit at home."
  );
  assert.equal(
    wholeText("A long line with no full stop at all that was simply cut when it reached the lim"),
    "A long line with no full stop at all that was simply cut when it reached the…"
  );
});

test("finished text and short labels stay as they are", () => {
  for (const t of ["Done properly.", "Pack of 2 mirror covers", "Fits 2016–2021 (RS trim) and everything else in that range, as listed above)", "", "Ready to order? Yes!"]) assert.equal(wholeText(t), t);
  assert.equal(wholeText(null), "");
});
