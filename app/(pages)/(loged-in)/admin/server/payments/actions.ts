"use server";

import { customFetch, toActionResult } from "@server/lib";
import type { paths } from "../../../../../../api-schema";

export type PaymentListQuery = NonNullable<
  paths["/api/admin/payment"]["get"]["parameters"]["query"]
>;

export async function getPayments(params: PaymentListQuery) {
  return toActionResult(() =>
    customFetch("/api/admin/payment", { method: "get", params })
  );
}

export async function getPaymentById(id: number) {
  return toActionResult(() =>
    customFetch("/api/admin/payment/{id}", { method: "get", path: { id } })
  );
}

/** Asks Stripe for the current state. Safe to repeat. */
export async function verifyAdminPayment(id: number) {
  return toActionResult(() =>
    customFetch("/api/admin/payment/verify/{id}", {
      method: "post",
      path: { id },
    })
  );
}
