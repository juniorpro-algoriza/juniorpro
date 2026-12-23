"use client";

import {
  EnhancedTable,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components";
import { cx, formatApiDate, localizedName } from "@lib";
import { Switch } from "@headlessui/react";
import { useState } from "react";
import {
  ListEmpty,
  ListError,
  PAGE_SIZE,
  Pagination,
  TableSkeleton,
} from "../../../_shared";
import type { SeatRow } from "../../../_shared/types";
import { useSeats } from "../../../tanstack/junior-seats";

const HEAD = "py-4 px-6 text-xs font-bold uppercase tracking-wider";
const CELL = "py-4 px-6 text-sm text-gray-600 font-medium align-top";

interface SeatsTableProps {
  subscriptionId?: number;
  enablerId?: number;
  readOnly: boolean;
  /** Receives the whole row: free with `row.id` (the seat id). */
  onFree?: (seat: SeatRow) => void;
}

export const SeatsTable = ({
  subscriptionId,
  enablerId,
  readOnly,
  onFree,
}: SeatsTableProps) => {
  const [includeRemoved, setIncludeRemoved] = useState(false);
  const [page, setPage] = useState(1);
  const showPackage = enablerId != null;

  const { data, isLoading, isError, error, refetch } = useSeats({
    SubscriptionId: subscriptionId,
    EnablerId: enablerId,
    IncludeRemoved: includeRemoved || undefined,
    PageNumber: page,
    PageSize: PAGE_SIZE,
  });

  const rows = data?.data ?? [];
  const total = data?.pg_total ?? 0;
  const columns = 5 + (showPackage ? 1 : 0) + (readOnly ? 0 : 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2 px-6 pt-2">
        <Switch
          checked={includeRemoved}
          onChange={(v) => {
            setIncludeRemoved(v);
            setPage(1);
          }}
          className="group relative inline-flex h-6 w-11 items-center rounded-full bg-gray-200 transition data-checked:bg-blue-main cursor-pointer"
        >
          <span className="size-4 translate-x-1 rounded-full bg-white transition group-data-checked:translate-x-6" />
        </Switch>
        <span className="text-sm text-gray-600">Show freed seats</span>
      </div>

      {isLoading ? (
        <TableSkeleton columns={columns} rows={3} />
      ) : isError ? (
        <ListError error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <ListEmpty
          hasFilters={false}
          emptyText={
            includeRemoved
              ? "No seats, current or freed."
              : "No junior has a seat yet."
          }
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <EnhancedTable>
              <TableHeader>
                <TableRow className="bg-gray-50/50 text-gray-500 border-y border-gray-100">
                  <TableHead className={HEAD}>Junior</TableHead>
                  {showPackage && (
                    <TableHead className={HEAD}>Package</TableHead>
                  )}
                  <TableHead className={HEAD}>Assigned</TableHead>
                  <TableHead className={HEAD}>Assigned by</TableHead>
                  <TableHead className={HEAD}>Reason</TableHead>
                  <TableHead className={HEAD}>State</TableHead>
                  {!readOnly && (
                    <TableHead className={cx(HEAD, "text-right")}>
                      Action
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((seat) => (
                  <TableRow
                    key={seat.id}
                    className={cx(
                      "border-gray-200",
                      seat.isRemoved && "bg-gray-50 opacity-60"
                    )}
                  >
                    <TableCell className={CELL}>
                      <p className="font-bold text-gray-900">
                        {seat.juniorName || "Unknown"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {seat.juniorEmail || "—"}
                      </p>
                    </TableCell>
                    {showPackage && (
                      <TableCell className={CELL}>
                        {localizedName(seat.packageNameEn, seat.packageNameAr)}
                      </TableCell>
                    )}
                    <TableCell className={CELL}>
                      {formatApiDate(seat.assignedDate)}
                    </TableCell>
                    <TableCell className={CELL}>
                      {seat.assignedByName ?? "Unknown"}
                    </TableCell>
                    <TableCell className={cx(CELL, "max-w-[240px]")}>
                      {seat.assignReason || "—"}
                    </TableCell>
                    <TableCell className={CELL}>
                      {seat.isRemoved ? (
                        <span className="text-xs">
                          Freed by {seat.removedByName ?? "Unknown"} on{" "}
                          {formatApiDate(seat.removedDate)}
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-green-700">
                          Has a seat
                        </span>
                      )}
                    </TableCell>
                    {!readOnly && (
                      <TableCell className={cx(CELL, "text-right")}>
                        {!seat.isRemoved && onFree && (
                          <button
                            type="button"
                            onClick={() => onFree(seat)}
                            className="text-sm font-semibold text-red-600 hover:underline cursor-pointer"
                          >
                            Free seat
                          </button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </EnhancedTable>
          </div>
          <Pagination
            pageNumber={page}
            pageSize={PAGE_SIZE}
            total={total}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
};
