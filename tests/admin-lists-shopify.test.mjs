/**
 * Admin list pages (abandoned carts, customers, invoices, coupons): grouping buyers, recovered cart value,
 * date windows, safe CSV cells, and source checks that the four pages use the full screen width.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => readFileSync(path.join(root, p), "utf8");
const admin = (p) => path.join(root, "storecraft-admin", p);

const B = await import(admin("lib/customerBuyers.js"));
const F = await import(admin("lib/cartFunnel.js"));
const C = await import(admin("lib/csvExport.js"));
const IR = await import(admin("lib/invoiceListRange.js"));
const CR = await import(admin("lib/cartListRange.js"));

const day = 24 * 3600 * 1000;
const now = Date.parse("2026-12-12T10:00:00Z");

function order(o) {
  return {
    _id: o.id,
    orderNumber: o.id,
    customer: { name: o.name, phone: o.phone || "", email: o.email || "" },
    shippingAddress: { phone: o.phone || "", city: o.city || "" },
    pricing: { total: o.total },
    orderStatus: o.status || "delivered",
    createdAt: new Date(now - (o.daysAgo || 0) * day),
  };
}

test("buyers: one row per phone, whatever format the number was typed in", () => {
  const sales = [
    order({ id: "A1", name: "Ali", phone: "03001234567", city: "Lahore", total: 2000, daysAgo: 100 }),
    order({ id: "A2", name: "Ali Khan", phone: "+92 300 1234567", city: "Gujranwala", total: 3000, daysAgo: 5 }),
    order({ id: "A3", name: "Ali", phone: "923001234567", total: 999, status: "cancelled", daysAgo: 1 }),
    order({ id: "B1", name: "Sara", phone: "03211112222", total: 1500, status: "returned", daysAgo: 200 }),
  ].map((o) => B.saleFromDoc(o, "order"));
  sales.push(
    B.saleFromDoc(
      { _id: "I1", invoiceNumber: "INV-1", customer: { name: "Ali K", phone: "0300-1234567" }, billingAddress: { city: "" }, pricing: { total: 500 }, createdAt: new Date(now - 2 * day) },
      "invoice"
    )
  );
  const buyers = B.groupBuyers(sales);
  assert.equal(buyers.length, 2);
  const ali = buyers.find((b) => b.phoneKey === "3001234567");
  assert.equal(ali.orders, 2, "cancelled order is not a purchase");
  assert.equal(ali.invoices, 1);
  assert.equal(ali.count, 3);
  assert.equal(ali.spent, 5500);
  assert.equal(ali.phone, "03001234567");
  assert.equal(ali.name, "Ali K", "latest name wins");
  assert.equal(ali.city, "Gujranwala", "latest non-empty city wins");
  assert.equal(ali.lastNumber, "INV-1");
  const sara = buyers.find((b) => b.phoneKey === "3211112222");
  assert.equal(sara.spent, 0, "returned orders don't count as money spent");

  const stats = B.buyerStats(buyers, now);
  assert.equal(stats.total, 2);
  assert.equal(stats.returning, 1);
  assert.equal(stats.returningRate, 50);
  assert.equal(stats.counts.lapsed, 1, "Sara hasn't bought in 90+ days");
  assert.equal(stats.counts.new, 0, "Ali first bought 100 days ago");

  assert.deepEqual(B.searchBuyers(buyers, "0300 123").map((b) => b.name), ["Ali K"]);
  assert.deepEqual(B.searchBuyers(buyers, "gujran").map((b) => b.name), ["Ali K"]);
  assert.deepEqual(B.sortBuyers(buyers, "spent").map((b) => b.name), ["Ali K", "Sara"]);
});

test("buyers: guest placeholder emails are never shown or used to merge people", () => {
  const s = B.saleFromDoc(order({ id: "G1", name: "Guest", phone: "", email: "guest+03451234567@guest.checkout", total: 100 }), "order");
  assert.equal(s.email, "");
  assert.equal(s.phone, "3451234567", "phone recovered from the guest email");
});

test("recovered carts count their order's total, not the emptied cart", () => {
  const { totals } = F.buildCartFunnel([
    { status: "recovered", itemCount: 0, subtotal: 0, orderTotal: 2449, reminders: [] },
    { status: "abandoned", itemCount: 1, subtotal: 6999, reminders: [] },
  ]);
  assert.equal(totals.recoveredValue, 2449);
  assert.equal(totals.value, 2449 + 6999);
});

test("CSV cells can't run as spreadsheet formulas, phone numbers stay readable", () => {
  assert.equal(C.safeCsvValue("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(C.safeCsvValue("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(C.safeCsvValue("-2+3"), "'-2+3");
  assert.equal(C.safeCsvValue("-500"), "-500");
  assert.equal(C.safeCsvValue("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(C.safeCsvValue("+92 300 1234567"), "+92 300 1234567");
  assert.equal(C.safeCsvValue("Ali"), "Ali");
  assert.equal(C.safeCsvValue(null), "");
});

test("invoice date windows follow the Pakistan day and month", () => {
  const at = new Date("2026-12-12T20:30:00Z"); // 01:30 on 13 Dec in Pakistan
  assert.equal(IR.invoiceRangeStart("today", at).start.toISOString(), "2026-12-12T19:00:00.000Z");
  assert.equal(IR.invoiceRangeStart("month", at).start.toISOString(), "2026-11-30T19:00:00.000Z");
  const last = IR.invoiceRangeStart("lastmonth", at);
  assert.equal(last.start.toISOString(), "2026-10-31T19:00:00.000Z");
  assert.equal(last.end.toISOString(), "2026-11-30T19:00:00.000Z");
  assert.equal(IR.invoiceRangeStart("any", at), null);
  assert.equal(CR.rangeStart("today", at).toISOString(), "2026-12-12T19:00:00.000Z");
  assert.equal(CR.rangeStart("bogus", at), null);
});

test("abandoned carts, invoices, customers and coupons use the full screen width", () => {
  for (const f of [
    "storecraft-admin/components/abandoned-carts/AbandonedCartsPage.jsx",
    "storecraft-admin/components/invoices/InvoicesPage.jsx",
    "storecraft-admin/components/customers/CustomersPage.jsx",
    "storecraft-admin/components/coupons/CouponsPage.jsx",
  ]) {
    assert.match(read(f), /<AdminPage wide>/, f);
  }
  for (const f of ["customers", "coupons", "abandoned-carts"]) {
    assert.doesNotMatch(read(`storecraft-admin/app/(admin)/${f}/page.jsx`), /max-w-/, f);
  }
  assert.match(read("storecraft-admin/app/globals.css"), /\.adm-page\.adm-wide \{ max-width: none; \}/);
});

test("bulk cart actions never touch carts that became orders", () => {
  const src = read("storecraft-admin/app/api/abandoned-carts/route.js");
  assert.match(src, /status: \{ \$ne: "recovered" \} \}, \{ \$set: \{ status: "dismissed" \} \}/);
  assert.match(src, /\.slice\(0, 200\)/);
});

test("coupon list search also finds orders by coupon code", () => {
  assert.match(read("storecraft-admin/lib/orderSearch.js"), /\{ couponCode: rx \}/);
});
