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
  getPaymentById,
  getPayments,
  verifyAdminPayment,
  type PaymentListQuery,
} from "../../server/payments";

export const usePayments = (params: PaymentListQuery) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.payments.all(params),
    queryFn: () => getPayments(params).then(unwrap),
    placeholderData: keepPreviousData,
  });

export const usePayment = (id: number) =>
  useQuery({
    queryKey: QUERY_KEYS.admin.payments.detail(id),
    queryFn: () => getPaymentById(id).then(unwrap),
    enabled: Number.isFinite(id) && id > 0,
    retry: false,
  });

/** On success reload payment + subscriptions. On error (e.g. 502) nothing changed. */
export const useVerifyAdminPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => verifyAdminPayment(id).then(unwrap),
    retry: 0,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.admin.payments.list,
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
