import React, { Suspense } from "react";
import { Header } from "@components/client";
import { Breadcrumb } from "@components";
import { PathsFilters, PathsList } from "../../admin/paths/_components";
const PathsPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ query?: string }>;
}) => {
  const resolvedSearchParams = await searchParams;
  const searchText = resolvedSearchParams.query || "";

  return (
    <>
      <Breadcrumb
        breadcrumbs={[
          {
            title: "Home",
            href: "/project-manager/paths",
          },
          {
            title: "Learning Paths",
            href: "/project-manager/paths",
          },
        ]}
      />
      <Header
        title="Path Management"
        description="View and track structured learning journeys for your juniors."
      />
      <div className="xl:max-w-4/5 space-y-5 md:mt-10">
        <Suspense
          fallback={
            <div className="h-12 animate-pulse bg-gray-100 rounded-2xl" />
          }
        >
          <PathsFilters />
        </Suspense>
        <PathsList searchText={searchText} />
      </div>
    </>
  );
};

export default PathsPage;
