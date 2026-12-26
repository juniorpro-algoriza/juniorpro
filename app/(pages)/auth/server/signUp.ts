"use server";

import type { ActionState } from "@server/types";
import { cookies } from "next/headers";
import { defaultMessageForStatus } from "../../../lib/apiError";
import { API_LANGUAGE } from "../../../server/lib/apiLanguage";
import {
  INVALID_INVITATION_MESSAGE,
  formDataToRecord,
  signUpSchema,
} from "../_lib/signUpRules";

/** Reads the API's errorMessage from a failed response ("" when there is none). */
const readErrorMessage = async (res: Response): Promise<string> => {
  try {
    const body: unknown = await res.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "errorMessage" in body &&
      typeof body.errorMessage === "string"
    ) {
      return body.errorMessage.trim();
    }
  } catch {
    // empty or not JSON
  }
  return "";
};

type payloadType = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  invitationId?: string | null;
  enablerEmail?: string;
};

export const signUp = async (
  prevState: ActionState,
  formData: FormData
): Promise<ActionState> => {
  // The form runs the same checks before sending; this guards direct calls.
  const parsed = signUpSchema.safeParse(formDataToRecord(formData));
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid inputs",
    };
  }

  const { firstName, lastName, email, password, passwordConfirm, signInAs } =
    parsed.data;
  const isJunior = signInAs === "junior";
  const invitationId = (isJunior && parsed.data.invitationId) || null;

  // An invitation already links the junior to the enabler who sent it.
  const contributorEmail =
    isJunior && !invitationId
      ? parsed.data.contributorEmail || undefined
      : undefined;

  const url = signInAs === "contributor" ? "Enabler/sign-up" : "junior/sign-up";

  try {
    const payload: payloadType = {
      firstName,
      lastName,
      email,
      password,
      confirmPassword: passwordConfirm,
      invitationId,
    };

    // The API field is enablerEmail (JuniorSignUpRequest); contributorEmail
    // was ignored, so juniors were never linked to their enabler.
    if (contributorEmail) payload.enablerEmail = contributorEmail;

    const baseUrl = process.env.API_ROOT_URL || "https://dev-api.sawiha.com";
    const res = await fetch(`${baseUrl}/api/${url}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Accept-Language": API_LANGUAGE,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const message = await readErrorMessage(res);
      // An unknown or already used invitation returns 400 with no message.
      if (invitationId && res.status === 400 && !message) {
        return { success: false, error: INVALID_INVITATION_MESSAGE };
      }
      return {
        success: false,
        error: message || defaultMessageForStatus(res.status),
      };
    }

    const cookieStore = await cookies();
    cookieStore.set("signup_email", email, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });

    if (contributorEmail)
      cookieStore.set("contributor_email", contributorEmail, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
      });

    return { success: true, error: null };
  } catch (err) {
    console.error(err);
    return { success: false, error: "Unexpected error" };
  }
};
