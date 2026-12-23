"use client";

import { paymentReturnAtom } from "@atoms";
import { useSetAtom } from "jotai";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

interface PaymentModalProps {
  sessionId?: string | null;
}

/**
 * Registered as the "PaymentModal" URL modal: Stripe returns to
 * `/contributor/subscription?modal=PaymentModal&sessionId=...`.
 *
 * It only captures the session id and removes `modal` and `sessionId` from the
 * address, so a refresh never starts the check again. The visible result is
 * rendered by PaymentResultHost (mounted in the logged-in layout).
 */
export const PaymentModal = ({ sessionId }: PaymentModalProps) => {
  const setPaymentReturn = useSetAtom(paymentReturnAtom);
  const router = useRouter();
  const pathname = usePathname();
  const captured = useRef(false);

  useEffect(() => {
    if (captured.current) return;
    captured.current = true;
    setPaymentReturn({ sessionId: sessionId ?? null });
    router.replace(pathname, { scroll: false });
  }, [sessionId, setPaymentReturn, router, pathname]);

  return null;
};
