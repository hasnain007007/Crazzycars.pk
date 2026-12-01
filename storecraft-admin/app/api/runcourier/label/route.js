import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { fetchRunCourierLabel, isPostexOrder } from "@/lib/runcourier";
import { prepareRunCourierInvoiceHtml } from "@/lib/runcourierInvoice";
import {
  airbillFieldsFromOrder,
  buildRunCourierAirbillPdf,
  buildRunCourierAirbillsPdf,
  buildStoreAirbillsPdf,
} from "@/lib/runcourierLabelPdf";

export const dynamic = "force-dynamic";

function parseListParam(searchParams, keys) {
  const out = [];
  for (const key of keys) {
    const raw = searchParams.get(key);
    if (raw) {
      for (const part of String(raw).split(",")) {
        const v = part.trim();
        if (v) out.push(v);
      }
    }
    for (const v of searchParams.getAll(key)) {
      const s = String(v || "").trim();
      if (s && !s.includes(",")) out.push(s);
    }
  }
  return [...new Set(out)];
}

function isHttpUrl(v) {
  return /^https?:\/\//i.test(String(v || "").trim());
}

function pdfResponse(buf, tn, { download = false } = {}) {
  // Match PostEx: inline for print/preview, attachment only when download=1.
  const filename = `runcourier-airbill-${tn || "shipment"}.pdf`;
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request) {
  try {
    if (!getRequestUser(request)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let trackingNumbers = parseListParam(searchParams, [
      "trackingNumbers",
      "trackingNumber",
      "tn",
    ]);
    const orderIds = parseListParam(searchParams, ["orderIds", "orderId"]);
    const download = searchParams.get("download") === "1";
    const format = String(searchParams.get("format") || "").toLowerCase();
    const wantPdf = download || format === "pdf" || !format || format === "html";

    await dbConnect();
    const settings =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).lean()) ||
      (await Settings.findOne({}).lean()) ||
      {};

    /** @type {Array<{ id: string, trackingNumber: string, orderNumber: string, invoiceLink: string, runCourierApi: string }>} */
    const labelJobs = [];

    if (orderIds.length) {
      const orders = await Order.find({ _id: { $in: orderIds } }).lean();
      // PostEx-current orders must never rebuild from a leftover Run Courier invoice
      // (that printed Via Leopard + ECS Overnight with a PostEx tracking #).
      const postexOrders = orders.filter((o) => isPostexOrder(o));
      if (postexOrders.length === orders.length && orders.length) {
        const items = postexOrders.map((order) => {
          const tn = String(order.trackingNumber || order.tracking?.number || "").trim();
          const fields = airbillFieldsFromOrder(order, {
            trackingNumber: tn,
            courier: "PostEx",
            orderType: String(order.postexShipType || "Normal").trim() || "Normal",
            settingsCourier: settings.courier || {},
          });
          return { fields, orderNumber: order.orderNumber || fields.orderId };
        });
        const built = await buildStoreAirbillsPdf(items);
        if (!built.success || !built.pdf?.length) {
          return NextResponse.json(
            { success: false, error: built.error || "Could not build PostEx airbill." },
            { status: 502 }
          );
        }
        return pdfResponse(built.pdf, built.trackingNumber || trackingNumbers[0] || "shipment", {
          download,
        });
      }
      for (const order of orders) {
        if (isPostexOrder(order)) continue;
        const tn = String(order.trackingNumber || order.tracking?.number || "").trim();
        if (tn) trackingNumbers.push(tn);
        const link = String(order.runCourierLabel || "").trim();
        if (isHttpUrl(link) || tn) {
          labelJobs.push({
            id: String(order._id),
            trackingNumber: tn,
            orderNumber: String(order.orderNumber || "").trim(),
            invoiceLink: isHttpUrl(link) ? link : "",
            runCourierApi: String(order.runCourierApi || "").trim(),
          });
        }
      }
      trackingNumbers = [...new Set(trackingNumbers.filter(Boolean))];
    }

    if (!trackingNumbers.length && !labelJobs.length) {
      return NextResponse.json(
        { success: false, error: "Tracking number required." },
        { status: 400 }
      );
    }

    // Resolve invoice links for jobs missing them / tracking-only requests
    if (!labelJobs.length && trackingNumbers.length) {
      for (const tn of trackingNumbers) {
        const order = await Order.findOne({
          $or: [{ trackingNumber: tn }, { "tracking.number": tn }],
        })
          .select("trackingNumber tracking runCourierLabel orderNumber runCourierApi")
          .lean();
        labelJobs.push({
          id: order ? String(order._id) : "",
          trackingNumber: tn,
          orderNumber: String(order?.orderNumber || "").trim(),
          invoiceLink: isHttpUrl(order?.runCourierLabel) ? String(order.runCourierLabel) : "",
          runCourierApi: String(order?.runCourierApi || "").trim(),
        });
      }
    }

    for (const job of labelJobs) {
      if (job.invoiceLink) continue;
      if (!job.trackingNumber) continue;
      const fetched = await fetchRunCourierLabel(job.trackingNumber, {
        settingsCourier: settings.courier,
        invoiceLink: "",
      });
      if (fetched.success && fetched.invoiceLink) {
        job.invoiceLink = fetched.invoiceLink;
      }
    }

    const ready = labelJobs.filter((j) => isHttpUrl(j.invoiceLink));
    const tn = ready[0]?.trackingNumber || trackingNumbers[0] || "shipment";

    if (!ready.length) {
      // Last chance: single stored non-http label (legacy PDF base64)
      if (orderIds.length === 1) {
        const order = await Order.findById(orderIds[0])
          .select("runCourierLabel orderNumber trackingNumber")
          .lean();
        const raw = String(order?.runCourierLabel || "").trim();
        if (raw && !isHttpUrl(raw)) {
          const buf = Buffer.from(
            raw.replace(/^data:application\/pdf;base64,/, ""),
            "base64"
          );
          if (download || format === "pdf" || !format) {
            return pdfResponse(buf, order?.trackingNumber || tn, { download });
          }
        }
      }
      // Rebuild branded airbill from the order (correct Via Trax / Leopards — not PostEx digits).
      const fallbackOrders = orderIds.length
        ? await Order.find({ _id: { $in: orderIds } }).lean()
        : await Order.find({
            $or: [
              { trackingNumber: { $in: trackingNumbers } },
              { "tracking.number": { $in: trackingNumbers } },
            ],
          }).lean();
      const rcOrders = (fallbackOrders || []).filter((o) => !isPostexOrder(o));
      if (rcOrders.length) {
        const items = rcOrders.map((order) => {
          const fields = airbillFieldsFromOrder(order, {
            trackingNumber: String(order.trackingNumber || order.tracking?.number || "").trim(),
            courier: String(order.courier || order.tracking?.carrier || "").trim(),
            runCourierApi: String(order.runCourierApi || "").trim(),
            orderType: String(order.runCourierProductType || order.runCourierServiceType || "Overnight"),
            settingsCourier: settings.courier || {},
          });
          return { fields, orderNumber: order.orderNumber || fields.orderId };
        });
        const built = await buildStoreAirbillsPdf(items);
        if (built.success && built.pdf?.length) {
          return pdfResponse(built.pdf, built.trackingNumber || tn, { download });
        }
      }
      return NextResponse.json(
        {
          success: false,
          error: "Airbill not available yet. Book with Run Courier first.",
        },
        { status: 404 }
      );
    }

    if (wantPdf && format !== "html") {
      // Always full A4 pages (PostEx-style): 1 label = top third of A4; batch = 3 per page.
      const built =
        ready.length === 1
          ? await buildRunCourierAirbillPdf(ready[0].invoiceLink, {
              orderNumber: ready[0].orderNumber,
              runCourierApi: ready[0].runCourierApi,
            })
          : await buildRunCourierAirbillsPdf(
              ready.map((j) => ({
                invoiceLink: j.invoiceLink,
                orderNumber: j.orderNumber,
                runCourierApi: j.runCourierApi,
              }))
            );
      if (!built.success || !built.pdf?.length) {
        return NextResponse.json(
          { success: false, error: built.error || "Could not build airbill PDF." },
          { status: 502 }
        );
      }
      const fileTn =
        ready.length === 1
          ? built.trackingNumber || ready[0].trackingNumber || tn
          : `batch-${ready.length}`;
      return pdfResponse(built.pdf, fileTn, { download });
    }

    const prepared = await prepareRunCourierInvoiceHtml(ready[0].invoiceLink);
    if (!prepared.success) {
      return NextResponse.json(
        { success: false, error: prepared.error || "Could not load airbill." },
        { status: 502 }
      );
    }
    return NextResponse.json({
      success: true,
      html: prepared.html,
      invoiceLink: prepared.invoiceLink || ready[0].invoiceLink,
      trackingNumber: ready[0].trackingNumber || tn,
      orderNumber: ready[0].orderNumber || "",
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e.message || "Label fetch failed." },
      { status: 500 }
    );
  }
}
