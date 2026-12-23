import { PaymentStatus, SubscriptionStatus } from "@lib";

/** "Which buttons to show" table, docs/backend/admin-billing/03-subscriptions.md */
export function getAllowedActions(status?: number, paymentId?: number | null) {
  return {
    extend: status === SubscriptionStatus.Active,
    expire: status === SubscriptionStatus.Active,
    cancel:
      status === SubscriptionStatus.Pending ||
      status === SubscriptionStatus.Active,
    checkPayment: paymentId != null,
  };
}

/** "Paid but not active" warnings. Returns null when nothing to warn about. */
export function getPaidWarning(
  status?: number,
  paymentStatus?: number | null
): { text: string; hint?: string } | null {
  if (paymentStatus !== PaymentStatus.Succeeded) return null;
  if (
    status === SubscriptionStatus.Pending ||
    status === SubscriptionStatus.Failed
  )
    return {
      text: "This plan was paid, but a newer plan is active.",
      hint: "To switch, expire or cancel the newer plan, then use “Check payment” on this one.",
    };
  if (status === SubscriptionStatus.Cancelled)
    return {
      text: "Payment received for a cancelled plan. A refund must be made in Stripe.",
    };
  return null;
}
