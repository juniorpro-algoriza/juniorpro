"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorFromResponse, parseApiError, unwrap } from "@lib";
import { QUERY_KEYS } from "../../../../../configs/queryKeys";
import {
  getJuniorChallenges,
  getJuniorChallengeById,
  getJuniorChallengeLeaderboard,
  joinChallenge,
} from "../../server/challenges";

const isServerErrorResponse = (
  value: unknown
): value is { __error: true; errorMessage: string } => {
  return (
    typeof value === "object" &&
    value !== null &&
    "__error" in value &&
    (value as { __error?: unknown }).__error === true
  );
};

// --- Query Hooks ---

export const useJuniorChallenges = (params: {
  searchText?: string;
  pageNumber?: number;
  pageSize?: number;
}) => {
  return useQuery({
    queryKey: QUERY_KEYS.junior.challenges.all({
      SearchText: params.searchText,
    }),
    queryFn: () => getJuniorChallenges(params),
  });
};

export const useJuniorChallengeById = (id: number) => {
  return useQuery({
    queryKey: QUERY_KEYS.junior.challenges.detail(id),
    queryFn: async () => {
      const result = await getJuniorChallengeById(id);

      if (isServerErrorResponse(result)) {
        throw new Error(result.errorMessage);
      }

      return result;
    },
    enabled: !!id,
  });
};

export const useJuniorChallengeLeaderboard = (params: {
  id: number;
  pageNumber?: number;
  pageSize?: number;
  searchText?: string;
}) => {
  return useQuery({
    queryKey: QUERY_KEYS.junior.challenges.leaderboard({
      Id: params.id,
      PageNumber: params.pageNumber,
      PageSize: params.pageSize,
      SearchText: params.searchText,
    }),
    queryFn: () => getJuniorChallengeLeaderboard(params),
    enabled: !!params.id,
  });
};

// --- Mutation Hooks ---

export const useJoinChallenge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => joinChallenge(id).then(unwrap),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.junior.challenges.list,
      });
    },
    onError: (error) => {
      // 422: the mission count on the page was old; reload it so the lock shows.
      if (parseApiError(error).status === 422) {
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.junior.dashboard.stats,
        });
      }
    },
  });
};

interface SubmitChallengeInput {
  challengeId: number;
  projectLink?: string;
  additionalNotes?: string;
  file?: File;
}

export const useSubmitChallenge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: SubmitChallengeInput) => {
      const formData = new FormData();
      formData.append("ChallengeId", String(input.challengeId));
      if (input.projectLink) formData.append("ProjectLink", input.projectLink);
      if (input.additionalNotes)
        formData.append("AdditionalNotes", input.additionalNotes);
      if (input.file) formData.append("File", input.file);

      const response = await fetch("/api/junior-challenge/submit", {
        method: "PUT",
        body: formData,
      });

      if (!response.ok) {
        // e.g. 422 "This challenge has not started yet"
        throw await apiErrorFromResponse(response);
      }

      return response.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.junior.challenges.list,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.junior.challenges.detail(variables.challengeId),
      });
    },
  });
};
