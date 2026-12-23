"use server";

import { customFetch } from "@server/lib";
import { parseApiError } from "@lib";

type ForgetPasswordResponse = { success: true } | { error: string };

export async function resetPassword(
  formData: FormData
): Promise<ForgetPasswordResponse> {
  const email = formData.get("email");

  if (!email || typeof email !== "string") {
    return { error: "Please enter a valid email address" };
  }

  try {
    await customFetch("/api/account/reset-password", {
      method: "post",
      data: { email },
    });

    return { success: true };
  } catch (err: unknown) {
    // err.message is customFetch's serialised error (JSON); show its text.
    const info = parseApiError(err);
    if (info.status === 404) {
      return { error: "We couldn't find an account with this email." };
    }
    return {
      error:
        info.status >= 500
          ? "Error sending reset email. Please try again."
          : info.errorMessage,
    };
  }
}
