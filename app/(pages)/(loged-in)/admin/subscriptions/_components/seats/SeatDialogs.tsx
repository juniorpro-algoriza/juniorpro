"use client";

import { Button, Input, Modal } from "@components";
import { cx, getErrorMessage, localizedName } from "@lib";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Alert, ReasonDialog } from "../../../_shared";
import type { SeatRow } from "../../../_shared/types";
import {
  useAssignSeat,
  useEligibleJuniors,
  useFreeSeat,
} from "../../../tanstack/junior-seats";

export const GiveSeatDialog = ({
  subscriptionId,
  onClose,
}: {
  subscriptionId: number;
  onClose: () => void;
}) => {
  const { data, isLoading } = useEligibleJuniors(subscriptionId, true);
  const eligible = useMemo(() => data ?? [], [data]);
  const { mutate, isPending, error, reset } = useAssignSeat();
  const [search, setSearch] = useState("");
  const [juniorId, setJuniorId] = useState<number | null>(null);

  // The list isn't paged: search on the page.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eligible.filter((j) =>
      localizedName(j.nameEn, j.nameAr, "").toLowerCase().includes(q)
    );
  }, [eligible, search]);

  return (
    <ReasonDialog
      title="Give a seat"
      description={<p>Choose one of the enabler&apos;s accepted juniors.</p>}
      confirmLabel="Give seat"
      isPending={isPending}
      error={error ? getErrorMessage(error) : null}
      validateExtra={() =>
        juniorId == null ? "Please choose a junior." : null
      }
      onClose={onClose}
      onConfirm={(reason) => {
        if (juniorId == null) return;
        reset();
        mutate(
          { subscriptionId, juniorId, reason },
          {
            onSuccess: () => {
              toast.success("Seat given");
              onClose();
            },
          }
        );
      }}
    >
      <div className="space-y-2">
        <Input
          type="text"
          placeholder="Search juniors..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
          leftIcon={<Search size={16} />}
        />
        <div className="max-h-56 overflow-y-auto rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {isLoading ? (
            <p className="p-4 text-sm text-gray-500">Loading juniors…</p>
          ) : eligible.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">
              No accepted juniors without a seat
            </p>
          ) : filtered.length === 0 ? (
            <p className="p-4 text-sm text-gray-500">No junior matches.</p>
          ) : (
            filtered.map((j) => (
              <label
                key={j.id}
                className={cx(
                  "flex items-center gap-3 px-4 py-3 text-sm cursor-pointer hover:bg-gray-50",
                  juniorId === j.id && "bg-blue-main/5"
                )}
              >
                <input
                  type="radio"
                  name="junior"
                  checked={juniorId === j.id}
                  onChange={() => setJuniorId(j.id ?? null)}
                  disabled={isPending}
                />
                {localizedName(j.nameEn, j.nameAr, `Junior #${j.id}`)}
              </label>
            ))
          )}
        </div>
      </div>
    </ReasonDialog>
  );
};

export const FreeSeatDialog = ({
  seat,
  onClose,
}: {
  seat: Pick<SeatRow, "id" | "juniorName">;
  onClose: () => void;
}) => {
  const { mutate, isPending, error, reset } = useFreeSeat();

  return (
    <Modal
      title="Free seat"
      onClose={() => {
        if (!isPending) onClose();
      }}
      panelClassName="rounded-3xl max-w-md w-full p-8"
    >
      <div className="space-y-5">
        <p className="text-sm text-gray-600">
          <b className="text-gray-900">{seat.juniorName || "This junior"}</b>{" "}
          will lose the features of this plan.
        </p>
        {error && <Alert tone="error">{getErrorMessage(error)}</Alert>}
        <div className="flex items-center justify-end gap-3">
          <Button
            intent="main"
            size="mainDefault"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            intent="dangerMain"
            size="mainDefault"
            disabled={isPending}
            isLoading={isPending}
            onClick={() => {
              if (seat.id == null) return;
              reset();
              // Seat id — never the junior id.
              mutate(seat.id, {
                onSuccess: () => {
                  toast.success("Seat freed");
                  onClose();
                },
              });
            }}
          >
            Free seat
          </Button>
        </div>
      </div>
    </Modal>
  );
};
