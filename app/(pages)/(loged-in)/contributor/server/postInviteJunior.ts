"use server";

import { customFetch, toActionResult } from "@server/lib";

/**
 * Creates a junior invitation. The API returns true even when the email
 * could not be sent, so the page says "Invitation created".
 */
export async function postInviteJunior(email: string) {
  return toActionResult(() =>
    customFetch("/api/Enabler/invite-junior", {
      method: "post",
      params: { email },
    })
  );
}
