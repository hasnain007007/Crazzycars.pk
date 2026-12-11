import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import Customer from "@/lib/models/Customer.model";
import { serializeAddress, pickDefaultAddress, toLegacySingularAddress } from "@/lib/addressBook";
import jwt from "jsonwebtoken";

export async function GET(req) {
  // ?soft=1: "who am I" probe from the site-wide auth provider / checkout. A guest is a
  // normal answer there, so reply 200 { customer: null } instead of a 401 that browsers
  // log as a red console error on every page. Without soft, 401 stays (account pages
  // rely on it to redirect to login).
  const soft = req.nextUrl?.searchParams?.get("soft") === "1";
  const notSignedIn = (error) =>
    soft
      ? NextResponse.json(
          { success: false, customer: null, authenticated: false, error },
          { headers: { "Cache-Control": "private, no-store" } }
        )
      : NextResponse.json({ success: false, error }, { status: 401 });
  try {
    const token =
      req.cookies.get("customer_token")?.value ||
      req.cookies.get("store_token")?.value;

    if (!token) {
      return notSignedIn("Not authenticated");
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      return notSignedIn("Invalid token");
    }

    const customerId = decoded.customerId || decoded.sub;
    if (!customerId || decoded.type !== "store_customer") {
      return notSignedIn("Invalid token");
    }

    await dbConnect();

    const customer = await Customer.findById(customerId).select("-password -passwordHash").lean();

    if (!customer) {
      if (soft) return notSignedIn("Customer not found");
      return NextResponse.json(
        {
          success: false,
          error: "Customer not found",
        },
        { status: 404 }
      );
    }

    const addresses = (customer.addresses || []).map(serializeAddress).filter(Boolean);
    const def = pickDefaultAddress(addresses);
    const address = customer.address || (def ? toLegacySingularAddress(def) : null);

    return NextResponse.json({
      success: true,
      authenticated: true,
      customer: {
        id: String(customer._id),
        firstName: customer.firstName,
        lastName: customer.lastName,
        name: customer.name || [customer.firstName, customer.lastName].filter(Boolean).join(" "),
        email: customer.email,
        phone: customer.phone || "",
        address,
        addresses,
        createdAt: customer.createdAt,
      },
    });
  } catch (e) {
    console.error("Me route error:", e);
    return NextResponse.json(
      {
        success: false,
        error: "Could not load your account right now.",
      },
      { status: 500 }
    );
  }
}
