/** Small arrow on the buttons that lead to the order (Buy now, Checkout, Place Order). Moves in globals.css "BUTTONS". */
export default function BuyArrow() {
  return (
    <svg className="cc-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}
