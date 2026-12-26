"use server";

import { customFetch, toActionResult } from "@server/lib";

/**
 * Joins a challenge. Returns an ActionResult so the API's errorMessage
 * (e.g. 422 "Complete at least 5 missions to unlock this") reaches the client
 * in production builds.
 */
export async function joinChallenge(id: number) {
  return toActionResult(() =>
    customFetch("/api/junior-challenge/join/{id}", {
      method: "post",
      path: { id },
    })
  );
}
