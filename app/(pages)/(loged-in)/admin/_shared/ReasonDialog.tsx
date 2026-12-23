"use client";

import { Button, Modal, Textarea } from "@components";
import { AlertTriangle } from "lucide-react";
import { useState, type ReactNode } from "react";

export const REASON_MAX = 500;

/** Required, not only spaces, at most 500 characters. Returns an error or null. */
export const validateReason = (reason: string): string | null => {
  if (!reason.trim()) return "Please enter a reason.";
  if (reason.length > REASON_MAX)
    return `The reason can be at most ${REASON_MAX} characters.`;
  return null;
};

type ConfirmIntent = "main2" | "dangerMain" | "warningMain" | "successMain";

interface ReasonDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmIntent?: ConfirmIntent;
  isPending: boolean;
  /** Server error to show inline; the dialog stays open (e.g. 422). */
  error?: string | null;
  /** Extra form fields rendered above the reason. Return an error from `validateExtra` to block submit. */
  children?: ReactNode;
  validateExtra?: () => string | null;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export const ReasonDialog = ({
  title,
  description,
  confirmLabel,
  confirmIntent = "main2",
  isPending,
  error,
  children,
  validateExtra,
  onConfirm,
  onClose,
}: ReasonDialogProps) => {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [extraError, setExtraError] = useState<string | null>(null);

  const reasonError = touched ? validateReason(reason) : null;

  const handleSubmit = () => {
    setTouched(true);
    const extra = validateExtra?.() ?? null;
    setExtraError(extra);
    if (validateReason(reason) || extra || isPending) return;
    onConfirm(reason.trim());
  };

  return (
    <Modal
      title={title}
      onClose={() => {
        if (!isPending) onClose();
      }}
      panelClassName="rounded-3xl max-w-lg w-full p-8"
    >
      <div className="space-y-5">
        <div className="text-sm text-gray-600 space-y-2">{description}</div>

        {children}
        {extraError && (
          <p className="text-sm font-medium text-red-600">{extraError}</p>
        )}

        <div className="space-y-1">
          <Textarea
            label="Reason"
            placeholder="Why are you doing this?"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            error={reasonError ?? undefined}
            disabled={isPending}
            rows={3}
          />
          <p
            className={`text-xs text-right ${
              reason.length > REASON_MAX ? "text-red-600" : "text-gray-400"
            }`}
          >
            {reason.length}/{REASON_MAX}
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle className="size-4 mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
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
            intent={confirmIntent}
            size="mainDefault"
            onClick={handleSubmit}
            disabled={isPending}
            isLoading={isPending}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
