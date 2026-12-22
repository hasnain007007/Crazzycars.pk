/**
 * Delivery problems: when a courier says a parcel could not be delivered (customer not
 * available, refused, address problem, …) or is going back to us, we keep the reason on the
 * order so staff can message the customer and see the reasons in one place.
 *
 * Pure: no database access. Used by every tracking refresh (PostEx + Run Courier), the
 * admin "Delivery problems" page and the customer's reply page.
 */

/** Plain names for staff. `customer` is how the message explains it to the customer. */
export const ISSUE_TYPES = {
  not_available: { label: "Customer not available", tone: "amber" },
  phone: { label: "Phone off or not answering", tone: "amber" },
  refused: { label: "Customer refused the parcel", tone: "rose" },
  address: { label: "Address problem", tone: "amber" },
  hold: { label: "Customer asked to hold it", tone: "sky" },
  other_attempt: { label: "Delivery attempt failed", tone: "amber" },
  return_started: { label: "Going back to us", tone: "rose" },
  returned: { label: "Came back to us", tone: "slate" },
};

/** What the customer chose on the reply page. */
export const REPLY_CHOICES = {
  will_receive: "Will receive it",
  change_details: "Asked to change address or phone",
  not_wanted: "Does not want it",
};

/** Why a customer does not want the parcel (reply page + staff can set it too). */
export const NOT_WANTED_REASONS = {
  not_home: "Was not at home / busy",
  changed_mind: "Changed their mind",
  mistake: "Ordered by mistake",
  price: "Price or delivery charge too high",
  too_slow: "Took too long to arrive",
  bought_elsewhere: "Bought it somewhere else",
  did_not_order: "Did not place this order",
  advance: "Did not want to pay the advance",
  other: "Other reason",
};

/** What staff decided. */
export const STAFF_ACTIONS = {
  reattempt: "Asked courier to deliver again",
  return: "Letting it come back",
  resolved: "Sorted out",
};

/** When to offer the customer a better time. */
export const WHEN_CHOICES = {
  today: "Today",
  tomorrow: "Tomorrow",
  day_after: "Day after tomorrow",
  other: "Another day",
};

const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
const lower = (s) => norm(s).toLowerCase();

function eventText(ev) {
  if (!ev || typeof ev !== "object") return "";
  const parts = [ev.description, ev.status].map(norm).filter(Boolean);
  // PostEx history rows carry the real message in description; status is often a placeholder.
  return [...new Set(parts)].filter((p) => p.toLowerCase() !== "update").join(" — ");
}

/** A delivered event (not "out for delivery", "waiting for delivery", "undelivered", …). */
export function isDeliveredText(text) {
  const s = lower(text);
  if (!s) return false;
  if (/undeliver|not deliver|attempt|out for|waiting for delivery|enroute for delivery|en route for delivery|for delivery/.test(s)) {
    return false;
  }
  return /\bdelivered\b/.test(s) || s === "ok";
}

/**
 * Sort one courier event text into a problem type, or null for normal movement.
 * Wording seen from PostEx: "Attempt Made: CNA(CUSTOMER NOT AVAILABLE)", "RFD(REFUSED TO RECEIVE)",
 * "ICA(INCOMPLETE ADDRESS)", "HCR(HCR)", "Waiting for Return", "Return Process Initiated",
 * "Return to LAHORE", "En Route to Merchant Warehouse", "Returned at Merchant Warehouse".
 */
export function classifyEventText(text) {
  const s = lower(text);
  if (!s) return null;
  if (/returned (at|to) (merchant|shipper|origin)|return delivered|returned to merchant|^returned$|delivered to (merchant|shipper)/.test(s)) {
    return "returned";
  }
  if (/waiting for return|return process|return to |return initiated|out for return|en route to merchant|enroute to merchant|return in transit|\brto\b|\brts\b|returning/.test(s)) {
    return "return_started";
  }
  const attempt = /attempt|undeliver|not deliver|failed|unsuccessful/.test(s);
  if (/\brfd\b|refus|reject|denied to receive|not accept/.test(s)) return "refused";
  if (/\bica\b|incomplete address|wrong address|address not|incorrect address|invalid address|\bnra\b|address issue|location not found|untraceable/.test(s)) {
    return "address";
  }
  if (/not (responding|answering|picking|reachable)|phone (off|switched|unreachable|not|busy)|switch(ed)? off|powered off|\bcnr\b|no response|\bnrs\b|unreachable/.test(s)) {
    return "phone";
  }
  if (/\bcna\b|not available|not at home|house (is )?(locked|closed)|door locked|premises closed|nobody at home|consignee not/.test(s)) {
    return "not_available";
  }
  if (/\bhcr\b|customer request|on hold|hold for|future (date|delivery)|reschedul|deliver later|asked to deliver|delay requested/.test(s)) {
    return "hold";
  }
  if (attempt) return "other_attempt";
  return null;
}

