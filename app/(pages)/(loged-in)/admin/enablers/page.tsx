"use client";

import {
  Breadcrumb,
  EnhancedTable,
  Jumbotron,
  MainCard,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@components";
import {
  formatApiDate,
  localizedName,
  SUBSCRIPTION_STATUS_OPTIONS,
} from "@lib";
import { Power, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import {
  ActiveBadge,
  boolOrUndef,
  ListEmpty,
  ListError,
  numOrUndef,
  PAGE_SIZE,
  Pagination,
  PastDate,
  SearchFilter,
  SelectFilter,
  TableSkeleton,
  useUrlFilters,
  VerifiedBadge,
} from "../_shared";
import type { EnablerRow } from "../_shared/types";
import { useEnablers } from "../tanstack/enablers";
import { useGetProjectManagers } from "../tanstack/project-managers";
import {
  DeleteEnablerDialog,
  ToggleActivationDialog,
  type EnablerTarget,
} from "./_components/EnablerDialogs";

const FILTER_KEYS = ["q", "active", "verified", "sub", "pm"] as const;
const HEAD = "py-4 px-6 text-xs font-bold uppercase tracking-wider";
const CELL = "py-5 px-6 text-sm text-gray-600 font-medium";

const toTarget = (e: EnablerRow): EnablerTarget => ({
  id: e.id ?? 0,
  name: e.name || "This enabler",
  isActive: !!e.isActive,
  currentSubscriptionId: e.currentSubscriptionId,
});

const EnablersContent = () => {
  const router = useRouter();
  const { values, page, setFilter, setPage, clear, hasFilters } =
    useUrlFilters(FILTER_KEYS);
  const [toggleTarget, setToggleTarget] = useState<EnablerTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnablerTarget | null>(null);

  const { data: pmResponse } = useGetProjectManagers({
    pageNumber: 1,
    pageSize: 100,
  });
  const pmOptions = (pmResponse?.data ?? []).map((pm) => ({
    value: pm.id ?? 0,
    label: pm.name || `Project manager #${pm.id}`,
  }));

  const { data, isLoading, isError, error, refetch, isFetching } = useEnablers({
    PageNumber: page,
    PageSize: PAGE_SIZE,
    SearchText: values.q || undefined,
    IsActive: boolOrUndef(values.active),
    IsVerified: boolOrUndef(values.verified),
    SubscriptionStatus: numOrUndef(values.sub) as 1 | 2 | 3 | 4 | 5 | undefined,
    ProjectManagerId: numOrUndef(values.pm),
  });

  const rows: EnablerRow[] = data?.data ?? [];
  const total = data?.pg_total ?? 0;

  return (
    <>
      <Breadcrumb
        breadcrumbs={[
          { title: "Home", href: "/admin/dashboard" },
          { title: "Enablers", href: "/admin/enablers" },
        ]}
      />
      <Jumbotron
        title="Enablers"
        description="Find enablers, see their plan and activity, and activate or deactivate their account."
        imageClassName="bg-[linear-gradient(135deg,rgba(198,210,255,0.8)0%,rgba(238,242,255,0.8)100%)]"
        imageSrc="/images/handOnHand.svg"
      />

      <div className="flex flex-wrap items-end gap-4 mb-6">
        <SearchFilter
          value={values.q}
          onChange={(v) => setFilter("q", v)}
          placeholder="Search name or email..."
        />
        <SelectFilter
          label="Account"
          value={values.active}
          options={[
            { value: "true", label: "Active" },
            { value: "false", label: "Deactivated" },
          ]}
          onChange={(v) => setFilter("active", v)}
        />
        <SelectFilter
          label="Email"
          value={values.verified}
          options={[
            { value: "true", label: "Verified" },
            { value: "false", label: "Not verified" },
          ]}
          onChange={(v) => setFilter("verified", v)}
        />
        <SelectFilter
          label="Subscription"
          value={values.sub}
          options={SUBSCRIPTION_STATUS_OPTIONS}
          onChange={(v) => setFilter("sub", v)}
        />
        <SelectFilter
          label="Project manager"
          value={values.pm}
          options={pmOptions}
          onChange={(v) => setFilter("pm", v)}
        />
      </div>

      <MainCard classname="p-0 border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-50 flex items-center gap-3">
          <h3 className="text-lg font-bold text-gray-900">All Enablers</h3>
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
          <TableSkeleton columns={10} />
        ) : isError ? (
          <ListError error={error} onRetry={() => refetch()} />
        ) : rows.length === 0 ? (
          <ListEmpty
            hasFilters={hasFilters}
            onClearFilters={clear}
            emptyText="No enablers yet."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <EnhancedTable>
                <TableHeader>
                  <TableRow className="bg-gray-50/50 text-gray-500 border-y border-gray-100">
                    <TableHead className={HEAD}>Name</TableHead>
                    <TableHead className={HEAD}>Account</TableHead>
                    <TableHead className={HEAD}>Verified</TableHead>
                    <TableHead className={HEAD}>Current plan</TableHead>
                    <TableHead className={HEAD}>Plan ends</TableHead>
                    <TableHead className={HEAD}>Seats</TableHead>
                    <TableHead className={HEAD}>Juniors</TableHead>
                    <TableHead className={HEAD}>Points</TableHead>
                    <TableHead className={HEAD}>Joined</TableHead>
                    <TableHead className={`${HEAD} text-right`}>
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((e) => {
                    const hasPlan = e.currentSubscriptionId != null;
                    return (
                      <TableRow
                        key={e.id}
                        className="hover:bg-gray-50/40 transition-colors border-gray-200 cursor-pointer"
                        onClick={() => router.push(`/admin/enablers/${e.id}`)}
                      >
                        <TableCell className={CELL}>
                          <p className="font-bold text-gray-900">
                            {e.name || "Unknown"}
                          </p>
                          <p className="text-xs text-gray-500">
                            {e.email || "—"}
                          </p>
                        </TableCell>
                        <TableCell className={CELL}>
                          <ActiveBadge isActive={e.isActive} />
                        </TableCell>
                        <TableCell className={CELL}>
                          <VerifiedBadge isVerified={e.isVerified} />
                        </TableCell>
                        <TableCell className={CELL}>
                          {hasPlan
                            ? localizedName(
                                e.currentPackageNameEn,
                                e.currentPackageNameAr
                              )
                            : "No plan"}
                        </TableCell>
                        <TableCell className={CELL}>
                          {hasPlan ? (
                            <PastDate value={e.currentSubscriptionEndDate} />
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className={CELL}>
                          {/* Never "0 / 0" when there is no plan. */}
                          {hasPlan
                            ? `${e.seatsUsed ?? 0} / ${e.juniorCapacity ?? 0}`
                            : "—"}
                        </TableCell>
                        <TableCell className={CELL}>
                          {e.juniorsCount ?? 0}
                        </TableCell>
                        <TableCell className={CELL}>{e.points ?? 0}</TableCell>
                        <TableCell className={CELL}>
                          {formatApiDate(e.joiningDate)}
                        </TableCell>
                        <TableCell className={`${CELL} text-right`}>
                          <div
                            className="inline-flex items-center gap-3"
                            onClick={(ev) => ev.stopPropagation()}
                          >
                            <button
                              type="button"
                              title={e.isActive ? "Deactivate" : "Activate"}
                              onClick={() => setToggleTarget(toTarget(e))}
                              className={`cursor-pointer ${
                                e.isActive
                                  ? "text-gray-400 hover:text-amber-600"
                                  : "text-gray-400 hover:text-green-600"
                              }`}
                            >
                              <Power className="size-4" />
                            </button>
                            <button
                              type="button"
                              title="Delete"
                              onClick={() => setDeleteTarget(toTarget(e))}
                              className="text-gray-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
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
      </MainCard>

      {toggleTarget && (
        <ToggleActivationDialog
          enabler={toggleTarget}
          onClose={() => setToggleTarget(null)}
        />
      )}
      {deleteTarget && (
        <DeleteEnablerDialog
          enabler={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
};

const EnablersPage = () => (
  <Suspense fallback={null}>
    <EnablersContent />
  </Suspense>
);

export default EnablersPage;
