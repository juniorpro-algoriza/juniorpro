"use client";

import { useMutation } from "@tanstack/react-query";
import { unwrap } from "@lib";
import { verifyPayment } from "../server";

export const useVerifyPayment = () => {
  return useMutation({
    mutationFn: (sessionId: string) => verifyPayment(sessionId).then(unwrap),
    retry: 0,
  });
};
