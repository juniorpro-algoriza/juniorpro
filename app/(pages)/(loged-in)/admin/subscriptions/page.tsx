"use client";

import { Breadcrumb, Jumbotron } from "@components";
import {
  localizedName,
  PAYMENT_STATUS_OPTIONS,
  SUBSCRIPTION_STATUS_OPTIONS,
} from "@lib";
import { Suspense } from "react";
import {
  DateRangeFilter,
  numOrUndef,
  SearchFilter,
  SelectFilter,
  useUrlFilters,
} from "../_shared";
import { usePackageOptions } from "../tanstack/subscriptions";
import { SubscriptionsTable } from "./_components/SubscriptionsTable";

const FILTER_KEYS = [
  "q",
  "status",
  "pay",
  "pkg",
  "sf",
  "st",
  "ef",
  "et",
] as const;

const SubscriptionsContent = () => {
  const { values, page, setFilter, setFilters, setPage, clear, hasFilters } =
    useUrlFilters(FILTER_KEYS);
  const { data: packages = [] } = usePackageOptions();

  return (
    <>
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Subscriptions", href: "/admin/subscriptions" },
        ]}
      />
      <Jumbotron
        title="Subscriptions"
        description="Every enabler subscription with its payment, seats and history."
        imageClassName="bg-[linear-gradient(135deg,rgba(198,210,255,0.8)0%,rgba(238,242,255,0.8)100%)]"
        imageSrc="/images/handOnHand.svg"
      />

      <div className="flex flex-wrap items-end gap-4 mb-6">
        <SearchFilter
          value={values.q}
          onChange={(v) => setFilter("q", v)}
          placeholder="Search enabler name, email or package..."
        />
        <SelectFilter
          label="Status"
          value={values.status}
          options={SUBSCRIPTION_STATUS_OPTIONS}
          onChange={(v) => setFilter("status", v)}
        />
        <SelectFilter
          label="Payment"
          value={values.pay}
          options={PAYMENT_STATUS_OPTIONS}
          onChange={(v) => setFilter("pay", v)}
        />
        <SelectFilter
          label="Package"
          value={values.pkg}
          options={packages.map((p) => ({
            value: p.id,
            label: localizedName(p.nameEn, p.nameAr, `Package #${p.id}`),
          }))}
          onChange={(v) => setFilter("pkg", v)}
        />
        <DateRangeFilter
          label="Start date"
          from={values.sf}
          to={values.st}
          onChange={(f, t) => setFilters({ sf: f, st: t })}
        />
        <DateRangeFilter
          label="End date"
          from={values.ef}
          to={values.et}
          onChange={(f, t) => setFilters({ ef: f, et: t })}
        />
      </div>

      <SubscriptionsTable
        page={page}
        onPageChange={setPage}
        hasFilters={hasFilters}
        onClearFilters={clear}
        title="All Subscriptions"
        query={{
          SearchText: values.q || undefined,
          Status: numOrUndef(values.status) as 1 | 2 | 3 | 4 | 5 | undefined,
          PaymentStatus: numOrUndef(values.pay) as 1 | 2 | 3 | undefined,
          PackageId: numOrUndef(values.pkg),
          StartFrom: values.sf || undefined,
          StartTo: values.st || undefined,
          EndFrom: values.ef || undefined,
          EndTo: values.et || undefined,
        }}
      />
    </>
  );
};

const SubscriptionsPage = () => (
  <Suspense fallback={null}>
    <SubscriptionsContent />
  </Suspense>
);

export default SubscriptionsPage;
