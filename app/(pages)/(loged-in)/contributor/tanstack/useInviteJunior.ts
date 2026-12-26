"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unwrap } from "@lib";
import { postInviteJunior } from "../server";
import { QUERY_KEYS } from "../../../../configs/queryKeys";

export const useInviteJunior = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (email: string) => postInviteJunior(email).then(unwrap),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.contributor.juniors,
      });
    },
  });
};
