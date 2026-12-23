"use client";

import { Breadcrumb, Jumbotron } from "@components";
import { PAYMENT_STATUS_OPTIONS } from "@lib";
import { Suspense } from "react";
import {
  DateRangeFilter,
  numOrUndef,
  SearchFilter,
  SelectFilter,
  useUrlFilters,
} from "../_shared";
import { PaymentsTable } from "./_components/PaymentsTable";

const FILTER_KEYS = ["q", "status", "df", "dt"] as const;

const PaymentsContent = () => {
  const { values, page, setFilter, setFilters, setPage, clear, hasFilters } =
    useUrlFilters(FILTER_KEYS);

  return (
    <>
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Payments", href: "/admin/payments" },
        ]}
      />
      <Jumbotron
        title="Payments"
        description="A read-only view of every payment. Check a payment with Stripe from its page."
        imageClassName="bg-[linear-gradient(135deg,rgba(198,210,255,0.8)0%,rgba(238,242,255,0.8)100%)]"
        imageSrc="/images/handOnHand.svg"
      />

      <div className="flex flex-wrap items-end gap-4 mb-6">
        <SearchFilter
          value={values.q}
          onChange={(v) => setFilter("q", v)}
          placeholder="Search by Stripe id, enabler name or email..."
        />
        <SelectFilter
          label="Status"
          value={values.status}
          options={PAYMENT_STATUS_OPTIONS}
          onChange={(v) => setFilter("status", v)}
        />
        <DateRangeFilter
          label="Created"
          from={values.df}
          to={values.dt}
          onChange={(f, t) => setFilters({ df: f, dt: t })}
        />
      </div>

      <PaymentsTable
        title="All Payments"
        page={page}
        onPageChange={setPage}
        hasFilters={hasFilters}
        onClearFilters={clear}
        query={{
          SearchText: values.q || undefined,
          Status: numOrUndef(values.status) as 1 | 2 | 3 | undefined,
          DateFrom: values.df || undefined,
          DateTo: values.dt || undefined,
        }}
      />
    </>
  );
};

const PaymentsPage = () => (
  <Suspense fallback={null}>
    <PaymentsContent />
  </Suspense>
);

export default PaymentsPage;
