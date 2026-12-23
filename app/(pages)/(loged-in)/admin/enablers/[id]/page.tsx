"use client";

import { Breadcrumb, Button, MainCard, Skeleton, Tabs } from "@components";
import { formatApiDate, getErrorStatus, localizedName } from "@lib";
import type { TabData } from "@types";
import { Power, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import {
  ActiveBadge,
  Field,
  ListError,
  NotFoundState,
  PastDate,
  SectionCard,
  VerifiedBadge,
} from "../../_shared";
import type { EnablerOverview } from "../../_shared/types";
import { PaymentsTable } from "../../payments/_components/PaymentsTable";
import { SeatsTable } from "../../subscriptions/_components/seats/SeatsTable";
import { SubscriptionsTable } from "../../subscriptions/_components/SubscriptionsTable";
import { useEnablerOverview } from "../../tanstack/enablers";
import {
  DeleteEnablerDialog,
  ToggleActivationDialog,
  type EnablerTarget,
} from "../_components/EnablerDialogs";

const OverviewTab = ({ enabler }: { enabler: EnablerOverview }) => {
  const current = enabler.currentSubscription ?? null;
  return (
    <div className="space-y-6">
      <SectionCard title="Account">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <Field label="Email">
            <VerifiedBadge isVerified={enabler.isVerified} />
          </Field>
          <Field label="Joined">{formatApiDate(enabler.joiningDate)}</Field>
          <Field label="Points">{enabler.points ?? 0}</Field>
          <Field label="Used points">{enabler.usedPoints ?? 0}</Field>
          <Field label="Project manager">
            {enabler.projectManagerId == null
              ? "Not assigned"
              : localizedName(
                  enabler.projectManagerNameEn,
                  enabler.projectManagerNameAr,
                  `#${enabler.projectManagerId}`
                )}
          </Field>
          <Field label="Juniors">{enabler.juniorsCount ?? 0}</Field>
          <Field label="Subscriptions">{enabler.subscriptionsCount ?? 0}</Field>
        </div>
      </SectionCard>

      <SectionCard
        title="Current plan"
        action={
          current?.id ? (
            <Link
              href={`/admin/subscriptions/${current.id}`}
              className="text-sm font-semibold text-blue-main hover:underline"
            >
              Open subscription
            </Link>
          ) : undefined
        }
      >
        {current ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            <Field label="Package">
              {localizedName(current.packageNameEn, current.packageNameAr)}
            </Field>
            <Field label="Start">{formatApiDate(current.startDate)}</Field>
            <Field label="End">
              <PastDate value={current.endDate} />
            </Field>
            <Field label="Seats">
              {current.seatsUsed ?? 0} / {current.juniorCapacity ?? 0}
            </Field>
          </div>
        ) : (
          <p className="text-sm text-gray-500">No active plan.</p>
        )}
      </SectionCard>
    </div>
  );
};

/** Tab content with its own page state (not stored in the URL). */
const EnablerSubscriptionsTab = ({ enablerId }: { enablerId: number }) => {
  const [page, setPage] = useState(1);
  return (
    <SubscriptionsTable
      query={{ EnablerId: enablerId }}
      page={page}
      onPageChange={setPage}
      hideEnablerColumn
    />
  );
};

const EnablerPaymentsTab = ({ enablerId }: { enablerId: number }) => {
  const [page, setPage] = useState(1);
  return (
    <PaymentsTable
      query={{ EnablerId: enablerId }}
      page={page}
      onPageChange={setPage}
    />
  );
};

export default function EnablerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = React.use(params);
  const enablerId = Number(id);
  const router = useRouter();
  const {
    data: enabler,
    isLoading,
    isError,
    error,
    refetch,
  } = useEnablerOverview(enablerId);
  const [dialog, setDialog] = useState<"toggle" | "delete" | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-36 w-full rounded-[32px]" />
        <Skeleton className="h-96 w-full rounded-[32px]" />
      </div>
    );
  }

  if (isError && getErrorStatus(error) === 404) {
    return (
      <NotFoundState
        title="Enabler not found"
        backHref="/admin/enablers"
        backLabel="Back to enablers"
      />
    );
  }

  if (isError || !enabler) {
    return (
      <MainCard>
        <ListError error={error} onRetry={() => refetch()} />
      </MainCard>
    );
  }

  const name = enabler.name || "Enabler";
  const target: EnablerTarget = {
    id: enablerId,
    name,
    isActive: !!enabler.isActive,
    currentSubscriptionId: enabler.currentSubscription?.id ?? null,
  };

  const tabs: TabData[] = [
    { name: "Overview", content: <OverviewTab enabler={enabler} /> },
    {
      name: "Subscriptions",
      content: <EnablerSubscriptionsTab enablerId={enablerId} />,
    },
    {
      name: "Juniors",
      content: (
        <MainCard classname="p-0 border-gray-100 overflow-hidden">
          {/* Only juniors who have a seat. */}
          <SeatsTable enablerId={enablerId} readOnly />
        </MainCard>
      ),
    },
    {
      name: "Payments",
      content: <EnablerPaymentsTab enablerId={enablerId} />,
    },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Enablers", href: "/admin/enablers" },
          { title: name, href: `/admin/enablers/${enablerId}` },
        ]}
      />

      <MainCard classname="flex flex-wrap items-center gap-5 !rounded-3xl p-6">
        <div className="size-16 rounded-2xl bg-purple-main/10 flex items-center justify-center overflow-hidden text-lg font-bold text-purple-main">
          {enabler.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={enabler.image}
              alt={name}
              className="size-full object-cover"
            />
          ) : enabler.name ? (
            enabler.name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()
          ) : (
            <User className="size-6" />
          )}
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-black text-gray-900">{name}</h1>
            <ActiveBadge isActive={enabler.isActive} />
          </div>
          <p className="text-sm text-gray-500">{enabler.email || "—"}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            intent={enabler.isActive ? "warningMain" : "successMain"}
            size="mainDefault"
            icon={<Power className="size-4" />}
            iconPosition="left"
            onClick={() => setDialog("toggle")}
          >
            {enabler.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button
            intent="main"
            size="mainDefault"
            icon={<Trash2 className="size-4" />}
            iconPosition="left"
            onClick={() => setDialog("delete")}
          >
            Delete
          </Button>
        </div>
      </MainCard>

      <Tabs tabs={tabs} />

      {dialog === "toggle" && (
        <ToggleActivationDialog
          enabler={target}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "delete" && (
        <DeleteEnablerDialog
          enabler={target}
          onClose={() => setDialog(null)}
          onDeleted={() => router.push("/admin/enablers")}
        />
      )}
    </div>
  );
}
