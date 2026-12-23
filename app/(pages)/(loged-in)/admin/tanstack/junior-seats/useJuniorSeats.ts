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
  assignSeat,
  freeSeat,
  getEligibleJuniors,
  getSeatCapacity,
  getSeats,
  type SeatListQuery,
} from "../../server/junior-seats";

export const useSeats = (params: SeatListQuery) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.seats.all(params),
    queryFn: () => getSeats(params).then(unwrap),
    placeholderData: keepPreviousData,
  });

export const useSeatCapacity = (subscriptionId: number) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.seats.capacity(subscriptionId),
    queryFn: () => getSeatCapacity(subscriptionId).then(unwrap),
    enabled: subscriptionId > 0,
  });

export const useEligibleJuniors = (subscriptionId: number, enabled: boolean) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.seats.eligible(subscriptionId),
    queryFn: () => getEligibleJuniors(subscriptionId).then(unwrap),
    enabled: enabled && subscriptionId > 0,
  });

/**
 * After every seat action (even a failed one: another admin may have taken
 * the last seat) reload seats, capacity, eligible juniors and the details.
 */
const useSeatMutation = <TInput>(fn: (input: TInput) => Promise<unknown>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    retry: 0,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.admin.seats.list,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.admin.subscriptions.list,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.admin.enablers.list,
        }),
      ]),
  });
};

export const useAssignSeat = () =>
  useSeatMutation(
    (input: { subscriptionId: number; juniorId: number; reason: string }) =>
      assignSeat(input).then(unwrap)
  );

/** Pass the seat id (row `id` / `assignmentId`), never the junior id. */
export const useFreeSeat = () =>
  useSeatMutation((seatId: number) => freeSeat(seatId).then(unwrap));
