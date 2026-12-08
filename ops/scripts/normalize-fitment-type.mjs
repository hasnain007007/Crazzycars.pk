#!/usr/bin/env node
/**
 * Normalize legacy fitmentType values on products.
 * Default: dry-run. Pass --write to apply.
 *
 * vehicle-specific → specific
 * (null / empty left alone — review separately)
 *
 * Run on VPS via docker exec crazzycars-store (live URI).
 */
import crypto from "node:crypto";

const WRITE = process.argv.includes("--write");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI required");
    process.exit(1);
  }
  const fp = crypto.createHash("sha256").update(uri).digest("hex").slice(0, 16);
  let host = "";
  let dbName = "";
  try {
    const parsed = new URL(uri.replace(/^mongodb(\+srv)?:/, "http:"));
    host = parsed.hostname;
    dbName = (parsed.pathname || "/").replace(/^\//, "").split("?")[0];
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log(JSON.stringify({ fingerprint: fp, host, dbName, write: WRITE }));

  if (host !== "sialkot-mongo" || dbName !== "crazzycars_motorsports") {
    console.error("REFUSE: unexpected host/db");
    process.exit(2);
  }

  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const col = mongoose.connection.db.collection("products");

  const legacySpecific = await col.countDocuments({
    "vehicleCompatibility.fitmentType": "vehicle-specific",
  });
  console.log(JSON.stringify({ wouldUpdateVehicleSpecific: legacySpecific }));

  if (!WRITE) {
    console.log("Dry-run only. Re-run with --write to apply.");
    await mongoose.disconnect();
    return;
  }

  const res = await col.updateMany(
    { "vehicleCompatibility.fitmentType": "vehicle-specific" },
    { $set: { "vehicleCompatibility.fitmentType": "specific" } }
  );
  console.log(
    JSON.stringify({
      matched: res.matchedCount,
      modified: res.modifiedCount,
      ok: true,
    })
  );
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
