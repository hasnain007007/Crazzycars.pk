/**
 * Server-rendered product extras: delivery answer (from store rules) and owner content
 * (install steps, what's in the box, fitment notes). Each part shows only when filled.
 */
import { BulletList, NumberedSteps } from "@/components/seo/ContentBlocks";
import { deliveryAnswerParts } from "@/lib/deliveryAnswer";

export function ProductExtras({ product, price, storePayment }) {
  const delivery = deliveryAnswerParts(product, { price, storePayment });
  const notes = String(product?.fitmentNotes || "").trim();
  return (
    <section className="store-container pdp-extras" style={{ padding: "8px 16px 0", maxWidth: 1100 }}>
      <p
        aria-label="Delivery and payment"
        style={{ margin: "8px 0 0", padding: "10px 12px", background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, lineHeight: 1.6, color: "#374151" }}
      >
        {delivery.join(" ")}
      </p>
      {notes ? (
        <section style={{ marginTop: 20 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 8px" }}>Fitment notes</h2>
          <p style={{ margin: 0, lineHeight: 1.7 }}>{notes}</p>
        </section>
      ) : null}
      <BulletList title="What's in the box" items={product?.inTheBox} />
      <NumberedSteps title="How to install" steps={product?.installSteps} />
    </section>
  );
}
