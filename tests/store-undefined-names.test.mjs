import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// A leftover name in an event handler does not fail the build: it only breaks when a
// customer taps the button. That is how "Add to Cart" once stopped working.
const store = fileURLToPath(new URL("../storecraft-store/", import.meta.url));
const req = createRequire(store + "package.json");

// Old drafts that no page uses.
const UNUSED = ["components/home/HeroBanner.jsx", "components/store/_footer_grid_snippet.jsx"];

test("no store file uses a name that does not exist", async () => {
  const { ESLint } = req("eslint");
  const globals = req("globals");
  const react = req("eslint-plugin-react");
  const eslint = new ESLint({
    cwd: store,
    overrideConfigFile: true,
    allowInlineConfig: false,
    overrideConfig: [
      {
        files: ["**/*.{js,jsx}"],
        plugins: { react },
        languageOptions: {
          ecmaVersion: "latest",
          sourceType: "module",
          parserOptions: { ecmaFeatures: { jsx: true } },
          globals: { ...globals.browser, ...globals.node, React: "readonly" },
        },
        rules: { "no-undef": "error", "react/jsx-no-undef": "error" },
      },
    ],
  });
  const results = await eslint.lintFiles(["app", "components", "lib"]);
  assert.ok(results.length > 100);
  const found = results
    .map((r) => [r.filePath.slice(store.length), r.messages])
    .filter(([file]) => !UNUSED.includes(file))
    .flatMap(([file, messages]) => messages.map((m) => `${file}:${m.line} ${m.message}`));
  assert.deepEqual(found, []);
});