const ATTEMPT_TYPES = new Set(["not_available", "phone", "refused", "address", "hold", "other_attempt"]);

function eventDate(ev) {
  const raw = ev?.at || ev?.updatedAt || ev?.timestamp || "";
  const d = raw ? new Date(raw) : null;
  if (d && !Number.isNaN(d.getTime())) return d;
  const joined = [ev?.date, ev?.time].filter(Boolean).join(" ");
  const d2 = joined ? new Date(joined) : null;
  return d2 && !Number.isNaN(d2.getTime()) ? d2 : null;
}

/**
 * From a courier's events (newest first) work out the open delivery problem, or null.
 * @param {Array<{status?:string,description?:string,date?:string,time?:string,at?:string}>} events
 * @param {{ status?: string }} [current] the courier's current status line
 * @returns {null | { type, stage, cause, reason, attempts, at, reattempting, key }}
 */
export function deriveDeliveryIssue(events, current = {}) {
  const list = (Array.isArray(events) ? events : []).map((ev) => ({ ev, text: eventText(ev) })).filter((x) => x.text);
  const currentText = norm(current.status);
  if (isDeliveredText(currentText)) return null;
  if (list.length && isDeliveredText(list[0].text)) return null;

  let returned = null;
  let returning = null;
  let latestAttempt = null;
  let attempts = 0;
  for (const item of list) {
    const type = classifyEventText(item.text);
    if (!type) continue;
    if (type === "returned" && !returned) returned = item;
    else if (type === "return_started" && !returning) returning = item;
    else if (ATTEMPT_TYPES.has(type)) {
      attempts += 1;
      if (!latestAttempt) latestAttempt = { ...item, type };
    }
  }
  // The current status line alone can say "Returned" / "Attempted" when the history is thin.
  const currentType = classifyEventText(currentText);
  if (!returned && currentType === "returned") returned = { text: currentText, ev: {} };
  if (!returned && !returning && currentType === "return_started") returning = { text: currentText, ev: {} };
  if (!latestAttempt && currentType && ATTEMPT_TYPES.has(currentType)) {
    latestAttempt = { text: currentText, ev: {}, type: currentType };
    attempts = Math.max(attempts, 1);
  }

  const cause = latestAttempt?.type || "";
  if (returned || returning) {
    const hit = returned || returning;
    const type = returned ? "returned" : "return_started";
    return {
      type,
      stage: returned ? "returned" : "returning",
      cause,
      reason: latestAttempt?.text || hit.text,
      latest: hit.text,
      attempts,
      at: eventDate(hit.ev) || eventDate(latestAttempt?.ev) || null,
      reattempting: false,
      key: `${type}|${attempts}`,
    };
  }
  if (!latestAttempt) return null;
  // Rider is out again after the failed try (PostEx: "Enroute for Delivery" / "Waiting for Delivery").
  const idx = list.findIndex((x) => x === latestAttempt || x.text === latestAttempt.text);
  const newer = idx > 0 ? list.slice(0, idx) : [];
  const reattempting = newer.some((x) => /for delivery|out for delivery|enroute|en route/.test(lower(x.text)));
  return {
    type: latestAttempt.type,
    stage: "attempt",
    cause,
    reason: latestAttempt.text,
    latest: list[0]?.text || latestAttempt.text,
    attempts,
    at: eventDate(latestAttempt.ev),
    reattempting,
    key: `${latestAttempt.type}|${attempts}`,
  };
}

const ISSUE_HISTORY_MAX = 10;

