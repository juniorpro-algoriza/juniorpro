// Plain module (no "use server"): imported by server action files.
import { unstable_rethrow } from "next/navigation";
import { parseApiError, type ActionResult } from "../../lib/apiError";

/**
 * Runs an API call and returns a serialisable result instead of throwing,
 * so the HTTP status and errorMessage reach the client in production builds.
 * Next.js redirects (e.g. the 401 handling in customFetch) are re-thrown.
 */
export async function toActionResult<T>(
  fn: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    unstable_rethrow(err);
    return { ok: false, error: parseApiError(err) };
  }
}
