"use client";

import { Breadcrumb, Button, MainCard, Skeleton } from "@components";
import {
  FeatureKey,
  formatAmount,
  formatApiDate,
  formatApiDateTime,
  formatDuration,
  getErrorStatus,
  isPastApiDate,
  localizedName,
  SubscriptionStatus,
} from "@lib";
import Link from "next/link";
import React, { useState } from "react";
import {
  Alert,
  Field,
  ListError,
  NotFoundState,
  PastDate,
  PaymentStatusBadge,
  SectionCard,
  StripeCheck,
  SubscriptionStatusBadge,
} from "../../_shared";
import {
  useSubscriptionDetails,
  useVerifySubscriptionActivation,
} from "../../tanstack/subscriptions";
import { AuditHistory } from "../_components/AuditHistory";
import { SeatsSection } from "../_components/seats/SeatsSection";
import {
  CancelDialog,
  ExpireDialog,
  ExtendDialog,
} from "../_components/SubscriptionDialogs";
import {
  getAllowedActions,
  getPaidWarning,
} from "../_components/subscriptionActions";

type DialogName = "extend" | "expire" | "cancel" | null;

export default function SubscriptionDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const subscriptionId = Number(id);
  const { data, isLoading, isError, error, refetch } =
    useSubscriptionDetails(subscriptionId);
  const verify = useVerifySubscriptionActivation();
  const [dialog, setDialog] = useState<DialogName>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-40 w-full rounded-[32px]" />
        <Skeleton className="h-96 w-full rounded-[32px]" />
      </div>
    );
  }

  if (isError && getErrorStatus(error) === 404) {
    return (
      <NotFoundState
        title="Subscription not found"
        backHref="/admin/subscriptions"
        backLabel="Back to subscriptions"
      />
    );
  }

  if (isError || !data?.subscriptionData) {
    return (
      <MainCard>
        <ListError error={error} onRetry={() => refetch()} />
      </MainCard>
    );
  }

  const sub = data.subscriptionData;
  const payment = data.payment ?? null;
  const features = data.features ?? [];
  const audit = data.auditLog ?? [];
  const actions = getAllowedActions(sub.status, sub.paymentId);
  const warning = getPaidWarning(sub.status, sub.paymentStatus);
  const packageName = localizedName(sub.packageNameEn, sub.packageNameAr);
  const activeButEnded =
    sub.status === SubscriptionStatus.Active && isPastApiDate(sub.endDate);

  return (
    <div className="space-y-6">
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Subscriptions", href: "/admin/subscriptions" },
          { title: `#${sub.id}`, href: `/admin/subscriptions/${sub.id}` },
        ]}
      />

      {/* Header */}
      <MainCard classname="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-black text-gray-900">
                {packageName}
              </h1>
              <SubscriptionStatusBadge status={sub.status} />
            </div>
            <p className="text-sm text-gray-500">
              Subscription #{sub.id} ·{" "}
              <Link
                href={`/admin/enablers/${sub.enablerId}`}
                className="font-semibold text-blue-main hover:underline"
              >
                {sub.enablerName || "Unknown enabler"}
              </Link>{" "}
              {sub.enablerEmail && <span>({sub.enablerEmail})</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {actions.extend && (
              <Button
                intent="main2"
                size="mainDefault"
                onClick={() => setDialog("extend")}
              >
                Extend
              </Button>
            )}
            {actions.expire && (
              <Button
                intent="warningMain"
                size="mainDefault"
                onClick={() => setDialog("expire")}
              >
                Expire now
              </Button>
            )}
            {actions.cancel && (
              <Button
                intent="dangerMain"
                size="mainDefault"
                onClick={() => setDialog("cancel")}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>

        {warning && (
          <Alert tone="warning">
            <p className="font-semibold">{warning.text}</p>
            {warning.hint && <p>{warning.hint}</p>}
          </Alert>
        )}
        {activeButEnded && (
          <Alert tone="info">
            The end date has passed but the plan is still Active. Automatic
            expiry is off for now, so the status is the source of truth.
          </Alert>
        )}
      </MainCard>

      {/* Summary */}
      <SectionCard title="Summary">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <Field label="Price">
            {formatAmount(sub.price, payment?.currency)}
          </Field>
          <Field label="Duration">
            {formatDuration(sub.duration, sub.durationType)}
          </Field>
          <Field label="Start">{formatApiDate(sub.startDate)}</Field>
          <Field label="End">
            <PastDate
              value={sub.endDate}
              highlight={sub.status === SubscriptionStatus.Active}
            />
          </Field>
          <Field label="Created">{formatApiDateTime(sub.creationDate)}</Field>
          <Field label="Seats">
            {sub.seatsUsed ?? 0} / {sub.juniorCapacity ?? 0}
          </Field>
          <Field label="Payment confirmed">
            {sub.isPaymentConfirmed ? "Yes" : "No"}
          </Field>
          <Field label="Payment status">
            <PaymentStatusBadge status={sub.paymentStatus} />
          </Field>
        </div>
      </SectionCard>

      {/* Features: what the enabler bought */}
      <SectionCard title="Features">
        {features.length === 0 ? (
          <p className="text-sm text-gray-500">No features.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {features.map((f) => (
              <li
                key={f.featureId}
                className="flex items-center justify-between py-3 text-sm"
              >
                <span className="font-medium text-gray-900">
                  {localizedName(f.nameEn, f.nameAr)}
                </span>
                <span className="text-gray-600">
                  {f.key === FeatureKey.Count
                    ? f.limitCount == null
                      ? "Unlimited"
                      : f.limitCount
                    : "Included"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SeatsSection subscriptionId={subscriptionId} status={sub.status} />

      {/* Payment */}
      <SectionCard
        title="Payment"
        action={
          payment?.id ? (
            <Link
              href={`/admin/payments/${payment.id}`}
              className="text-sm font-semibold text-blue-main hover:underline"
            >
              Open payment
            </Link>
          ) : undefined
        }
      >
        {payment ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
            <Field label="Amount">
              {formatAmount(payment.amount, payment.currency)}
            </Field>
            <Field label="Status">
              <PaymentStatusBadge status={payment.status} />
            </Field>
            <Field label="Provider">{payment.provider || "—"}</Field>
            <Field label="Provider payment id">
              <span className="font-mono text-xs">
                {payment.providerPaymentId || "—"}
              </span>
            </Field>
            <Field label="Checkout started">
              {formatApiDateTime(payment.creationDate)}
            </Field>
          </div>
        ) : (
          <p className="text-sm text-gray-500">No payment.</p>
        )}
        {actions.checkPayment && (
          <div className="pt-2 space-y-2">
            {(sub.status === SubscriptionStatus.Expired ||
              sub.status === SubscriptionStatus.Cancelled) && (
              <p className="text-xs text-gray-500">
                Checking won&apos;t reactivate an ended plan.
              </p>
            )}
            <StripeCheck
              label="Check payment"
              isPending={verify.isPending}
              run={() => verify.mutateAsync(subscriptionId)}
            />
          </div>
        )}
      </SectionCard>

      {/* History */}
      <SectionCard title="History">
        <AuditHistory entries={audit} />
      </SectionCard>

      {dialog === "extend" && (
        <ExtendDialog
          subscriptionId={subscriptionId}
          currentEndDate={sub.endDate}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "expire" && (
        <ExpireDialog
          subscriptionId={subscriptionId}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "cancel" && (
        <CancelDialog
          subscriptionId={subscriptionId}
          status={sub.status}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
