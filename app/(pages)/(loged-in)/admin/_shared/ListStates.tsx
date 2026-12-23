"use client";

import {
  Button,
  EmptyData,
  EnhancedTable,
  MainCard,
  Skeleton,
  TableBody,
  TableCell,
  TableRow,
} from "@components";
import { getErrorMessage } from "@lib";
import { AlertTriangle, SearchX } from "lucide-react";
import Link from "next/link";

export const TableSkeleton = ({
  columns,
  rows = 5,
}: {
  columns: number;
  rows?: number;
}) => (
  <EnhancedTable>
    <TableBody>
      {Array.from({ length: rows }).map((_, r) => (
        <TableRow key={r} className="border-y border-gray-100">
          {Array.from({ length: columns }).map((__, c) => (
            <TableCell key={c} className="py-5 px-6">
              <Skeleton className="h-5 w-24" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  </EnhancedTable>
);

export const ListError = ({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) => (
  <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
    <div className="size-12 rounded-full bg-red-50 flex items-center justify-center">
      <AlertTriangle className="size-6 text-red-500" />
    </div>
    <p className="text-sm font-medium text-gray-700">
      {getErrorMessage(error)}
    </p>
    <Button intent="main" size="mainDefault" onClick={onRetry}>
      Try again
    </Button>
  </div>
);

export const ListEmpty = ({
  hasFilters,
  onClearFilters,
  emptyText = "Nothing here yet.",
}: {
  hasFilters: boolean;
  onClearFilters?: () => void;
  emptyText?: string;
}) => (
  <EmptyData
    className="shadow-none border-0"
    icon={<SearchX className="size-6" />}
    title="No results"
    description={hasFilters ? "No rows match these filters." : emptyText}
    action={
      hasFilters && onClearFilters ? (
        <Button intent="main" size="mainDefault" onClick={onClearFilters}>
          Clear filters
        </Button>
      ) : undefined
    }
  />
);

export const NotFoundState = ({
  title,
  backHref,
  backLabel,
}: {
  title: string;
  backHref: string;
  backLabel: string;
}) => (
  <MainCard classname="py-12 text-center space-y-3">
    <h2 className="text-xl font-bold text-gray-900">{title}</h2>
    <Link
      href={backHref}
      className="text-blue-main font-semibold hover:underline"
    >
      {backLabel}
    </Link>
  </MainCard>
);
