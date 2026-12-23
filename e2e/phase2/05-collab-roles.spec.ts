import { test } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";
import { autofill } from "../lib/autofill";

// Phase 2: add two roles to the E2E collaboration, then finish the wizard.
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 400_000 });

async function e2eCollabId() {
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const r = await api<{ data?: { id: number; nameEn?: string }[] }>(
    t,
    "GET",
    "/api/admin-collaboration?PageIndex=1&PageSize=50"
  );
  return (r.json?.data ?? []).find((c) => (c.nameEn ?? "").startsWith("E2E"))
    ?.id;
}

test("add roles to the E2E collaboration", async ({ page }) => {
  const id = await e2eCollabId();
  test.skip(!id, "no E2E collaboration");
  await loginUi(page, "admin");
  await page.goto(`/admin/collaborations/${id}/edit?step=4`);
  for (const n of [1, 2]) {
    await page.getByRole("button", { name: "Add Role" }).first().click();
    await page.waitForTimeout(1000);
    const filled = await autofill(page, page.locator("body"), {
      prefix: `E2E Role${n}`,
      number: "2",
    });
    const cap = page.getByRole("spinbutton", { name: "TEAM CAPACITY" }).last();
    await cap.fill("2");
    await page.getByRole("button", { name: "Create Role" }).last().click();
    const toast = await nextToast(page, 15_000);
    await check(
      P,
      {
        id: `P2-COLLAB-role-${n}`,
        title: `Admin adds role ${n} to the collaboration`,
        expected: "role saved",
        actual: `${filled.join(", ")} | toast: "${toast}"`,
        pass: /success|created|saved|added/i.test(toast),
      },
      page
    );
    await page.waitForTimeout(1500);
  }
  await page.getByRole("button", { name: "Done" }).click();
  await page.waitForTimeout(3000);
  const roles = await api<unknown>(
    (await apiLogin(account("admin").email, account("admin").password))!,
    "GET",
    `/api/admin-collaboration/roles?CollaborationId=${id}&PageIndex=1&PageSize=20`
  );
  await check(
    P,
    {
      id: "P2-COLLAB-done",
      title: "Finish the collaboration wizard",
      expected: "back to the collaboration, roles listed by the API",
      actual: `at ${pathOf(page)} | roles API: ${roles.status} ${JSON.stringify(roles.json).slice(0, 200)}`,
      pass: roles.status === 200,
    },
    page
  );
});
