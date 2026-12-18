import { NextResponse } from "next/server";
import { codAmountMismatch } from "@/lib/codRemaining";
import mongoose from "mongoose";
import { logActivity } from "@/lib/auth";
import { dbConnect } from "@/lib/db";
import { getRequestUser } from "@/lib/getRequestUser";
import { denyUnlessCapability } from "@/lib/denyCapability";
import Order from "@/lib/models/Order.model";
import Settings, { SETTINGS_SINGLETON_KEY } from "@/lib/models/Settings.model";
import { ORDER_STATUS_TIMELINE_TITLES } from "@/lib/orderStatusTimeline";
import { orderGrandTotal } from "@/lib/orderFormat";
import { dispatchOrderLifecycleEmails, summarizeLifecycleEmailResults } from "@/lib/customerLifecycleEmail";
import {
  createRunCourierShipment,
  displayCourierName,
  fetchRunCourierLabel,
  isExplicitRunCourierSelect,
  isRunCourierServiceRefusal,
  resolveBookingSelectApi,
  RUN_COURIER_DEFAULT_API,
  resolveRunCourierCodAmount,
  storefrontTrackingUrl,
} from "@/lib/runcourier";
import {
  buildCleanStreetAddress,
  createPostexShipment,
  fetchPostexLabel,
  storefrontTrackingUrl as postexStorefrontTrackingUrl,
} from "@/lib/postex";
import {
  airbillFieldsFromOrder,
  buildRunCourierAirbillPdf,
  buildStoreAirbillsPdf,
} from "@/lib/runcourierLabelPdf";
import { assertCodAdvanceAllowsDispatch } from "@/lib/codAdvanceGate";
import { archiveCurrentTracking } from "@/lib/previousTrackings";

function requestIp(request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
}

function applyRunCourierShipmentToOrder(
  order,
  { trackingNumber, label, invoiceLink, adminName, selectedApi, rebook = false }
) {
  const tn = String(trackingNumber || "").trim();
  const carrierDisplay = displayCourierName(selectedApi);
  const url = storefrontTrackingUrl(tn);

  const archived = archiveCurrentTracking(order, {
    nextTrackingNumber: tn,
    reason: rebook ? "rebook" : "book",
    replacedBy: adminName,
  });

  order.trackingNumber = tn;
  order.courier = carrierDisplay;
  order.trackingUrl = url;
  order.runCourierApi = String(selectedApi || RUN_COURIER_DEFAULT_API);
  // Clear opposing PostEx fields so admin/store never show Postex + Leopard CN.
  order.postexLabel = undefined;
  order.postexShipType = undefined;
  order.tracking = {
    number: tn,
    carrier: carrierDisplay,
    url,
    notifiedAt: null,
    lastStatus: "",
    lastStatusAt: null,
    currentLocation: "",
    destinationCity: "",
    destinationReceived: false,
  };
  if (label) {
    order.runCourierLabel = String(label);
  } else if (invoiceLink) {
    // Store portal airbill/invoice URL for print/download.
    order.runCourierLabel = String(invoiceLink);
  }

  const wasNotShipped = order.orderStatus !== "shipped" && order.orderStatus !== "delivered";
  if (wasNotShipped) {
    order.orderStatus = "shipped";
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({
      status: "shipped",
      changedBy: adminName,
      changedAt: new Date(),
      note: `Shipment booked with ${carrierDisplay} — ${tn}`,
    });
    const statusInfo = ORDER_STATUS_TIMELINE_TITLES.shipped || {
      title: "Order Shipped",
      description: "",
    };
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: "shipped",
      title: statusInfo.title,
      description: statusInfo.description,
      timestamp: new Date(),
      by: "admin",
    });
  }

  if (!Array.isArray(order.timeline)) order.timeline = [];
  const prevBit = archived?.trackingNumber
    ? ` Previous tracking kept: ${archived.trackingNumber}.`
    : "";
  order.timeline.push({
    status: rebook || archived ? "runcourier_rebooked" : "runcourier_booked",
    title: rebook || archived
      ? `Rebooked with ${carrierDisplay}`
      : `Shipment booked with ${carrierDisplay}`,
    description: `Tracking number assigned: ${tn}.${prevBit}`,
    timestamp: new Date(),
    by: "admin",
  });

  // Always stamp booking time (Print Labels filters by this, not order createdAt).
  order.runCourierBookedAt = new Date();
  if (!order.shippedAt) {
    order.shippedAt = order.runCourierBookedAt;
  }

  order.markModified("timeline");
  order.markModified("tracking");
}

