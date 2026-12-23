"use server";

import { toActionResult } from "@server/lib";
import { getCurrentSubscription } from "./getCurrentSubscription";

/** Current plan as an ActionResult; data is null when the enabler has no active plan (404). */
export async function getCurrentSubscriptionResult() {
  return toActionResult(() => getCurrentSubscription());
}
