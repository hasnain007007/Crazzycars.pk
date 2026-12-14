import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseStaffNotificationEmails } from "../storecraft-store/lib/staffNotificationEmails.js";

describe("parseStaffNotificationEmails", () => {
  it("splits comma-separated staff inboxes", () => {
    assert.deepEqual(
      parseStaffNotificationEmails("ordersatall@gmail.com, info@crazzycars.pk"),
      ["ordersatall@gmail.com", "info@crazzycars.pk"]
    );
  });

  it("dedupes and ignores guest / empty", () => {
    assert.deepEqual(
      parseStaffNotificationEmails(
        "ordersatall@gmail.com; ordersatall@gmail.com",
        "guest+1@guest.checkout",
        ""
      ),
      ["ordersatall@gmail.com"]
    );
  });
});
