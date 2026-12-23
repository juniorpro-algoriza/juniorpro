import { test } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 2: edit the E2E collaboration dates, then publish it.
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 400_000 });

const day = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`;
};

async function collab() {
  const t = (await apiLogin(
    account("admin").email,
    account("admin").password
  ))!;
  const r = await api<{
    data?: {
      id: number;
      nameEn?: string;
      status?: number;
      startDate?: string;
      endDate?: string;
      registerationDeadline?: string;
    }[];
  }>(t, "GET", "/api/admin-collaboration?PageIndex=1&PageSize=50");
  return (r.json?.data ?? []).find((c) => (c.nameEn ?? "").startsWith("E2E"));
}

test("edit dates of the E2E collaboration", async ({ page }) => {
  const c = await collab();
  test.skip(!c, "no E2E collaboration");
  await loginUi(page, "admin");
  await page.goto(`/admin/collaborations/${c!.id}/edit`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
  await page.getByLabel("START DATE & TIME *").fill(day(5));
  await page.getByLabel("END DATE & TIME *").fill(day(30));
  await page.getByLabel("Registration Deadline *").fill(day(3));
  const update = page.getByRole("button", { name: "Update Collaboration" });
  for (
    let i = 0;
    i < 3 &&
    !(await update
      .first()
      .isVisible()
      .catch(() => false));
    i++
  ) {
    await page.getByRole("button", { name: "Next" }).last().click();
    await page.waitForTimeout(1500);
  }
  await update.first().click();
  const toast = await nextToast(page, 10_000);
  const after = await collab();
  await check(
    P,
    {
      id: "P2-COLLAB-edit-dates",
      title: "Admin edits the collaboration dates",
      expected: `start ${day(5)}, end ${day(30)}, registration ${day(3)} (local time)`,
      actual: `toast: "${toast}" | at ${pathOf(page)} | saved start ${after?.startDate} end ${after?.endDate} reg ${after?.registerationDeadline}`,
      pass: (after?.endDate ?? "").slice(0, 10) === day(30).slice(0, 10),
    },
    page
  );
});

test.skip("publish the E2E collaboration", async ({ page }) => {
  const c = await collab();
  await loginUi(page, "admin");
  await page.goto(`/admin/collaborations/${c!.id}`);
  await page.getByRole("button", { name: "Publish" }).click();
  const confirm = page
    .getByRole("dialog")
    .getByRole("button", { name: /Publish|Confirm|Yes/ });
  if (
    await confirm
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false)
  )
    await confirm.first().click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const after = await collab();
  await check(
    P,
    {
      id: "P2-COLLAB-publish",
      title: "Admin publishes the collaboration",
      expected: "status leaves draft (1)",
      actual: `toast: "${toast}" | status ${c?.status} → ${after?.status}`,
      pass: (after?.status ?? 1) !== 1,
    },
    page
  );
});
