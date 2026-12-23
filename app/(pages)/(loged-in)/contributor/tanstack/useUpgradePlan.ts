"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@lib";
import { postUpgradePlan } from "../server";
import { QUERY_KEYS } from "../../../../configs/queryKeys";

/** Each call creates a new pending subscription + Stripe page: never retry. */
export const useUpgradePlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (packageId: number) => postUpgradePlan(packageId).then(unwrap),
    retry: 0,
    onError: () => {
      void queryClient.invalidateQueries({
        queryKey: ["contributor", "packages"],
      });
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.contributor.subscription,
      });
    },
  });
};