/**
 * Store (or close) the delivery problem on an order document. Returns what changed so the
 * caller can add a timeline line. Never sends anything.
 * @returns {{ changed: boolean, opened?: boolean, closed?: boolean, issue?: object }}
 */
export function applyDeliveryIssue(order, derived, { now = new Date(), orderStatus } = {}) {
  const prev = order.deliveryIssue && typeof order.deliveryIssue === "object" ? order.deliveryIssue : null;
  const status = String(orderStatus || order.orderStatus || "").toLowerCase();
  const setIssue = (value) => {
    order.deliveryIssue = value;
    order.markModified?.("deliveryIssue");
  };

  if (!derived) {
    if (prev?.open && (status === "delivered" || status === "cancelled")) {
      setIssue({ ...prev, open: false, resolvedAt: now, resolution: status });
      return { changed: true, closed: true, issue: order.deliveryIssue };
    }
    return { changed: false };
  }

  if (prev && prev.key === derived.key) {
    const next = { ...prev, lastCheckedAt: now, reattempting: derived.reattempting, latest: derived.latest || prev.latest };
    // A problem staff closed stays closed until the courier reports something new.
    setIssue(next);
    return { changed: false, issue: next };
  }

  const history = Array.isArray(prev?.history) ? prev.history.slice(-(ISSUE_HISTORY_MAX - 1)) : [];
  if (prev?.type) {
    history.push({ type: prev.type, reason: prev.reason, at: prev.at || prev.detectedAt, messagedAt: prev.messagedAt || null });
  }
  const next = {
    open: true,
    key: derived.key,
    type: derived.type,
    stage: derived.stage,
    cause: derived.cause || "",
    reason: norm(derived.reason).slice(0, 200),
    latest: norm(derived.latest).slice(0, 200),
    attempts: derived.attempts || 0,
    at: derived.at || now,
    detectedAt: now,
    lastCheckedAt: now,
    reattempting: Boolean(derived.reattempting),
    // A new failed try needs a new message; the old reply and count are kept for staff.
    messagedAt: null,
    messageCount: Number(prev?.messageCount) || 0,
    lastMessagedAt: prev?.messagedAt || prev?.lastMessagedAt || null,
    customerReply: prev?.customerReply || null,
    staffAction: null,
    history,
  };
  setIssue(next);
  return { changed: true, opened: true, issue: next };
}

/** Plain label for the issue, adding the cause when the parcel is on its way back. */
export function issueLabel(issue) {
  if (!issue?.type) return "";
  const base = ISSUE_TYPES[issue.type]?.label || "Delivery problem";
  if ((issue.type === "return_started" || issue.type === "returned") && issue.cause && ISSUE_TYPES[issue.cause]) {
    return `${base} (${ISSUE_TYPES[issue.cause].label.toLowerCase()})`;
  }
  return base;
}

function firstName(order) {
  const n = norm(order?.shippingAddress?.name || order?.customer?.name || "");
  return n.split(" ")[0] || "";
}

function itemsSummary(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (!items.length) return "";
  const first = norm(items[0]?.name).slice(0, 60);
  return items.length > 1 ? `${first} + ${items.length - 1} more` : first;
}

/** Amount the rider will collect (COD), or 0. */
export function codAmountDue(order) {
  const method = lower(order?.paymentMethod || order?.payment?.method);
  if (method && !/cod|cash/.test(method)) return 0;
  for (const v of [order?.postexCodAmount, order?.payment?.remainingCod]) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
  }
  return 0;
}

const rupees = (n) => `Rs. ${Math.round(Number(n) || 0).toLocaleString("en-PK")}`;

/**
 * WhatsApp message for the customer, written for the problem the courier reported.
 * Plain English with a little Urdu; no prices in red, no pressure.
 */
