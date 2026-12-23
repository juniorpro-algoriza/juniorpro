import path from "node:path";
import { test } from "@playwright/test";
import { account, OUTPUT_DIR } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";
import { runWizard } from "../lib/autofill";

// Phase 2: admin creates an E2E challenge and an E2E collaboration.
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 400_000 });

async function adminList(url: string) {
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const r = await api<{
    data?: {
      id: number;
      title?: string;
      name?: string;
      nameEn?: string;
      titleEn?: string;
    }[];
  }>(t, "GET", `${url}?PageIndex=1&PageSize=50`);
  return r.json?.data ?? [];
}
const label = (x: {
  title?: string;
  name?: string;
  nameEn?: string;
  titleEn?: string;
}) => x.titleEn ?? x.title ?? x.nameEn ?? x.name ?? "";

for (const kind of [
  {
    id: "CHALLENGE",
    url: "/admin/challenges/create",
    list: "/api/admin-challenge",
    prefix: "E2E Challenge",
  },
  {
    id: "COLLAB",
    url: "/admin/collaborations/create",
    list: "/api/admin-collaboration",
    prefix: "E2E Collab",
  },
].filter((k) => !process.env.ONLY || k.id === process.env.ONLY)) {
  test(`create ${kind.id.toLowerCase()}`, async ({ page }) => {
    const before = (await adminList(kind.list)).filter((x) =>
      label(x).startsWith("E2E")
    ).length;
    await loginUi(page, "admin");
    await page.goto(kind.url);
    // Icon pickers: choose the first icon on each step that has one.
    const { trail, stuck } = await runWizard(page, page.locator("body"), {
      prefix: kind.prefix,
      number: "5",
      stuckDump: path.join(OUTPUT_DIR, P, `${kind.id.toLowerCase()}-stuck.txt`),
      beforeFill: async () => {
        const icon = page.getByRole("button", { name: "icon" }).first();
        if (await icon.isVisible().catch(() => false)) await icon.click();
        // Evaluation criteria must add up to 100%.
        const addCriterion = page.getByRole("button", {
          name: "Add Criterion",
        });
        if (
          (await addCriterion.isVisible().catch(() => false)) &&
          (await page
            .getByText(/Total: 0%/)
            .isVisible()
            .catch(() => false))
        ) {
          await addCriterion.click();
          const nums = page.locator('input[type="number"]:visible');
          for (let i = 0; i < (await nums.count()); i++) {
            const v = await nums.nth(i).inputValue();
            if (!v || v === "0") await nums.nth(i).fill("100");
          }
        }
      },
    });
    const toast = await nextToast(page, 10_000);
    await page.waitForTimeout(2000);
    const after = (await adminList(kind.list)).filter((x) =>
      label(x).startsWith("E2E")
    ).length;
    await check(
      P,
      {
        id: `P2-${kind.id}-create`,
        title: `Admin creates an E2E ${kind.id.toLowerCase()}`,
        expected: "wizard completes and the item is saved",
        actual: `${trail.join(" ; ")}${stuck.length ? " | STUCK: " + stuck.join(" | ") : ""} | toast: "${toast}" | at ${pathOf(page)} | E2E items before/after: ${before}/${after}`,
        pass: after > before,
      },
      page
    );
  });
}
