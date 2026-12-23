"use client";
import React, { use } from "react";
import { Breadcrumb, Skeleton } from "@components";
import {
  PathDetailsHeader,
  PathDetailsTabs,
  StuckOnAProblem,
} from "../../../_components";
import {
  useJuniorsLearningPathCurrentById,
  useJuniorsLearningPathCurrentMission,
  useJuniorsLearningPathCurrentMissionById,
} from "../../../../tanstack/paths/useJuniorsPaths";
import { OnboardingTourTrigger } from "../../../../dashboard/_components";
import { NotFoundState } from "../../../../_components/NotFoundState";

export default function PathDetailPage({
  params,
}: {
  params: Promise<{ pathDetailsId: string; id: string }>;
}) {
  const { pathDetailsId, id } = use(params);

  const { data: currentPath, isLoading: isLoadingPath } =
    useJuniorsLearningPathCurrentById(parseInt(id));
  const { data: currentMission, isLoading: isLoadingMission } =
    useJuniorsLearningPathCurrentMissionById(parseInt(pathDetailsId));
  // The details endpoint has no status and answers for any mission id, so
  // read this mission's status from the junior's own mission list.
  const { data: pathMissions, isLoading: isLoadingList } =
    useJuniorsLearningPathCurrentMission({ Id: parseInt(id) });
  const missionInPath = pathMissions?.data?.find(
    (m) => m.id === parseInt(pathDetailsId)
  );

  if (isLoadingPath || isLoadingMission || isLoadingList) {
    return (
      <div className="space-y-10">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!currentPath || !currentMission || !missionInPath) {
    return (
      <NotFoundState
        title="Mission not found"
        description="This mission isn't part of one of your paths, or it is no longer available."
        backHref={currentPath ? `/junior/paths/${id}/current` : "/junior/paths"}
        backLabel={currentPath ? "Back to the path" : "Browse learning paths"}
      />
    );
  }

  // status 1 = locked until the previous mission is done
  if (missionInPath.status === 1) {
    return (
      <NotFoundState
        title="This mission is locked"
        description="Finish the previous mission in this path to unlock it."
        backHref={`/junior/paths/${id}/current`}
        backLabel="Back to the path"
      />
    );
  }

  return (
    <>
      <OnboardingTourTrigger />
      <Breadcrumb
        breadcrumbs={[
          {
            title: "Home",
            href: "/junior/dashboard",
          },
          {
            title: "Learning Paths",
            href: "/junior/paths",
          },
          {
            title: currentPath?.nameEn || currentPath?.nameAr || "Path",
            href: `/junior/paths/${id}/current`,
          },
          {
            title:
              currentMission?.missionDetails?.nameEn ||
              currentMission?.missionDetails?.nameAr ||
              "Path Detail",
            href: `/junior/paths/${id}/current/${pathDetailsId}`,
          },
        ]}
      />
      <PathDetailsHeader
        nameEn={currentMission?.missionDetails?.nameEn}
        description={currentMission?.missionDetails?.description}
        levelNameEn={currentMission?.missionDetails?.levelNameEn}
        skillNameEn={currentMission?.missionDetails?.skillNameEn}
        xp={currentMission?.missionDetails?.xp}
        points={currentMission?.missionDetails?.points}
        durationNameEn={currentMission?.missionDetails?.durationNameEn}
      />
      <PathDetailsTabs
        steps={currentMission?.steps}
        successCriterias={currentMission?.successCriterias}
        learningResources={currentMission?.learningResources}
        submissionLink={currentMission?.missionDetails?.submissionLink}
        submissionNotes={currentMission?.missionDetails?.submissionNotes}
        referenceAnswer={currentMission?.missionDetails?.referenceAnswer}
        missionId={parseInt(pathDetailsId)}
        points={currentMission?.missionDetails?.points}
        xp={currentMission?.missionDetails?.xp}
        nameEn={currentMission?.missionDetails?.nameEn}
      />
      <StuckOnAProblem />
    </>
  );
}
