"use server";

import { customFetch, toActionResult } from "@server/lib";

interface JoinCollaborationRoleParams {
  roleId: number;
  joiningReason?: string;
}

/**
 * Requests to join a collaboration role. Returns an ActionResult so the API's
 * errorMessage (404 without a seat, 422 below 5 missions or when the role is
 * full) reaches the client in production builds.
 */
export async function postJoinCollaborationRole(
  params: JoinCollaborationRoleParams
) {
  return toActionResult(() =>
    customFetch("/api/junior-collaboration/join-role", {
      method: "post",
      params: {
        RoleId: params.roleId,
        JoiningReason: params.joiningReason,
      },
    })
  );
}
