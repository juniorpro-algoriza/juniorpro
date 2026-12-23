"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { unwrap } from "@lib";
import { QUERY_KEYS } from "../../../../../configs/queryKeys";
import {
  deleteEnabler,
  getEnablerLookups,
  getEnablerOverview,
  getEnablers,
  toggleEnablerActivation,
  type EnablerListQuery,
} from "../../server/enablers";

export const useEnablers = (params: EnablerListQuery) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.enablers.all(params),
    queryFn: () => getEnablers(params).then(unwrap),
    placeholderData: keepPreviousData,
  });

export const useEnablerOverview = (id: number) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.enablers.overview(id),
    queryFn: () => getEnablerOverview(id).then(unwrap),
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });

export const useEnablerLookups = () =>
  useQuery({
    queryKey: QUERY_KEYS.admin.enablers.lookups,
    queryFn: () => getEnablerLookups().then(unwrap),
    staleTime: 5 * 60_000,
  });

/** The PUT toggles state: no retries; always refetch to show the real state. */
export const useToggleEnablerActivation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: number; reason: string }) =>
      toggleEnablerActivation(input).then(unwrap),
    retry: 0,
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.admin.enablers.list,
      }),
  });
};

export const useDeleteEnabler = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteEnabler(id).then(unwrap),
    retry: 0,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.admin.enablers.list,
      }),
  });
};
