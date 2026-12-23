import path from "node:path";
import { test } from "@playwright/test";
import { account, OUTPUT_DIR } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";
import { autofill, errorsIn, runWizard } from "../lib/autofill";

// Phase 2: badge (create), plan (create), level (form checks only: levels are
// shared by every junior, so no level is created).
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 400_000 });
const adminToken = async () =>
  (await apiLogin(account("admin").email, account("admin").password))!;

test("create E2E badge", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/badges/create");
  await page.getByRole("button", { name: "Create New Badge" }).click();
  const emptyErrors = await errorsIn(page.locator("body"));
  const emptyToast = await nextToast(page, 4_000);
  await check(
    P,
    {
      id: "P2-BADGE-empty",
      title: "Create badge with empty fields",
      expected: "blocked with messages",
      actual: `errors: ${emptyErrors.join(" | ")} | toast: "${emptyToast}"`,
      pass: emptyErrors.length > 0 || emptyToast.length > 0,
    },
    page
  );

  await page
    .getByPlaceholder("e.g., First Steps, Challenge Master")
    .fill("E2E Badge 1223");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(path.resolve(__dirname, "../fixtures/e2e-badge.png"));
  await page.getByRole("button", { name: "Learning Paths" }).click();
  await page.waitForTimeout(1500);
  const filled = await autofill(page, page.locator("body"), {
    prefix: "E2E",
    number: "1",
  });
  await page.getByRole("button", { name: "Create New Badge" }).click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const list = await api<{
    data?: { id: number; nameEn?: string; name?: string; title?: string }[];
  }>(await adminToken(), "GET", "/api/admin-badge?PageIndex=1&PageSize=50");
  const found = (list.json?.data ?? []).find((b) =>
    /E2E Badge/.test(b.nameEn ?? b.name ?? b.title ?? "")
  );
  await check(
    P,
    {
      id: "P2-BADGE-create",
      title:
        "Admin creates a badge with an image and a learning-path condition",
      expected: "toast, badge saved",
      actual: `${filled.join(", ")} | toast: "${toast}" | at ${pathOf(page)} | saved: ${found ? "id " + found.id : "no"}`,
      pass: !!found,
    },
    page
  );
});

test("create E2E plan", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/subscription");
  await page.getByRole("button", { name: "New Plan" }).click();
  await page.waitForTimeout(1500);
  const scope = (await page
    .getByRole("dialog")
    .isVisible()
    .catch(() => false))
    ? page.getByRole("dialog")
    : page.locator("body");
  const { trail, stuck } = await runWizard(page, scope, {
    prefix: "E2E Plan",
    number: "1",
    stuckDump: path.join(OUTPUT_DIR, P, "plan-stuck.txt"),
  });
  const toast = await nextToast(page, 10_000);
  const list = await api<{
    data?: { id: number; nameEn?: string; isActivated?: boolean }[];
  }>(await adminToken(), "GET", "/api/admin/package?PageNumber=1&PageSize=100");
  const found = (list.json?.data ?? []).find((p) =>
    (p.nameEn ?? "").startsWith("E2E")
  );
  await check(
    P,
    {
      id: "P2-PLAN-create",
      title: "Admin creates a plan",
      expected: "plan saved",
      actual: `${trail.join(" ; ")}${stuck.length ? " | STUCK: " + stuck.join(" | ") : ""} | toast: "${toast}" | saved: ${found ? "id " + found.id + " active " + found.isActivated : "no"}`,
      pass: !!found,
    },
    page
  );
});

test("level form checks (no save)", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/levels");
  await page.getByRole("button", { name: "New Level" }).click();
  const dlg = page.getByRole("dialog");
  const opened = await dlg.waitFor({ timeout: 5000 }).then(
    () => true,
    () => false
  );
  let errs: string[] = [];
  let toast = "";
  if (opened) {
    const save = dlg.getByRole("button", { name: /Create|Save|Add/ }).last();
    await save.click();
    errs = await errorsIn(dlg);
    toast = await nextToast(page, 3_000);
  }
  await check(
    P,
    {
      id: "P2-LEVEL-empty",
      title: "New level form with empty fields",
      expected: "dialog opens; save blocked with messages",
      actual: `opened: ${opened} | errors: ${errs.join(" | ")} | toast: "${toast}"`,
      pass: opened && (errs.length > 0 || toast.length > 0),
    },
    page
  );
});
