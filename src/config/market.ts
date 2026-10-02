/** Launch-market defaults shared by UI and domain rules. Store amounts in agorot. */
export const MARKET = {
  country: "PS",
  currency: "ILS",
  timeZone: "Asia/Hebron",
  bookingDurationMinutes: 60,
} as const;

/** Format minor units without floating-point arithmetic in persistence code. */
export function formatPrice(agorot: number, language = "en") {
  return new Intl.NumberFormat(language === "ar" ? "ar-PS" : "en-IL", {
    style: "currency",
    currency: MARKET.currency,
  }).format(agorot / 100);
}
