import assert from "node:assert/strict";
import test from "node:test";
import { getEnabledPakistaniMethods } from "../storecraft-store/lib/pakistaniPaymentMethods.js";

test("prepaid methods without account number stay hidden", () => {
  const enabled = getEnabledPakistaniMethods({
    cod: { enabled: true },
    jazzcash: { enabled: true, accountNumber: "" },
    easypaisa: { enabled: true, accountNumber: "" },
    bankTransfer: { enabled: true, accountNumber: "", iban: "" },
    hbl: { enabled: true, accountNumber: "123" },
  });
  const keys = enabled.map((m) => m.key);
  assert.ok(keys.includes("cod"));
  assert.ok(keys.includes("hbl"));
  assert.equal(keys.includes("jazzcash"), false);
  assert.equal(keys.includes("easypaisa"), false);
  assert.equal(keys.includes("bankTransfer"), false);
});