export function buildDeliveryIssueMessage(order, issue, { replyUrl = "", trackUrl = "", storeName = "CrazzyCars.pk", shopPhone = "0328 4010007", courier = "" } = {}) {
  const name = firstName(order);
  const num = norm(order?.orderNumber);
  const items = itemsSummary(order);
  const what = items ? `your ${storeName} order #${num} (${items})` : `your ${storeName} order #${num}`;
  const rider = courier ? `The ${courier} rider` : "The rider";
  const type = issue?.type || "other_attempt";
  const cause = issue?.cause || "";

  const lines = [`Assalam o Alaikum${name ? ` ${name}` : ""},`, ""];
  switch (type) {
    case "not_available":
      lines.push(`${rider} came to deliver ${what}, but could not find you at the address.`);
      lines.push("Please tell us a good day and time, and we will send it again.");
      break;
    case "phone":
      lines.push(`${rider} tried to deliver ${what}, but could not reach you on your phone.`);
      lines.push("Please tell us a good time, or another number we can give the rider.");
      break;
    case "refused":
      lines.push(`${rider} says the parcel for ${what} was refused at delivery.`);
      lines.push("If this was a mistake, we will happily send it again. If something was wrong, please tell us why so we can fix it.");
      break;
    case "address":
      lines.push(`${rider} could not find your address for ${what}.`);
      lines.push("Please send your full address with a nearby landmark (for example a mosque, school or shop) and a number the rider can call.");
      break;
    case "hold":
      lines.push(`${rider} says you asked them to hold ${what}.`);
      lines.push("Please tell us which day suits you and we will arrange the delivery.");
      break;
    case "return_started":
      lines.push(`Delivery of ${what} could not be completed${cause === "refused" ? " because it was refused" : ""}, so the parcel is on its way back to us.`);
      lines.push("If you still want it, please reply now and we will try to send it to you again.");
      break;
    case "returned":
      lines.push(`${what.charAt(0).toUpperCase()}${what.slice(1)} came back to us because delivery could not be completed.`);
      lines.push("If you still want it, just reply and we will send it again.");
      break;
    default:
      lines.push(`${rider} tried to deliver ${what}, but the delivery did not go through.`);
      lines.push("Please tell us a good time, or if anything is wrong.");
  }

  const due = codAmountDue(order);
  if (due > 0 && type !== "returned") {
    lines.push("", `Amount to pay on delivery: ${rupees(due)}`);
  }
  if (replyUrl) {
    lines.push("", "Tap here to tell us what you would like (takes 10 seconds):", replyUrl);
  } else {
    lines.push("", "Please reply to this message.");
  }
  if (trackUrl && type !== "returned") {
    lines.push("", `Track your parcel: ${trackUrl}`);
  }
  lines.push("", `Shukriya, Team ${storeName}`, shopPhone ? `WhatsApp / call: ${shopPhone}` : "");
  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n").trim();
}

/** One line for staff: what the customer said on the reply page. */
export function replySummary(reply) {
  if (!reply?.choice) return "";
  const base = REPLY_CHOICES[reply.choice] || reply.choice;
  const bits = [];
  if (reply.choice === "will_receive" && reply.when) bits.push(WHEN_CHOICES[reply.when] || reply.when);
  if (reply.choice === "not_wanted" && reply.reason) bits.push(NOT_WANTED_REASONS[reply.reason] || reply.reason);
  if (reply.phone) bits.push(`phone ${reply.phone}`);
  if (reply.note) bits.push(`“${norm(reply.note).slice(0, 120)}”`);
  return bits.length ? `${base}: ${bits.join(" · ")}` : base;
}

/**
 * Read a courier tracking answer ({ status, events }) into the order: store/close the delivery
 * problem and add one timeline line when a new problem appears. Mutates the order only.
 * @returns {{ changed: boolean, opened?: boolean, closed?: boolean, issue?: object }}
 */
export function noteDeliveryIssueFromTracking(order, live, { now = new Date(), by = "courier-sync" } = {}) {
  if (!order || !live) return { changed: false };
  // An order already finished in our books (staff marked it delivered, or it was cancelled)
  // never opens a problem; an open one is closed instead.
  const finished = ["delivered", "cancelled", "refunded"].includes(String(order.orderStatus || "").toLowerCase());
  const derived = finished ? null : deriveDeliveryIssue(live.events, { status: live.status });
  const result = applyDeliveryIssue(order, derived, { now });
  if (result.opened && result.issue) {
    if (!Array.isArray(order.timeline)) order.timeline = [];
    order.timeline.push({
      status: order.orderStatus,
      title: `Delivery problem: ${issueLabel(result.issue)}`,
      description: `Courier: ${result.issue.reason || result.issue.latest || "no details"}`,
      timestamp: now,
      by,
    });
    order.markModified?.("timeline");
  }
  return result;
}
