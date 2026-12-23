"use server";

import { customFetch } from "@server/lib";

interface JoinCollaborationRoleParams {
  roleId: number;
  joiningReason?: string;
}

export async function postJoinCollaborationRole(
  params: JoinCollaborationRoleParams
) {
  try {
    const response = await customFetch("/api/junior-collaboration/join-role", {
      method: "post",
      params: {
        RoleId: params.roleId,
        JoiningReason: params.joiningReason,
      },
    });

    return { success: true, data: response };
  } catch (error) {
    const err = error as { errorMessage?: string; message?: string } | Error;
    const errorMessage =
      (err as { errorMessage?: string })?.errorMessage ||
      (err instanceof Error ? err.message : String(error));

    return {
      success: false,
      error: errorMessage,
    };
  }
}
