import type { VerifiedPaymentEvent } from "@/domain/payment";
import { ApiError } from "./http";
/** Implement this contract only against signed merchant documentation; there is no invented bank endpoint. */
export interface PaymentGateway {
  createCheckout(input: {
    paymentId: string;
    amountAgorot: number;
    currency: "ILS";
    idempotencyKey: string;
  }): Promise<{ externalId: string; checkoutUrl: string }>;
  verifyEvent(rawBody: string, headers: Headers): Promise<VerifiedPaymentEvent>;
  refund(input: {
    externalId: string;
    amountAgorot: number;
    idempotencyKey: string;
  }): Promise<{ refundId: string }>;
}
export function configuredGateway(): PaymentGateway {
  // A flag cannot enable collection without an audited bank-specific implementation and merchant credentials.
  throw new ApiError(
    503,
    "Electronic payment is not activated. Agree payment with the provider",
  );
}
