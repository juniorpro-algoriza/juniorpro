"use client";

import { useState, useEffect, startTransition } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { signUp } from "../server/signUp";
import { findSignUpError, formDataToRecord } from "../_lib/signUpRules";
import { SignUpInputs } from "./SignUpInputs";
import { SignUpRadio } from "./SignUpRadio";

export const SignUpForm = ({
  invited = false,
  invitationId,
}: {
  invited?: boolean;
  invitationId?: string;
}) => {
  const [signInAs, setSignInAs] = useState<"junior" | "contributor">(
    invited || invitationId ? "junior" : "contributor"
  );

  const [state, formAction, isPending] = useActionState(signUp, {
    success: false,
    error: null,
  });

  const router = useRouter();

  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.success) {
      toast.success("Signed up, please verify OTP");
      router.push("/auth/verify-otp");
    }
  }, [state, router]);

  // Check the values before sending, so a weak password never reaches the
  // API (with an invitation, a refused request can use it up). Calling the
  // action here instead of through <form action> also keeps the typed values
  // and the invitation after the API refuses the sign-up.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const error = findSignUpError(formDataToRecord(formData));
    if (error) {
      toast.error(error);
      return;
    }
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* Radio */}
      <SignUpRadio
        value={signInAs}
        onChange={setSignInAs}
        invitationId={invitationId}
      />
      <input type="hidden" name="signInAs" value={signInAs} />

      {/* Hidden invitationId */}
      {invitationId && (
        <input type="hidden" name="invitationId" value={invitationId} />
      )}

      {/* Inputs */}
      <SignUpInputs
        isPending={isPending}
        signInAs={signInAs}
        invitationId={invitationId}
      />
    </form>
  );
};
