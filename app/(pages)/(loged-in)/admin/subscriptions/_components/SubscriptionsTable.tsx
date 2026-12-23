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
import { localizedName, SubscriptionStatus } from "@lib";
import { useRouter } from "next/navigation";
import {
  ListEmpty,
  ListError,
  PAGE_SIZE,
  Pagination,
  PastDate,
  PaymentStatusBadge,
  SubscriptionStatusBadge,
  TableSkeleton,
} from "../../_shared";
import type { SubscriptionRow } from "../../_shared/types";
import { useSubscriptions } from "../../tanstack/subscriptions";
import type { SubscriptionListQuery } from "../../server/subscriptions";

const HEAD = "py-4 px-6 text-xs font-bold uppercase tracking-wider";
const CELL = "py-5 px-6 text-sm text-gray-600 font-medium";

interface SubscriptionsTableProps {
  query: Omit<SubscriptionListQuery, "PageNumber" | "PageSize">;
  page: number;
  onPageChange: (page: number) => void;
  hasFilters?: boolean;
  onClearFilters?: () => void;
  hideEnablerColumn?: boolean;
  title?: string;
}

export const SubscriptionsTable = ({
  query,
  page,
  onPageChange,
  hasFilters = false,
  onClearFilters,
  hideEnablerColumn = false,
  title = "Subscriptions",
}: SubscriptionsTableProps) => {
  const router = useRouter();
  const { data, isLoading, isError, error, refetch, isFetching } =
    useSubscriptions({ ...query, PageNumber: page, PageSize: PAGE_SIZE });

  const rows: SubscriptionRow[] = data?.data ?? [];
  const total = data?.pg_total ?? 0;
  const columns = hideEnablerColumn ? 7 : 8;

  return (
    <MainCard classname="p-0 border-gray-100 overflow-hidden">
      <div className="p-6 border-b border-gray-50 flex items-center gap-3">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        {!isLoading && !isError && (
          <span className="px-2 py-0.5 bg-blue-main/10 text-blue-main text-xs font-bold rounded-full border border-blue-main/10">
            {total}
          </span>
        )}
        {isFetching && !isLoading && (
          <span className="text-xs text-gray-400">Updating…</span>
        )}
      </div>

      {isLoading ? (
        <TableSkeleton columns={columns} />
      ) : isError ? (
        <ListError error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <ListEmpty
          hasFilters={hasFilters}
          onClearFilters={onClearFilters}
          emptyText="No subscriptions yet."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <EnhancedTable>
              <TableHeader>
                <TableRow className="bg-gray-50/50 text-gray-500 border-y border-gray-100">
                  {!hideEnablerColumn && (
                    <TableHead className={HEAD}>Enabler</TableHead>
                  )}
                  <TableHead className={HEAD}>Package</TableHead>
                  <TableHead className={HEAD}>Price</TableHead>
                  <TableHead className={HEAD}>Status</TableHead>
                  <TableHead className={HEAD}>Payment</TableHead>
                  <TableHead className={HEAD}>Start</TableHead>
                  <TableHead className={HEAD}>End</TableHead>
                  <TableHead className={HEAD}>Seats</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-gray-50/40 transition-colors border-gray-200 cursor-pointer"
                    onClick={() =>
                      router.push(`/admin/subscriptions/${row.id}`)
                    }
                  >
                    {!hideEnablerColumn && (
                      <TableCell className={CELL}>
                        <p className="font-bold text-gray-900">
                          {row.enablerName || "Unknown"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {row.enablerEmail || "—"}
                        </p>
                      </TableCell>
                    )}
                    <TableCell className={CELL}>
                      {localizedName(row.packageNameEn, row.packageNameAr)}
                    </TableCell>
                    {/* The list has no currency; the payment does (details page). */}
                    <TableCell className={CELL}>
                      {(row.price ?? 0).toFixed(2)}
                    </TableCell>
                    <TableCell className={CELL}>
                      <SubscriptionStatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <PaymentStatusBadge status={row.paymentStatus} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <PastDate value={row.startDate} highlight={false} />
                    </TableCell>
                    <TableCell className={CELL}>
                      <PastDate
                        value={row.endDate}
                        highlight={row.status === SubscriptionStatus.Active}
                      />
                    </TableCell>
                    <TableCell className={CELL}>
                      {row.seatsUsed ?? 0} / {row.juniorCapacity ?? 0}
                    </TableCell>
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
