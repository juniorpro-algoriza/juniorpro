"use server";

import { customFetch, toActionResult } from "@server/lib";
import type { paths } from "../../../../../../api-schema";

export type SeatListQuery = NonNullable<
  paths["/api/admin/junior-subscription"]["get"]["parameters"]["query"]
>;

export async function getSeats(params: SeatListQuery) {
  return toActionResult(() =>
    customFetch("/api/admin/junior-subscription", { method: "get", params })
  );
}

export async function getSeatCapacity(subscriptionId: number) {
  return toActionResult(() =>
    customFetch("/api/admin/junior-subscription/capacity/{subscriptionId}", {
      method: "get",
      path: { subscriptionId },
    })
  );
}

export async function getEligibleJuniors(subscriptionId: number) {
  return toActionResult(() =>
    customFetch(
      "/api/admin/junior-subscription/eligible-juniors/{subscriptionId}",
      { method: "get", path: { subscriptionId } }
    )
  );
}

export async function assignSeat(input: {
  subscriptionId: number;
  juniorId: number;
  reason: string;
}) {
  return toActionResult(() =>
    customFetch("/api/admin/junior-subscription", {
      method: "post",
      data: input,
    })
  );
}

/** `seatId` is the seat (assignment) id — never the junior id. */
export async function freeSeat(seatId: number) {
  return toActionResult(() =>
    customFetch("/api/admin/junior-subscription/{id}", {
      method: "delete",
      path: { id: seatId },
    })
  );
}
