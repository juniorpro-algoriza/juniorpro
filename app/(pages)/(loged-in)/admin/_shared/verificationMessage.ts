import { ProviderState, SubscriptionStatus } from "@lib";
import type { components } from "../../../../../api-schema";

export type PaymentVerification =
  components["schemas"]["Sawiha.Services.DTO.AdminPaymentModels.AdminPaymentVerificationModel"];

export type VerificationTone = "success" | "warning" | "info" | "error";

/** Message table from docs/backend/admin-billing/05-payments.md "Check with Stripe". */
export const getVerificationMessage = (
  result: PaymentVerification | null | undefined
): { tone: VerificationTone; text: string } => {
  const state = result?.providerState;
  const subStatus = result?.payment?.subscription?.status;

  if (state === ProviderState.Paid) {
    if (subStatus === SubscriptionStatus.Active)
      return {
        tone: "success",
        text: "Payment confirmed. The plan is active.",
      };
    if (
      subStatus === SubscriptionStatus.Pending ||
      subStatus === SubscriptionStatus.Failed
    )
      return {
        tone: "warning",
        text: "Payment confirmed, but a newer plan is active.",
      };
    if (
      subStatus === SubscriptionStatus.Expired ||
      subStatus === SubscriptionStatus.Cancelled
    )
      return {
        tone: "info",
        text: "Payment confirmed. The plan has ended and wasn't reactivated.",
      };
    return { tone: "success", text: "Payment confirmed." };
  }
  if (state === ProviderState.Pending)
    return { tone: "info", text: "Stripe hasn't received the payment yet." };
  if (state === ProviderState.Failed)
    return {
      tone: "error",
      text: "Stripe reports that the payment failed or the checkout expired.",
    };
  return { tone: "info", text: "Stripe returned an unknown state." };
};

export const VERIFY_409_TEXT =
  "Stripe's amount, currency or subscription doesn't match ours. Contact the backend team.";
