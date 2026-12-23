"use client";

import { Button, Modal } from "@components";
import { getErrorMessage, getErrorStatus } from "@lib";
import Link from "next/link";
import { toast } from "sonner";
import { Alert, ReasonDialog } from "../../_shared";
import {
  useDeleteEnabler,
  useToggleEnablerActivation,
} from "../../tanstack/enablers";

export interface EnablerTarget {
  id: number;
  name: string;
  isActive: boolean;
  currentSubscriptionId?: number | null;
}

/**
 * The PUT switches the state: one request per confirm, no retries.
 * The real state is re-read from the API afterwards (onSettled invalidation).
 */
export const ToggleActivationDialog = ({
  enabler,
  onClose,
}: {
  enabler: EnablerTarget;
  onClose: () => void;
}) => {
  const { mutate, isPending, error, reset } = useToggleEnablerActivation();
  const deactivating = enabler.isActive;

  return (
    <ReasonDialog
      title={deactivating ? "Deactivate enabler" : "Activate enabler"}
      description={
        deactivating ? (
          <p>
            <b className="text-gray-900">{enabler.name}</b> will be signed out
            and won&apos;t be able to log in. The subscription isn&apos;t
            cancelled.
          </p>
        ) : (
          <p>
            <b className="text-gray-900">{enabler.name}</b> will be able to log
            in again.
          </p>
        )
      }
      confirmLabel={deactivating ? "Deactivate" : "Activate"}
      confirmIntent={deactivating ? "dangerMain" : "successMain"}
      isPending={isPending}
      error={error ? getErrorMessage(error) : null}
      onClose={onClose}
      onConfirm={(reason) => {
        if (isPending) return;
        reset();
        mutate(
          { id: enabler.id, reason },
          {
            onSuccess: () => {
              toast.success(
                deactivating ? "Account deactivated" : "Account activated"
              );
              onClose();
            },
          }
        );
      }}
    />
  );
};

export const DeleteEnablerDialog = ({
  enabler,
  onClose,
  onDeleted,
}: {
  enabler: EnablerTarget;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const { mutate, isPending, error, reset } = useDeleteEnabler();
  const refused = error && getErrorStatus(error) === 422;

  return (
    <Modal
      title="Delete enabler"
      onClose={() => {
        if (!isPending) onClose();
      }}
      panelClassName="rounded-3xl max-w-md w-full p-8"
    >
      <div className="space-y-5">
        <p className="text-sm text-gray-600">
          This will permanently delete{" "}
          <b className="text-gray-900">{enabler.name}</b>. This can&apos;t be
          undone.
        </p>
        {error && (
          <Alert tone="error">
            <p>{getErrorMessage(error)}</p>
            {refused && enabler.currentSubscriptionId != null && (
              <Link
                href={`/admin/subscriptions/${enabler.currentSubscriptionId}`}
                className="font-semibold underline"
              >
                View current subscription
              </Link>
            )}
          </Alert>
        )}
        <div className="flex items-center justify-end gap-3">
          <Button
            intent="main"
            size="mainDefault"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            intent="dangerMain"
            size="mainDefault"
            disabled={isPending || !!refused}
            isLoading={isPending}
            onClick={() => {
              reset();
              mutate(enabler.id, {
                onSuccess: () => {
                  toast.success("Enabler deleted");
                  onClose();
                  onDeleted?.();
                },
              });
            }}
          >
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
};
