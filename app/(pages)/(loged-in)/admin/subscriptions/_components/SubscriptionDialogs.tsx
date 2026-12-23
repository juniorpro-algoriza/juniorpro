"use client";

import {
  addDaysYmd,
  formatApiDate,
  getErrorMessage,
  maxYmd,
  riyadhNowString,
  SubscriptionStatus,
  toApiEndOfDay,
} from "@lib";
import { useState } from "react";
import { toast } from "sonner";
import { ReasonDialog } from "../../_shared";
import {
  useCancelSubscription,
  useExpireSubscription,
  useExtendSubscription,
} from "../../tanstack/subscriptions";

interface BaseProps {
  subscriptionId: number;
  onClose: () => void;
}

export const ExtendDialog = ({
  subscriptionId,
  currentEndDate,
  onClose,
}: BaseProps & { currentEndDate?: string }) => {
  const { mutate, isPending, error, reset } = useExtendSubscription();
  const endYmd = currentEndDate?.slice(0, 10);
  const todayYmd = riyadhNowString().slice(0, 10);
  // From the day after the current end date, and not in the past.
  const minYmd = endYmd ? maxYmd(addDaysYmd(endYmd, 1), todayYmd) : todayYmd;
  const [newEnd, setNewEnd] = useState("");

  return (
    <ReasonDialog
      title="Extend subscription"
      description={
        <p>
          Current end date:{" "}
          <b className="text-gray-900">{formatApiDate(currentEndDate)}</b>
        </p>
      }
      confirmLabel="Extend"
      isPending={isPending}
      error={error ? getErrorMessage(error) : null}
      validateExtra={() => {
        if (!newEnd) return "Please pick the new end date.";
        if (newEnd < minYmd)
          return `The new end date must be on or after ${formatApiDate(minYmd)}.`;
        return null;
      }}
      onClose={onClose}
      onConfirm={(reason) => {
        reset();
        mutate(
          {
            id: subscriptionId,
            // The chosen day is included; never send a date ending in Z.
            newEndDate: toApiEndOfDay(newEnd),
            reason,
          },
          {
            onSuccess: () => {
              toast.success("Subscription extended");
              onClose();
            },
          }
        );
      }}
    >
      <div className="space-y-2">
        <label
          htmlFor="extend-date"
          className="block text-sm font-medium text-midnight"
        >
          New end date
        </label>
        <input
          id="extend-date"
          type="date"
          min={minYmd}
          value={newEnd}
          onChange={(e) => setNewEnd(e.target.value)}
          disabled={isPending}
          className="w-full rounded-2xl border border-gray-200 px-3 py-3 text-sm"
        />
        <p className="text-xs text-gray-500">
          The plan stays active until 23:59 (Riyadh time) on the chosen day.
        </p>
      </div>
    </ReasonDialog>
  );
};

export const ExpireDialog = ({ subscriptionId, onClose }: BaseProps) => {
  const { mutate, isPending, error, reset } = useExpireSubscription();
  return (
    <ReasonDialog
      title="Expire subscription now"
      description={<p>The plan ends now. This can&apos;t be undone.</p>}
      confirmLabel="Expire now"
      confirmIntent="warningMain"
      isPending={isPending}
      error={error ? getErrorMessage(error) : null}
      onClose={onClose}
      onConfirm={(reason) => {
        reset();
        mutate(
          { id: subscriptionId, reason },
          {
            onSuccess: () => {
              toast.success("Subscription expired");
              onClose();
            },
          }
        );
      }}
    />
  );
};

export const CancelDialog = ({
  subscriptionId,
  status,
  onClose,
}: BaseProps & { status?: number }) => {
  const { mutate, isPending, error, reset } = useCancelSubscription();
  return (
    <ReasonDialog
      title="Cancel subscription"
      description={
        <>
          <p>
            The plan is cancelled and can&apos;t be reactivated.{" "}
            <b className="text-gray-900">No money is refunded.</b>
          </p>
          {status === SubscriptionStatus.Pending && (
            <p>
              If the enabler still has the payment page open, they may still be
              able to pay.
            </p>
          )}
        </>
      }
      confirmLabel="Cancel subscription"
      confirmIntent="dangerMain"
      isPending={isPending}
      error={error ? getErrorMessage(error) : null}
      onClose={onClose}
      onConfirm={(reason) => {
        reset();
        mutate(
          { id: subscriptionId, reason },
          {
            onSuccess: () => {
              toast.success("Subscription cancelled");
              onClose();
            },
          }
        );
      }}
    />
  );
};
