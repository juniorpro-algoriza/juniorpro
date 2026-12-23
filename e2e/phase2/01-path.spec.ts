import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { OUTPUT_DIR } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { account } from "../lib/env";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 2: admin creates an E2E learning path through the UI.
const P = "phase2";
const NAME = "E2E Path 1223";
test.describe.configure({ mode: "serial", timeout: 300_000 });

export async function findPathId(): Promise<number | null> {
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const r = await api<{
    data?: { id: number; nameEn?: string; name?: string }[];
  }>(
    t,
    "GET",
    `/api/learning-path-management?PageIndex=1&PageSize=50&SearchText=${encodeURIComponent("E2E")}`
  );
  const hit = (r.json?.data ?? []).find((p) => (p.nameEn ?? p.name) === NAME);
  return hit?.id ?? null;
}

test("validation: empty path form", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/paths/new-path");
  await page.getByRole("button", { name: "Create Path" }).click();
  const toast = await nextToast(page, 5_000);
  const body = await page.locator("body").innerText();
  const msgs = (body.match(/[^\n]*(required|at least|must)[^\n]*/gi) ?? [])
    .slice(0, 3)
    .join(" / ");
  await check(
    P,
    {
      id: "P2-PATH-empty",
      title: "Create path with empty fields",
      expected: "blocked with field messages, stays on the form",
      actual: `${pathOf(page)} | toast: "${toast}" | messages: ${msgs}`,
      pass:
        pathOf(page).startsWith("/admin/paths/new-path") &&
        (toast.length > 0 || msgs.length > 0),
    },
    page
  );
});

test("create E2E path", async ({ page }) => {
  test.skip(!!(await findPathId()), "E2E path already exists");
  await loginUi(page, "admin");
  await page.goto("/admin/paths/new-path");
  await page.getByPlaceholder("e.g., Full Stack Wizardry").fill(NAME);
  await page
    .getByPlaceholder(/Learn the fundamentals/)
    .fill("E2E test path. Safe to delete after the pilot test.");
  await page
    .getByRole("radio", { name: "3" })
    .check()
    .catch(() => {});
  await page.getByRole("button", { name: "Create Path" }).click();
  const toast = await nextToast(page, 20_000);
  await page.waitForLoadState("networkidle").catch(() => {});
  const id = await findPathId();
  await check(
    P,
    {
      id: "P2-PATH-create",
      title: "Admin creates a learning path",
      expected: "success toast, path saved",
      actual: `toast: "${toast}" | at ${pathOf(page)} | saved id: ${id}`,
      pass: !!id,
    },
    page
  );
  fs.mkdirSync(path.join(OUTPUT_DIR, P), { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, P, "path-id.txt"), String(id ?? ""));
});
