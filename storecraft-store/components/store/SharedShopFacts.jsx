/**
 * Single shared shop / COD / booking-advance block for PDPs (Task 10 / H2).
 * Descriptions must not repeat this paragraph — scrub strips it at serialize time.
 */
import {
  codBookingAdvanceStatement,
  deliveryFeeOnlyStatement,
} from "@/lib/storePolicyCopy";
import { productAllowsCod } from "@/lib/codEligibility";

export function SharedShopFacts({ product }) {
  const allowsCod = productAllowsCod(product);
  const delivery = deliveryFeeOnlyStatement();
  const cod = allowsCod
    ? codBookingAdvanceStatement()
    : "This item is prepaid at checkout (no Cash on Delivery).";

  return (
    <aside
      className="pdp-shared-shop-facts"
      aria-label="Shop delivery and payment"
      style={{
        marginTop: 16,
        padding: "12px 14px",
        background: "#F9FAFB",
        border: "1px solid #E5E7EB",
        borderRadius: 8,
        fontSize: 13,
        lineHeight: 1.55,
        color: "#374151",
      }}
    >
      <p style={{ margin: 0 }}>
        CrazzyCars.pk ships from Gujranwala across Pakistan. Delivery {delivery} {cod}
      </p>
    </aside>
  );
}
