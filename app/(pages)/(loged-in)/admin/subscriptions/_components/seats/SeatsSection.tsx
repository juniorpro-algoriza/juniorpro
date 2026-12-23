"use client";

import { Button } from "@components";
import { cx, SubscriptionStatus } from "@lib";
import { UserPlus } from "lucide-react";
import { useState } from "react";
import { SectionCard } from "../../../_shared";
import type { SeatRow } from "../../../_shared/types";
import { useSeatCapacity } from "../../../tanstack/junior-seats";
import { FreeSeatDialog, GiveSeatDialog } from "./SeatDialogs";
import { SeatsTable } from "./SeatsTable";

export const SeatBar = ({ subscriptionId }: { subscriptionId: number }) => {
  const { data, isLoading } = useSeatCapacity(subscriptionId);
  if (isLoading || !data)
    return <div className="h-10 rounded-xl bg-gray-100 animate-pulse" />;

  const capacity = data.capacity ?? 0;
  const used = data.used ?? 0;
  const pct = capacity > 0 ? Math.min(100, (used / capacity) * 100) : 0;
  const full = (data.remaining ?? 0) <= 0;

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-gray-900">
        {used} of {capacity} seats used
      </p>
      <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
        <div
          className={cx(
            "h-full rounded-full transition-all",
            full ? "bg-amber-500" : "bg-blue-main"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const SeatsSection = ({
  subscriptionId,
  status,
}: {
  subscriptionId: number;
  status?: number;
}) => {
  const isActive = status === SubscriptionStatus.Active;
  const { data: capacity } = useSeatCapacity(subscriptionId);
  const noSeatsLeft = (capacity?.remaining ?? 0) <= 0;
  const [giving, setGiving] = useState(false);
  const [freeing, setFreeing] = useState<SeatRow | null>(null);

  return (
    <SectionCard
      title="Juniors"
      action={
        isActive ? (
          <Button
            intent="main2"
            size="mainDefault"
            icon={<UserPlus className="size-4" />}
            iconPosition="left"
            disabled={!capacity || noSeatsLeft}
            onClick={() => setGiving(true)}
          >
            {capacity && noSeatsLeft ? "All seats are used" : "Give a seat"}
          </Button>
        ) : undefined
      }
    >
      <SeatBar subscriptionId={subscriptionId} />
      {!isActive && (
        <p className="text-sm text-gray-500">
          This subscription isn&apos;t active. Its seats are history.
        </p>
      )}
      <div className="-mx-5">
        <SeatsTable
          subscriptionId={subscriptionId}
          readOnly={!isActive}
          onFree={setFreeing}
        />
      </div>

      {giving && (
        <GiveSeatDialog
          subscriptionId={subscriptionId}
          onClose={() => setGiving(false)}
        />
      )}
      {freeing && (
        <FreeSeatDialog seat={freeing} onClose={() => setFreeing(null)} />
      )}
    </SectionCard>
  );
};