/** Persist a PostEx booking when Run Courier cannot service the lane (e.g. Bagh AJK). */
function applyPostexFallbackToOrder(order, { trackingNumber, label, adminName, rebook = false, matchedCity = "" }) {
  const tn = String(trackingNumber || "").trim();
  const url = postexStorefrontTrackingUrl(tn);
  const archived = archiveCurrentTracking(order, {
    nextTrackingNumber: tn,
    reason: rebook ? "rebook" : "book",
    replacedBy: adminName,
  });

  order.trackingNumber = tn;
  order.courier = "Postex";
  order.trackingUrl = url;
  order.runCourierApi = "";
  // Drop stale Run Courier invoice HTML — otherwise Download Label rebuilds a
  // Leopard/ECS airbill while the live tracking is already PostEx.
  order.runCourierLabel = "";
  order.tracking = {
    number: tn,
    carrier: "Postex",
    url,
    notifiedAt: null,
  };
  if (label) order.postexLabel = String(label);
  if (!String(order.postexShipType || "").trim()) {
    order.postexShipType = "Normal";
  }

  const wasNotShipped = order.orderStatus !== "shipped" && order.orderStatus !== "delivered";
  if (wasNotShipped) {
    order.orderStatus = "shipped";
    if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
    order.statusHistory.push({
      status: "shipped",
      changedBy: adminName,
      changedAt: new Date(),
      note: `Shipment booked with Postex (Run Courier lane unavailable) — ${tn}`,
    });
    const statusInfo = ORDER_STATUS_TIMELINE_TITLES.shipped || {
      title: "Order Shipped",
      description: "",
    };
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: "shipped",
      title: statusInfo.title,
      description: statusInfo.description,
      timestamp: new Date(),
      by: "admin",
    });
  }

  if (!Array.isArray(order.timeline)) order.timeline = [];
  const prevBit = archived?.trackingNumber
    ? ` Previous tracking kept: ${archived.trackingNumber}.`
    : "";
  const cityBit = matchedCity ? ` City mapped to ${matchedCity}.` : "";
  order.timeline.push({
    status: rebook || archived ? "postex_rebooked" : "postex_booked",
    title: rebook || archived
      ? "Postex rebooked (Run Courier fallback)"
      : "Shipment booked with Postex (Run Courier fallback)",
    description: `Tracking number assigned: ${tn}.${cityBit}${prevBit}`,
    timestamp: new Date(),
    by: "admin",
  });

  if (matchedCity && order.shippingAddress) {
    order.shippingAddress.city = matchedCity;
    order.markModified("shippingAddress");
  }
  if (!order.shippedAt) order.shippedAt = new Date();
  order.markModified("timeline");
  order.markModified("tracking");
}

