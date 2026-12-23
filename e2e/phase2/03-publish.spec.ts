import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { account, OUTPUT_DIR } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 2: publish the E2E path and check juniors can see it.
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const pathId = () =>
  fs.readFileSync(path.join(OUTPUT_DIR, P, "path-id.txt"), "utf8").trim();

test("complete (publish) the E2E path", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto(`/admin/paths/${pathId()}`);
  await page.getByRole("button", { name: "Complete Path" }).click();
  const confirm = page
    .getByRole("dialog")
    .getByRole("button", { name: /Complete|Confirm|Yes|Publish/ });
  if (
    await confirm
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false)
  )
    await confirm.first().click();
  const toast = await nextToast(page, 15_000);
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const r = await api<{ status?: number; missionsCount?: number }>(
    t,
    "GET",
    `/api/learning-path-management/${pathId()}`
  );
  await check(
    P,
    {
      id: "P2-PATH-publish",
      title: "Admin completes (publishes) the path",
      expected: "toast, path status becomes 2 (published)",
      actual: `toast: "${toast}" | at ${pathOf(page)} | status: ${r.json?.status} | missions: ${r.json?.missionsCount}`,
      pass: r.json?.status === 2,
    },
    page
  );

  const j = account("juniorUnseated");
  const jt = (await apiLogin(j.email, j.password))!;
  const list = await api<{ data?: { id: number }[] }>(
    jt,
    "GET",
    "/api/junior-learning-path?PageIndex=1&PageSize=50"
  );
  const seen = (list.json?.data ?? []).some((p) => String(p.id) === pathId());
  await check(P, {
    id: "P2-PATH-visible-to-junior",
    title: "Published path appears in the junior's path list",
    expected: "path listed",
    actual: `listed: ${seen}`,
    pass: seen,
  });
});

test("edit the E2E path name and description", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto(`/admin/paths/${pathId()}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByPlaceholder("e.g., Full Stack Wizardry").waitFor();
  await page.waitForTimeout(3000);
  const nameValue = await page
    .getByPlaceholder("e.g., Full Stack Wizardry")
    .inputValue();
  const desc = page.getByPlaceholder(/Learn the fundamentals/);
  await desc.fill(
    "E2E test path (edited). Safe to delete after the pilot test."
  );
  await page.getByRole("button", { name: "Update Path" }).click();
  const toast = await nextToast(page, 15_000);
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const r = await api<{ description?: string }>(
    t,
    "GET",
    `/api/learning-path-management/${pathId()}`
  );
  await check(
    P,
    {
      id: "P2-PATH-edit",
      title: "Admin edits the path description",
      expected: "toast, description saved",
      actual: `name field before edit: "${nameValue}" | toast: "${toast}" | saved: "${r.json?.description}"`,
      pass: /edited/.test(r.json?.description ?? ""),
    },
    page
  );
});
