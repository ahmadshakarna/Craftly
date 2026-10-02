export type PaymentState =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "partially_refunded"
  | "refunded";
export type VerifiedPaymentEvent = {
  eventId: string;
  paymentId: string;
  externalId: string;
  amountAgorot: number;
  currency: "ILS";
  state: "succeeded" | "failed" | "cancelled";
};
/** Only verified gateway events advance collection. Browser redirects never prove a payment. */
export function nextPaymentState(
  current: PaymentState,
  event: VerifiedPaymentEvent,
  expected: { amountAgorot: number; currency: string; externalId: string },
) {
  if (
    event.amountAgorot !== expected.amountAgorot ||
    event.currency !== expected.currency ||
    event.externalId !== expected.externalId
  )
    throw new Error("Payment event mismatch");
  if (
    current === "succeeded" ||
    current === "partially_refunded" ||
    current === "refunded"
  )
    return current;
  if (current === "cancelled" && event.state === "succeeded")
    throw new Error("Late payment requires reconciliation");
  return event.state;
}
/** No commission policy is inferred from the service price. Amounts are integer minor units. */
export function validateRefund(
  paid: number,
  alreadyRefunded: number,
  requested: number,
) {
  if (
    ![paid, alreadyRefunded, requested].every(Number.isSafeInteger) ||
    paid <= 0 ||
    alreadyRefunded < 0 ||
    requested <= 0 ||
    alreadyRefunded + requested > paid
  )
    throw new Error("Invalid refund amount");
  return alreadyRefunded + requested === paid
    ? "refunded"
    : "partially_refunded";
}
