/**
 * Single shared shop / COD / booking-advance / returns block for PDPs (Task 9–10).
 * Descriptions must not repeat this paragraph — scrub strips it at serialize time.
 */
import {
  codBookingAdvanceStatement,
  deliveryFeeOnlyStatement,
  returnsPolicyCanonical,
} from "@/lib/storePolicyCopy";
import { productAllowsCod } from "@/lib/codEligibility";

export function SharedShopFacts({ product }) {
  const allowsCod = productAllowsCod(product);
  const delivery = deliveryFeeOnlyStatement();
  const cod = allowsCod
    ? codBookingAdvanceStatement()
    : "This item is prepaid at checkout (no Cash on Delivery).";
  const returns = returnsPolicyCanonical();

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
      <p style={{ margin: "8px 0 0" }}>{returns}</p>
    </aside>
  );
}
