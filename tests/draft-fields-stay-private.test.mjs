import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 19 Dec 2026: /api/vehicles returned the whole car record, waiting drafts included.
const cases = [
  ["Vehicle", "seoDraft"],
  ["Category", "seoDraft"],
  ["BlogPost", "draftRevision"],
];
for (const [model, field] of cases) {
  test(`store ${model} model never loads ${field}`, () => {
    const src = readFileSync(new URL(`../storecraft-store/lib/models/${model}.model.js`, import.meta.url), "utf8");
    assert.match(src, new RegExp(`${field}: \\{ type: mongoose\\.Schema\\.Types\\.Mixed, select: false \\}`));
  });
}
