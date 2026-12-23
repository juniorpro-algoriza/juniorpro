"use server";

import { customFetch, toActionResult } from "@server/lib";

/**
 * true = paid, false = not paid (processing, failed or the enabler went back).
 * Safe to call more than once.
 */
export async function verifyPayment(sessionId: string) {
  return toActionResult(() =>
    customFetch("/api/payments/confirm", {
      method: "post",
      data: { sessionId },
    })
  );
}
