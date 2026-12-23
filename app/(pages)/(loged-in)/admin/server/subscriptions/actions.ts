"use server";

import { customFetch, toActionResult } from "@server/lib";
import type { paths } from "../../../../../../api-schema";

export type SubscriptionListQuery = NonNullable<
  paths["/api/admin/package-subscription"]["get"]["parameters"]["query"]
>;

export async function getSubscriptions(params: SubscriptionListQuery) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription", { method: "get", params })
  );
}

export async function getSubscriptionDetails(id: number) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription/{id}", {
      method: "get",
      path: { id },
    })
  );
}

/** newEndDate must be "YYYY-MM-DDT23:59:59" (no Z). */
export async function extendSubscription(input: {
  id: number;
  newEndDate: string;
  reason: string;
}) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription/extend/{id}", {
      method: "put",
      path: { id: input.id },
      data: { newEndDate: input.newEndDate, reason: input.reason },
    })
  );
}

export async function expireSubscription(input: {
  id: number;
  reason: string;
}) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription/expire/{id}", {
      method: "put",
      path: { id: input.id },
      data: { reason: input.reason },
    })
  );
}

export async function cancelSubscription(input: {
  id: number;
  reason: string;
}) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription/cancel/{id}", {
      method: "put",
      path: { id: input.id },
      data: { reason: input.reason },
    })
  );
}

export async function verifySubscriptionActivation(id: number) {
  return toActionResult(() =>
    customFetch("/api/admin/package-subscription/verify-activation/{id}", {
      method: "put",
      path: { id },
    })
  );
}

export async function getPackageOptions() {
  return toActionResult(async () => {
    const res = await customFetch("/api/admin/package", {
      method: "get",
      params: { PageNumber: 1, PageSize: 100 },
    });
    return (res?.data ?? []).map((p) => ({
      id: p.id ?? 0,
      nameEn: p.nameEn ?? null,
      nameAr: p.nameAr ?? null,
    }));
  });
}
