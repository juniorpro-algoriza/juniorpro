"use client";

import { Breadcrumb, MainCard, Skeleton } from "@components";
import {
  formatAmount,
  formatApiDate,
  formatApiDateTime,
  getErrorStatus,
  localizedName,
} from "@lib";
import { Copy } from "lucide-react";
import Link from "next/link";
import React from "react";
import { toast } from "sonner";
import {
  Field,
  ListError,
  NotFoundState,
  PaymentStatusBadge,
  SectionCard,
  StripeCheck,
  SubscriptionStatusBadge,
} from "../../_shared";
import { usePayment, useVerifyAdminPayment } from "../../tanstack/payments";

export default function PaymentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const paymentId = Number(id);
  const {
    data: payment,
    isLoading,
    isError,
    error,
    refetch,
  } = usePayment(paymentId);
  const verify = useVerifyAdminPayment();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-64 w-full rounded-[32px]" />
      </div>
    );
  }

  if (isError && getErrorStatus(error) === 404) {
    return (
      <NotFoundState
        title="Payment not found"
        backHref="/admin/payments"
        backLabel="Back to payments"
      />
    );
  }

  if (isError || !payment) {
    return (
      <MainCard>
        <ListError error={error} onRetry={() => refetch()} />
      </MainCard>
    );
  }

  const sub = payment.subscription ?? null;

  const copyProviderId = async () => {
    if (!payment.providerPaymentId) return;
    try {
      await navigator.clipboard.writeText(payment.providerPaymentId);
      toast.success("Copied");
    } catch {
      toast.error("Couldn't copy. Select the text instead.");
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Payments", href: "/admin/payments" },
          { title: `#${payment.id}`, href: `/admin/payments/${payment.id}` },
        ]}
      />

      {/* Read-only: no edit, delete, refund or "mark as paid". */}
      <SectionCard
        title={`Payment #${payment.id}`}
        action={<PaymentStatusBadge status={payment.status} />}
      >
        <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
          <Field label="Amount">
            {formatAmount(payment.amount, payment.currency)}
          </Field>
          <Field label="Provider">{payment.provider || "—"}</Field>
          <Field label="Provider payment id">
            <span className="inline-flex items-center gap-2">
              <span className="font-mono text-xs break-all">
                {payment.providerPaymentId || "—"}
              </span>
              {payment.providerPaymentId && (
                <button
                  type="button"
                  onClick={copyProviderId}
                  aria-label="Copy provider payment id"
                  className="text-gray-400 hover:text-blue-main cursor-pointer"
                >
                  <Copy className="size-4" />
                </button>
              )}
            </span>
          </Field>
          <Field label="Checkout started">
            {formatApiDateTime(payment.creationDate)}
          </Field>
          <Field label="Last updated">
            {formatApiDateTime(payment.modificationDate)}
          </Field>
        </div>
        <div className="pt-2">
          <StripeCheck
            isPending={verify.isPending}
            run={() => verify.mutateAsync(paymentId)}
          />
        </div>
      </SectionCard>

      <SectionCard title="Subscription">
        {sub ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
              <Field label="Package">
                {localizedName(sub.packageNameEn, sub.packageNameAr)}
              </Field>
              <Field label="Status">
                <SubscriptionStatusBadge status={sub.status} />
              </Field>
              <Field label="Period">
                {formatApiDate(sub.startDate)} – {formatApiDate(sub.endDate)}
              </Field>
              <Field label="Enabler">
                {sub.enablerName || "Unknown"}
                {sub.enablerEmail && (
                  <span className="block text-xs text-gray-500">
                    {sub.enablerEmail}
                  </span>
                )}
              </Field>
            </div>
            <div className="flex gap-4 text-sm font-semibold">
              <Link
                href={`/admin/subscriptions/${sub.id}`}
                className="text-blue-main hover:underline"
              >
                Open subscription
              </Link>
              <Link
                href={`/admin/enablers/${sub.enablerId}`}
                className="text-blue-main hover:underline"
              >
                Open enabler
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-500">Not linked to a subscription</p>
        )}
      </SectionCard>
    </div>
  );
}
