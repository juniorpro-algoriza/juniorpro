"use client";

import { useQueryClient } from "@tanstack/react-query";
import { localizedName, parseApiError, unwrap } from "@lib";
import { useCallback, useEffect, useRef, useState } from "react";
import { QUERY_KEYS } from "../../../configs/queryKeys";
import {
  getCurrentSubscriptionResult,
  verifyPayment,
} from "../../../(pages)/(loged-in)/contributor/server";
import { clearCheckoutContext, readCheckoutContext } from "./checkoutStorage";

export type PaymentResultState =
  | { kind: "checking" }
  | { kind: "active"; planName: string; endDate?: string }
  | { kind: "contactSupport" }
  | { kind: "mismatch" }
  | { kind: "notConfirmed" }
  | { kind: "notPaid" }
  | { kind: "stripeDown"; message: string }
  | { kind: "error"; message: string };

const ATTEMPTS = 5;
const DELAY_MS = 3000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Coming back from Stripe doesn't mean the payment worked: always ask the API. */
export const usePaymentResult = (sessionId: string | null) => {
  const queryClient = useQueryClient();
  const [state, setState] = useState<PaymentResultState>({ kind: "checking" });
  const runId = useRef(0);

  const run = useCallback(async () => {
    // A newer run (Check again, unmount, strict-mode re-run) stops this one.
    const id = ++runId.current;
    const alive = () => id === runId.current;

    // Back on Stripe: missing or literal placeholder. Nothing was paid.
    if (!sessionId || sessionId.includes("CHECKOUT_SESSION_ID")) {
      setState({ kind: "notPaid" });
      return;
    }

    setState({ kind: "checking" });
    let paid = false;
    try {
      for (let i = 0; i < ATTEMPTS && alive(); i++) {
        const result = await verifyPayment(sessionId).then(unwrap);
        if (result === true) {
          paid = true;
          break;
        }
        if (i < ATTEMPTS - 1) await sleep(DELAY_MS);
      }
    } catch (err) {
      if (!alive()) return;
      const info = parseApiError(err);
      if (info.status === 400) setState({ kind: "notPaid" });
      else if (info.status === 409) setState({ kind: "mismatch" });
      else if (info.status === 502)
        setState({ kind: "stripeDown", message: info.errorMessage });
      else setState({ kind: "error", message: info.errorMessage });
      return;
    }
    if (!alive()) return;

    if (!paid) {
      setState({ kind: "notConfirmed" });
      return;
    }

    // Paid: the current plan from the API is the truth.
    try {
      const current = await getCurrentSubscriptionResult().then(unwrap);
      if (!alive()) return;
      const { previousSubscriptionId, kind } = readCheckoutContext();
      const unchanged =
        kind === "upgrade" &&
        current?.id != null &&
        current.id === previousSubscriptionId;

      if (!current || unchanged) {
        setState({ kind: "contactSupport" });
      } else {
        setState({
          kind: "active",
          planName: localizedName(current.nameEn, current.nameAr, "your plan"),
          endDate: current.endDate,
        });
      }
      clearCheckoutContext();
    } catch (err) {
      if (!alive()) return;
      setState({ kind: "error", message: parseApiError(err).errorMessage });
    } finally {
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.contributor.subscription,
      });
      void queryClient.invalidateQueries({
        queryKey: ["contributor", "packages"],
      });
    }
  }, [sessionId, queryClient]);

  useEffect(() => {
    void run();
    return () => {
      // Invalidate any loop still running (unmount / strict-mode re-run).
      // The live ref value is wanted here, not a copy.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      runId.current++;
    };
  }, [run]);

  return { state, checkAgain: run };
};
