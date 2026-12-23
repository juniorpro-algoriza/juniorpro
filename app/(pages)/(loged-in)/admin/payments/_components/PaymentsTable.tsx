"use client";

import {
  EnhancedTable,
  MainCard,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components";
import { formatAmount, formatApiDateTime, localizedName } from "@lib";
import { useRouter } from "next/navigation";
import {
  ListEmpty,
  ListError,
  PAGE_SIZE,
  Pagination,
  PaymentStatusBadge,
  TableSkeleton,
} from "../../_shared";
import type { Payment } from "../../_shared/types";
import type { PaymentListQuery } from "../../server/payments";
import { usePayments } from "../../tanstack/payments";

const HEAD = "py-4 px-6 text-xs font-bold uppercase tracking-wider";
const CELL = "py-5 px-6 text-sm text-gray-600 font-medium";

interface PaymentsTableProps {
  query: Omit<PaymentListQuery, "PageNumber" | "PageSize">;
  page: number;
  onPageChange: (page: number) => void;
  hasFilters?: boolean;
  onClearFilters?: () => void;
  title?: string;
}

export const PaymentsTable = ({
  query,
  page,
  onPageChange,
  hasFilters = false,
  onClearFilters,
  title = "Payments",
}: PaymentsTableProps) => {
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = usePayments({
    ...query,
    PageNumber: page,
    PageSize: PAGE_SIZE,
  });
  const rows: Payment[] = data?.data ?? [];
  const total = data?.pg_total ?? 0;

  return (
    <MainCard classname="p-0 border-gray-100 overflow-hidden">
      <div className="p-6 border-b border-gray-50 flex items-center gap-3">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        {!isLoading && !isError && (
          <span className="px-2 py-0.5 bg-blue-main/10 text-blue-main text-xs font-bold rounded-full border border-blue-main/10">
            {total}
          </span>
        )}
      </div>
      {isLoading ? (
        <TableSkeleton columns={7} />
      ) : isError ? (
        <ListError error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <ListEmpty
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
          emptyText="No payments yet."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <EnhancedTable>
              <TableHeader>
                <TableRow className="bg-gray-50/50 text-gray-500 border-y border-gray-100">
                  <TableHead className={HEAD}>ID</TableHead>
                  <TableHead className={HEAD}>Enabler</TableHead>
                  <TableHead className={HEAD}>Package</TableHead>
                  <TableHead className={HEAD}>Amount</TableHead>
                  <TableHead className={HEAD}>Status</TableHead>
                  <TableHead className={HEAD}>Created</TableHead>
                  <TableHead className={HEAD}>Provider</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow
                    key={p.id}
                    className="hover:bg-gray-50/40 transition-colors border-gray-200 cursor-pointer"
                    onClick={() => router.push(`/admin/payments/${p.id}`)}
                  >
                    <TableCell className={CELL}>#{p.id}</TableCell>
                    <TableCell className={CELL}>
                      <p className="font-bold text-gray-900">
                        {p.subscription?.enablerName || "—"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {p.subscription?.enablerEmail || ""}
                      </p>
                    </TableCell>
                    <TableCell className={CELL}>
                      {localizedName(
                        p.subscription?.packageNameEn,
                        p.subscription?.packageNameAr
                      )}
                    </TableCell>
                    <TableCell className={CELL}>
                      {formatAmount(p.amount, p.currency)}
                    </TableCell>
                    <TableCell className={CELL}>
                      <PaymentStatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className={CELL}>
                      {formatApiDateTime(p.creationDate)}
                    </TableCell>
                    <TableCell className={CELL}>{p.provider || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </EnhancedTable>
          </div>
          <Pagination
            pageNumber={page}
            pageSize={PAGE_SIZE}
            total={total}
            onChange={onPageChange}
          />
        </>
      )}
    </MainCard>
  );
};
