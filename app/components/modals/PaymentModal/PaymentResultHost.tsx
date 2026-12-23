"use client";

import { paymentReturnAtom } from "@atoms";
import { useAtom } from "jotai";
import { PaymentResultModal } from "./PaymentResultModal";

/** Shows the payment result captured by PaymentModal after the return from Stripe. */
export const PaymentResultHost = () => {
  const [paymentReturn, setPaymentReturn] = useAtom(paymentReturnAtom);
  if (!paymentReturn) return null;
  return (
    <PaymentResultModal
      sessionId={paymentReturn.sessionId}
      onClose={() => setPaymentReturn(null)}
    />
  );
};