export async function POST(request) {
  try {
    const user = getRequestUser(request);
    const denied = denyUnlessCapability(user, "canManageOrders");
    if (denied) return denied;

    const body = await request.json().catch(() => ({}));
    const orderId = String(body.orderId || "").trim();
    const rebook = Boolean(body.rebook);
    const allowWithoutAdvance = Boolean(
      body.allowWithoutAdvance || body.skipCodAdvanceGate || body.bookWithoutAdvance
    );

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return NextResponse.json({ success: false, error: "Invalid order id." }, { status: 400 });
    }

    await dbConnect();
    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: "Order not found." }, { status: 404 });
    }

    const advanceGate = assertCodAdvanceAllowsDispatch(order, { allowWithoutAdvance });
    if (!advanceGate.ok) {
      return NextResponse.json(
        { success: false, error: advanceGate.error, code: "COD_ADVANCE_UNPAID" },
        { status: 409 }
      );
    }

    const existingTracking = String(order.trackingNumber || order.tracking?.number || "").trim();
    const prevStatus = order.orderStatus;
    if (existingTracking && !rebook) {
      return NextResponse.json(
        {
          success: false,
          error: "Order already has a tracking number. Use rebook to create a new shipment.",
          trackingNumber: existingTracking,
        },
        { status: 409 }
      );
    }

    const settings =
      (await Settings.findOne({ singletonKey: SETTINGS_SINGLETON_KEY }).lean()) ||
      (await Settings.findOne({}).lean()) ||
      {};

    const adminName = user.name || "Admin";
    if (advanceGate.overridden) {
      if (!Array.isArray(order.timeline)) order.timeline = [];
      order.timeline.push({
        status: "cod_advance_override",
        title: "Shipped without COD advance",
        description: `${adminName} booked Run Courier while COD advance was still unpaid (manual override).`,
        timestamp: new Date(),
        by: "admin",
      });
      order.markModified("timeline");
    }
    const rawSelectedApi =
      body.selectedApi || body.api || body.courierApi || settings?.courier?.runCourierDefaultApi || "";
    // Panel defaults lockCourier=true so "Book with Leopards" stays Leopards.
    // Untick / lockCourier:false allows auto-switch (Leopard → M&P / Trax) for hard cities.
    // Never soft-remap an explicit Leopards pick to another default.
    const lockCourier = body.lockCourier === true;
    const allowCourierFallback =
      body.autoSwitchCourier === true ||
      (!lockCourier && body.allowCourierFallback !== false);
    // Hard stop: booking box amount must equal what the customer still owes.
    if (!body.confirmCodDifference) {
      const freshDue = resolveRunCourierCodAmount(order.toObject(), {}, settings?.courier || {});
      const mismatch = codAmountMismatch(body.codAmount, freshDue);
      if (mismatch) return NextResponse.json(mismatch, { status: 409 });
    }

    const bookingOptions = {
      selectedApi: resolveBookingSelectApi(
        rawSelectedApi,
        settings?.courier?.runCourierDefaultApi || RUN_COURIER_DEFAULT_API,
        { softMigrateLeopard: !isExplicitRunCourierSelect(rawSelectedApi) }
      ),
      rawSelectedApi: String(rawSelectedApi || "").trim(),
      lockCourier,
      allowCourierFallback,
      productType: body.productType,
      serviceType: body.serviceType,
      pieces: body.pieces,
      remarks: body.remarks,
      weight: body.weight,
      cityName: body.cityName || body.city || "",
      deliveryAddress: body.deliveryAddress || "",
      customerName: body.customerName || "",
      customerPhone: body.customerPhone || "",
      codAmount: body.codAmount,
      paymentMethod: body.paymentMethod,
      rebook,
      rebookSuffix: rebook ? `${Date.now()}` : "",
    };

    // Optional pre-book edits from Run Courier booking table.
    if (body.shippingAddress && typeof body.shippingAddress === "object") {
      const sa = body.shippingAddress;
      if (!order.shippingAddress) order.shippingAddress = {};
      if (sa.street != null || sa.address != null) {
        const street = String(sa.street || sa.address || "").trim();
        order.shippingAddress.street = street;
        order.shippingAddress.line1 = street;
        order.shippingAddress.address = street;
      }
      if (sa.phone != null) {
        const phone = String(sa.phone || "").trim();
        order.shippingAddress.phone = phone;
        if (!order.customer) order.customer = {};
        order.customer.phone = phone;
        order.markModified("customer");
      }
      if (sa.name != null) {
        const name = String(sa.name || "").trim();
        if (name) {
          order.shippingAddress.name = name;
          if (!order.customer) order.customer = {};
          order.customer.name = name;
          order.markModified("customer");
        }
      }
      if (sa.city != null) order.shippingAddress.city = String(sa.city || "").trim();
      order.markModified("shippingAddress");
    }

    if (bookingOptions.customerName) {
      bookingOptions.customerName = String(bookingOptions.customerName).trim();
    }
    if (bookingOptions.customerPhone) {
      bookingOptions.customerPhone = String(bookingOptions.customerPhone).trim();
    }
    if (bookingOptions.cityName) {
      bookingOptions.cityName = String(bookingOptions.cityName).trim();
    }
    if (bookingOptions.deliveryAddress) {
      bookingOptions.deliveryAddress = String(bookingOptions.deliveryAddress).trim();
    }

    const result = await createRunCourierShipment(
      { order: order.toObject(), settings },
      { bookingOptions }
    );

    if (!result.success) {
      const laneDead =
        isRunCourierServiceRefusal(result.error) ||
        /book via PostEx|does not cover|not set up for/i.test(String(result.error || ""));
      // Keep Run Courier and PostEx strictly separate unless the admin opts in.
      // (Previously this defaulted ON, so "Book with Run Courier" silently became PostEx.)
      const allowPostexFallback =
        body.allowPostexFallback === true && body.skipPostexFallback !== true;
      if (laneDead && allowPostexFallback) {
        const postexOpts = {
          handling: body.handling,
          type: body.type || body.shipType,
          pieces: bookingOptions.pieces,
          remarks: bookingOptions.remarks,
          weight: bookingOptions.weight,
          paymentMethod: bookingOptions.paymentMethod,
          cityName: bookingOptions.cityName || result.destination || "",
          deliveryAddress: bookingOptions.deliveryAddress || "",
          customerName: bookingOptions.customerName || "",
          customerPhone: bookingOptions.customerPhone || "",
          codAmount: bookingOptions.codAmount,
        };
        const postex = await createPostexShipment(
          { order: order.toObject(), settings },
          { settings, bookingOptions: postexOpts }
        );
        if (postex.success) {
          let label = postex.label || "";
          if (!label) {
            const labelRes = await fetchPostexLabel(postex.trackingNumber, {
              settingsCourier: settings.courier,
            });
            if (labelRes.success) label = labelRes.label;
          }
          const matchedCity = String(postex.matchedCity || "").trim();
          if (order.shippingAddress) {
            const cleanStreet = buildCleanStreetAddress(order.shippingAddress);
            if (cleanStreet) {
              order.shippingAddress.street = cleanStreet;
              order.shippingAddress.line1 = cleanStreet;
              order.shippingAddress.address = cleanStreet;
            }
          }
          applyPostexFallbackToOrder(order, {
            trackingNumber: postex.trackingNumber,
            label,
            adminName,
            rebook: Boolean(rebook || existingTracking),
            matchedCity,
          });
          await order.save();

          let emailSummary = { trackingEmail: "none", trackingEmailOk: false, trackingEmailError: "" };
          try {
            const emailResults = await dispatchOrderLifecycleEmails(order, {
              prevStatus,
              nextStatus: order.orderStatus,
              prevPayment: order.paymentStatus,
              nextPayment: order.paymentStatus,
              prevTracking: existingTracking,
              nextTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
            });
            emailSummary = summarizeLifecycleEmailResults(emailResults);
          } catch (e) {
            console.error("[email] runcourier→postex fallback:", e?.message || e);
            emailSummary = {
              trackingEmail: "failed",
              trackingEmailOk: false,
              trackingEmailError: e?.message || "Email failed",
            };
          }

          await logActivity({
            user: user.userId,
            userName: adminName,
            action: `PostEx fallback booked for ${order.orderNumber}: ${postex.trackingNumber} (Run Courier refused ${result.origin || "origin"} → ${result.destination || bookingOptions.cityName || "dest"})`,
            resource: "Order",
            resourceId: orderId,
            type: "update",
            ip: requestIp(request),
          });

          const total = orderGrandTotal(order);
          // Branded CrazzyCars airbill (Via PostEx / Normal) — never a leftover RC invoice.
          let labelPdf = "";
          try {
            const fields = airbillFieldsFromOrder(order.toObject(), {
              trackingNumber: postex.trackingNumber,
              courier: "PostEx",
              orderType: String(order.postexShipType || "Normal").trim() || "Normal",
              settingsCourier: settings.courier || {},
            });
            const built = await buildStoreAirbillsPdf([
              { fields, orderNumber: order.orderNumber || fields.orderId },
            ]);
            if (built.success && built.pdf?.length) {
              labelPdf = Buffer.from(built.pdf).toString("base64");
            }
          } catch (e) {
            console.error("[runcourier] postex fallback airbill:", e?.message || e);
          }
          if (!labelPdf && label && !String(label).startsWith("http")) {
            labelPdf = String(label).replace(/^data:application\/pdf;base64,/, "");
          }
          return NextResponse.json({
            success: true,
            bookedVia: "postex_fallback",
            message: `Run Courier cannot deliver ${result.origin || "origin"} → ${
              result.destination || bookingOptions.cityName || "destination"
            } on this account. Booked via PostEx${matchedCity ? ` (${matchedCity})` : ""} instead.`,
            trackingNumber: postex.trackingNumber,
            selectedApi: "Postex",
            requestedApi: result.requestedApi || bookingOptions.selectedApi,
            courier: "Postex",
            postexFallback: {
              from: result.requestedApi || bookingOptions.selectedApi,
              reason: result.error || "Run Courier lane unavailable",
              matchedCity,
            },
            trackingUrl: order.trackingUrl,
            label: Boolean(labelPdf || label),
            hasLabel: Boolean(labelPdf || label),
            ...(labelPdf ? { labelPdfBase64: labelPdf } : {}),
            labelDownloadUrl: `/api/postex/label?trackingNumber=${encodeURIComponent(
              postex.trackingNumber
            )}&orderId=${encodeURIComponent(orderId)}&download=1`,
            ...emailSummary,
            order: {
              id: order._id.toString(),
              orderNumber: order.orderNumber,
              orderStatus: order.orderStatus,
              trackingNumber: order.trackingNumber,
              courier: order.courier,
              trackingUrl: order.trackingUrl,
              total,
            },
          });
        }
        // PostEx also failed — surface both errors.
        return NextResponse.json(
          {
            success: false,
            error: `${result.error || "Run Courier booking failed."} PostEx fallback also failed: ${
              postex.error || "unknown"
            }.`,
            selectedApi: result.selectedApi || bookingOptions.selectedApi,
            requestedApi: result.requestedApi || bookingOptions.selectedApi,
            origin: result.origin || "",
            destination: result.destination || "",
            coveredBy: result.coveredBy || [],
            autoFallback: result.autoFallback || null,
            postexError: postex.error || "",
            suggestions: postex.suggestions || [],
          },
          { status: 400 }
        );
      }

      const baseError = result.error || "Booking failed.";
      const coveredBy = Array.isArray(result.coveredBy) ? result.coveredBy : [];
      // Only nudge PostEx when NO Run Courier carrier covers this city.
      const laneHint =
        laneDead && !coveredBy.length
          ? " No Run Courier carrier covers this city. Use the separate PostEx booking section, or tick “Allow PostEx if Run Courier can’t deliver” and retry."
          : "";
      return NextResponse.json(
        {
          success: false,
          bookedVia: "runcourier",
          error: `${baseError}${laneHint}`,
          selectedApi: result.selectedApi || bookingOptions.selectedApi,
          requestedApi: result.requestedApi || bookingOptions.selectedApi,
          origin: result.origin || "",
          destination: result.destination || "",
          coveredBy,
          autoFallback: result.autoFallback || null,
          postexFallbackAvailable: Boolean(laneDead && !coveredBy.length),
        },
        { status: 400 }
      );
    }

    let label = result.label || "";
    const invoiceLink = String(result.invoiceLink || "").trim();
    if (!label && invoiceLink) {
      label = invoiceLink;
    }
    if (!label) {
      const labelRes = await fetchRunCourierLabel(result.trackingNumber, {
        settingsCourier: settings.courier,
        invoiceLink,
      });
      if (labelRes.success && labelRes.invoiceLink) label = labelRes.invoiceLink;
      else if (labelRes.success) label = labelRes.label;
    }

    applyRunCourierShipmentToOrder(order, {
      trackingNumber: result.trackingNumber,
      label,
      invoiceLink,
      adminName,
      selectedApi: result.selectedApi,
      rebook: Boolean(rebook || existingTracking),
    });

    await order.save();

    let emailSummary = { trackingEmail: "none", trackingEmailOk: false, trackingEmailError: "" };
    try {
      const emailResults = await dispatchOrderLifecycleEmails(order, {
        prevStatus,
        nextStatus: order.orderStatus,
        prevPayment: order.paymentStatus,
        nextPayment: order.paymentStatus,
        prevTracking: existingTracking,
        nextTracking: String(order.trackingNumber || order.tracking?.number || "").trim(),
      });
      emailSummary = summarizeLifecycleEmailResults(emailResults);
    } catch (e) {
      console.error("[email] runcourier book:", e?.message || e);
      emailSummary = {
        trackingEmail: "failed",
        trackingEmailOk: false,
        trackingEmailError: e?.message || "Email failed",
      };
    }

    await logActivity({
      user: user.userId,
      userName: adminName,
      action: `Run Courier shipment booked for ${order.orderNumber}: ${result.trackingNumber} (${result.selectedApi})`,
      resource: "Order",
      resourceId: orderId,
      type: "update",
      ip: requestIp(request),
    });

    const total = orderGrandTotal(order);
    const invoiceUrl = invoiceLink || (String(label).startsWith("http") ? label : "");
    // Prefer our PostEx-style full-A4 PDF (not a short custom page) for immediate download.
    let labelPdf = "";
    const bookedApi = result.selectedApi || order.runCourierApi || RUN_COURIER_DEFAULT_API;
    if (invoiceUrl && String(invoiceUrl).startsWith("http")) {
      try {
        const built = await buildRunCourierAirbillPdf(invoiceUrl, {
          orderNumber: order.orderNumber,
          runCourierApi: bookedApi,
        });
        if (built.success && built.pdf?.length) {
          labelPdf = Buffer.from(built.pdf).toString("base64");
        }
      } catch (e) {
        console.error("[runcourier] airbill pdf build:", e?.message || e);
      }
    }
    // Always stamp the booked last-mile (Trax / Leopards / …) — never digit→PostEx.
    if (!labelPdf) {
      try {
        const fields = airbillFieldsFromOrder(order.toObject(), {
          trackingNumber: result.trackingNumber,
          courier: displayCourierName(bookedApi),
          runCourierApi: bookedApi,
          orderType: String(order.runCourierProductType || order.runCourierServiceType || "Overnight"),
          settingsCourier: settings?.courier || {},
        });
        const built = await buildStoreAirbillsPdf([{ fields, orderNumber: order.orderNumber }]);
        if (built.success && built.pdf?.length) {
          labelPdf = Buffer.from(built.pdf).toString("base64");
        }
      } catch (e) {
        console.error("[runcourier] store airbill fallback:", e?.message || e);
      }
    }
    if (!labelPdf && label && !String(label).startsWith("http")) {
      labelPdf = String(label).replace(/^data:application\/pdf;base64,/, "");
    }
    const fallbackNote = result.autoFallback?.from
      ? ` Auto-switched from ${result.autoFallback.from} → ${result.autoFallback.to} (${result.autoFallback.city}) because the first courier does not cover that city.`
      : "";
    const carrierDisplay = displayCourierName(result.selectedApi || RUN_COURIER_DEFAULT_API);
    return NextResponse.json({
      success: true,
      bookedVia: "runcourier",
      message: `Shipment booked with ${carrierDisplay}.${fallbackNote}`,
      trackingNumber: result.trackingNumber,
      orderReference: result.orderReference || "",
      selectedApi: result.selectedApi,
      courier: carrierDisplay,
      requestedApi: result.requestedApi || result.selectedApi,
      autoFallback: result.autoFallback || null,
      trackingUrl: order.trackingUrl,
      label: Boolean(label || invoiceUrl),
      hasLabel: Boolean(label || invoiceUrl),
      invoiceUrl,
      // Inline PDF so the browser can save the airbill immediately on book.
      ...(labelPdf ? { labelPdfBase64: labelPdf } : {}),
      labelDownloadUrl: `/api/runcourier/label?trackingNumber=${encodeURIComponent(result.trackingNumber)}&orderId=${encodeURIComponent(orderId)}&download=1`,
      ...emailSummary,
      order: {
        id: order._id.toString(),
        orderNumber: order.orderNumber,
        orderStatus: order.orderStatus,
        trackingNumber: order.trackingNumber,
        courier: order.courier,
        trackingUrl: order.trackingUrl,
        runCourierApi: order.runCourierApi,
        total,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { success: false, error: e.message || "Could not book Run Courier shipment." },
      { status: 500 }
    );
  }
}
