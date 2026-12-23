"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationProps {
  pageNumber: number;
  pageSize: number;
  /** pg_total from the API: total matching rows, not pages. */
  total: number;
  onChange: (page: number) => void;
}

export const Pagination = ({
  pageNumber,
  pageSize,
  total,
  onChange,
}: PaginationProps) => {
  if (total <= 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (pageNumber - 1) * pageSize + 1;
  const to = Math.min(pageNumber * pageSize, total);

  return (
    <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-gray-100 text-sm text-gray-500">
      <span>
        Showing <b className="text-gray-900">{from}</b>–
        <b className="text-gray-900">{to}</b> of{" "}
        <b className="text-gray-900">{total}</b>
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChange(pageNumber - 1)}
            disabled={pageNumber <= 1}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="size-4" /> Previous
          </button>
          <span className="px-2">
            Page {pageNumber} of {pages}
          </span>
          <button
            type="button"
            onClick={() => onChange(pageNumber + 1)}
            disabled={pageNumber >= pages}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 disabled:opacity-40 hover:bg-gray-50 cursor-pointer disabled:cursor-not-allowed"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
};
