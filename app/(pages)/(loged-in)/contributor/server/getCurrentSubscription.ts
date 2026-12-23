"use server";

import { customFetch } from "@server/lib";

export async function getCurrentSubscription() {
  const subscription = customFetch(
    "/api/Enabler-package/current-subscription",
    {
      method: "get",
      graceful404: true,
    }
  );
  return subscription;
}
