"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { unwrap } from "@lib";
import { QUERY_KEYS } from "../../../../../configs/queryKeys";
import {
  cancelSubscription,
  expireSubscription,
  extendSubscription,
  getPackageOptions,
  getSubscriptionDetails,
  getSubscriptions,
  verifySubscriptionActivation,
  type SubscriptionListQuery,
} from "../../server/subscriptions";

/** Subscriptions touch enablers (current plan), seats and payments. */
export const invalidateBilling = (queryClient: QueryClient) =>
  Promise.all(
    [
      QUERY_KEYS.admin.subscriptions.list,
      QUERY_KEYS.admin.enablers.list,
      QUERY_KEYS.admin.seats.list,
      QUERY_KEYS.admin.payments.list,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey }))
  );

export const useSubscriptions = (
  params: SubscriptionListQuery,
  enabled = true
) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.subscriptions.all(params),
    queryFn: () => getSubscriptions(params).then(unwrap),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useSubscriptionDetails = (id: number) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.subscriptions.detail(id),
    queryFn: () => getSubscriptionDetails(id).then(unwrap),
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });

export const usePackageOptions = () =>
  useQuery({
    queryKey: QUERY_KEYS.admin.subscriptions.packageOptions,
    queryFn: () => getPackageOptions().then(unwrap),
    staleTime: 5 * 60_000,
  });

const useBillingMutation = <TInput, TOutput>(
  fn: (input: TInput) => Promise<TOutput>,
  { refetchOnError = true }: { refetchOnError?: boolean } = {}
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    retry: 0,
    onSuccess: () => invalidateBilling(queryClient),
    // A 422 often means the status changed meanwhile: show the real state.
    onError: () => {
      if (refetchOnError) void invalidateBilling(queryClient);
    },
  });
};

export const useExtendSubscription = () =>
  useBillingMutation(
    (input: { id: number; newEndDate: string; reason: string }) =>
      extendSubscription(input).then(unwrap)
  );

export const useExpireSubscription = () =>
  useBillingMutation((input: { id: number; reason: string }) =>
    expireSubscription(input).then(unwrap)
  );

export const useCancelSubscription = () =>
  useBillingMutation((input: { id: number; reason: string }) =>
    cancelSubscription(input).then(unwrap)
  );

/** On a 502 nothing changed: do not refetch. */
export const useVerifySubscriptionActivation = () =>
  useBillingMutation(
    (id: number) => verifySubscriptionActivation(id).then(unwrap),
    { refetchOnError: false }
  );
