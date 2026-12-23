"use server";

import { customFetch, toActionResult } from "@server/lib";

/** Returns the Stripe checkout URL. `id` is the package id. */
export async function postUpgradePlan(id: number) {
  return toActionResult(() =>
    customFetch("/api/Enabler-package/upgrade-plan/{id}", {
      method: "post",
      path: { id },
    })
  );
}
