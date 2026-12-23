"use server";

import { customFetch, toActionResult } from "@server/lib";

/** Returns the Stripe checkout URL. `id` is the package id. */
export async function postSubscribe(id: number) {
  return toActionResult(() =>
    customFetch("/api/Enabler-package/subscripe/{id}", {
      method: "post",
      path: { id },
    })
  );
}
