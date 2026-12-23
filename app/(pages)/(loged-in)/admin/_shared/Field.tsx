import { MainCard } from "@components";
import { formatApiDate, isPastApiDate } from "@lib";
import type { ReactNode } from "react";

export const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="space-y-1">
    <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
      {label}
    </p>
    <div className="text-sm font-medium text-gray-900 break-words">
      {children}
    </div>
  </div>
);

export const SectionCard = ({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <MainCard classname="space-y-4">
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <h3 className="text-lg font-bold text-gray-900">{title}</h3>
      {action}
    </div>
    {children}
  </MainCard>
);

/** Shows the API date as sent; highlights it in red when it is in the past. */
export const PastDate = ({
  value,
  highlight = true,
}: {
  value?: string | null;
  highlight?: boolean;
}) => {
  const past = highlight && isPastApiDate(value);
  return (
    <span className={past ? "text-red-600 font-semibold" : undefined}>
      {formatApiDate(value)}
      {past && <span className="ml-1 text-xs">(past)</span>}
    </span>
  );
};
