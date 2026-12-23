"use client";

import { Button } from "@components";
import { parseApiError } from "@lib";
import { cx } from "@lib";
import { AlertTriangle, CheckCircle2, Info, RefreshCw } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  getVerificationMessage,
  VERIFY_409_TEXT,
  type PaymentVerification,
  type VerificationTone,
} from "./verificationMessage";

const ALERT_CLASS: Record<VerificationTone, string> = {
  success: "border-green-200 bg-green-50 text-green-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-blue-200 bg-blue-50 text-blue-800",
  error: "border-red-200 bg-red-50 text-red-700",
};

const ALERT_ICON: Record<VerificationTone, ReactNode> = {
  success: <CheckCircle2 className="size-4 mt-0.5 flex-shrink-0" />,
  warning: <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />,
  info: <Info className="size-4 mt-0.5 flex-shrink-0" />,
  error: <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />,
};

export const Alert = ({
  tone,
  children,
  className,
}: {
  tone: VerificationTone;
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cx(
      "flex items-start gap-2 rounded-2xl border p-3 text-sm",
      ALERT_CLASS[tone],
      className
    )}
  >
    {ALERT_ICON[tone]}
    <div className="space-y-2">{children}</div>
  </div>
);

type CheckState =
  | { kind: "idle" }
  | { kind: "done"; tone: VerificationTone; text: string }
  | { kind: "failed"; text: string; retry: boolean };

/**
 * "Check with Stripe" button + result message.
 * `run` must invalidate the related queries on success itself (the hooks do).
 */
export const StripeCheck = ({
  label = "Check with Stripe",
  isPending,
  run,
}: {
  label?: string;
  isPending: boolean;
  run: () => Promise<PaymentVerification | null | undefined>;
}) => {
  const [state, setState] = useState<CheckState>({ kind: "idle" });

  const check = async () => {
    if (isPending) return;
    setState({ kind: "idle" });
    try {
      const result = await run();
      setState({ kind: "done", ...getVerificationMessage(result) });
    } catch (err) {
      const info = parseApiError(err);
      if (info.status === 409)
        setState({ kind: "failed", text: VERIFY_409_TEXT, retry: false });
      else if (info.status === 502)
        setState({ kind: "failed", text: info.errorMessage, retry: true });
      else setState({ kind: "failed", text: info.errorMessage, retry: true });
    }
  };

  return (
    <div className="space-y-3">
      <Button
        intent="main"
        size="mainDefault"
        onClick={check}
        disabled={isPending}
        isLoading={isPending}
        icon={<RefreshCw className="size-4" />}
        iconPosition="left"
      >
        {isPending ? "Checking with Stripe…" : label}
      </Button>
      {state.kind === "done" && <Alert tone={state.tone}>{state.text}</Alert>}
      {state.kind === "failed" && (
        <Alert tone="error">
          <p>{state.text}</p>
          {state.retry && (
            <button
              type="button"
              onClick={check}
              className="font-semibold underline cursor-pointer"
            >
              Try again
            </button>
          )}
        </Alert>
      )}
    </div>
  );
};
