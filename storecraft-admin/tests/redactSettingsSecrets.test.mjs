import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  omitBlankCourierSecrets,
  redactSettingsSecrets,
} from "../lib/redactSettingsSecrets.js";

describe("redactSettingsSecrets courier keys", () => {
  it("masks PostEx and Run Courier API keys on GET payloads", () => {
    const out = redactSettingsSecrets({
      courier: {
        postexApiKey: "postex-secret-token-abcdef",
        runCourierApiKey: "rc-uuid-12345678",
        postexAddressCode: "ADDR1",
      },
    });
    assert.equal(out.courier.postexApiKey, "");
    assert.equal(out.courier.postexApiKeyConfigured, true);
    assert.match(out.courier.postexApiKeyMasked, /••••/);
    assert.equal(out.courier.runCourierApiKey, "");
    assert.equal(out.courier.runCourierApiKeyConfigured, true);
    assert.match(out.courier.runCourierApiKeyMasked, /••••/);
    assert.equal(out.courier.postexAddressCode, "ADDR1");
  });

  it("marks keys unconfigured when absent", () => {
    const out = redactSettingsSecrets({ courier: { originCity: "Gujranwala" } });
    assert.equal(out.courier.postexApiKeyConfigured, false);
    assert.equal(out.courier.runCourierApiKeyConfigured, false);
  });
});

describe("omitBlankCourierSecrets", () => {
  it("drops blank keys so merge keeps existing secrets", () => {
    const next = omitBlankCourierSecrets({
      postexApiKey: "",
      runCourierApiKey: "   ",
      postexApiKeyConfigured: true,
      postexApiKeyMasked: "••••cdef",
      originCity: "Lahore",
    });
    assert.equal("postexApiKey" in next, false);
    assert.equal("runCourierApiKey" in next, false);
    assert.equal("postexApiKeyConfigured" in next, false);
    assert.equal(next.originCity, "Lahore");
  });

  it("keeps non-empty replacement keys", () => {
    const next = omitBlankCourierSecrets({
      postexApiKey: "new-token",
      runCourierApiKey: "new-rc",
    });
    assert.equal(next.postexApiKey, "new-token");
    assert.equal(next.runCourierApiKey, "new-rc");
  });
});
