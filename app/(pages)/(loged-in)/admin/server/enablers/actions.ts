"use server";

import { customFetch, formatImageUrl, toActionResult } from "@server/lib";
import type { paths } from "../../../../../../api-schema";

export type EnablerListQuery = NonNullable<
  paths["/api/Enabler/get-all"]["get"]["parameters"]["query"]
>;

export async function getEnablers(params: EnablerListQuery) {
  return toActionResult(() =>
    customFetch("/api/Enabler/get-all", { method: "get", params })
  );
}

export async function getEnablerOverview(id: number) {
  return toActionResult(async () => {
    const overview = await customFetch("/api/admin/enabler/{id}/overview", {
      method: "get",
      path: { id },
    });
    if (!overview) return overview;
    return { ...overview, image: await formatImageUrl(overview.image) };
  });
}

/** Switches the current state. Never retry automatically. */
export async function toggleEnablerActivation(input: {
  id: number;
  reason: string;
}) {
  return toActionResult(() =>
    customFetch("/api/admin/enabler/toggle-activation/{id}", {
      method: "put",
      path: { id: input.id },
      data: { reason: input.reason },
    })
  );
}

export async function deleteEnabler(id: number) {
  return toActionResult(() =>
    customFetch("/api/Enabler/delete/{id}", { method: "delete", path: { id } })
  );
}

export async function getEnablerLookups() {
  return toActionResult(() =>
    customFetch("/api/Enabler/look-ups", { method: "get" })
  );
}
