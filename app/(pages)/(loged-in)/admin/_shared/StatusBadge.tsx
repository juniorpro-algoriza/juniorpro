import { cx } from "@lib";
import { PAYMENT_STATUS_META, SUBSCRIPTION_STATUS_META, type Tone } from "@lib";
import type { ReactNode } from "react";

const TONE_CLASS: Record<Tone, string> = {
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  green: "bg-green-50 text-green-700 border-green-200",
  red: "bg-red-50 text-red-700 border-red-200",
  grey: "bg-gray-100 text-gray-600 border-gray-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
};

export const Badge = ({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
}) => (
  <span
    className={cx(
      "inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold border",
      TONE_CLASS[tone],
      className
    )}
  >
    {children}
  </span>
);

export const SubscriptionStatusBadge = ({ status }: { status?: number }) => {
  const meta = status ? SUBSCRIPTION_STATUS_META[status] : undefined;
  if (!meta) return <Badge tone="grey">Unknown</Badge>;
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
};

export const PaymentStatusBadge = ({ status }: { status?: number | null }) => {
  const meta = status ? PAYMENT_STATUS_META[status] : undefined;
  if (!meta) return <Badge tone="grey">No payment</Badge>;
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
};

export const ActiveBadge = ({ isActive }: { isActive?: boolean }) =>
  isActive ? (
    <Badge tone="green">Active</Badge>
  ) : (
    <Badge tone="grey">Deactivated</Badge>
  );

export const VerifiedBadge = ({ isVerified }: { isVerified?: boolean }) =>
  isVerified ? (
    <Badge tone="blue">Verified</Badge>
  ) : (
    <Badge tone="amber">Not verified</Badge>
  );
