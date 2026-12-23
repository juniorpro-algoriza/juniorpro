import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 6 (part 8): the junior WITHOUT a seat (seat freed first). Checks what a seat gates.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const tok = async () =>
  (await apiLogin(
    account("juniorUnseated").email,
    account("juniorUnseated").password
  ))!;
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");

test("unseated junior: dashboard tells them they have no plan", async ({
  page,
}) => {
  await loginUi(page, "juniorUnseated");
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  const t = await body(page);
  await check(
    P,
    {
      id: "P6-UNSEAT-dashboard",
      title:
        "A junior without a seat sees that they have no plan / should ask their enabler",
      expected: "a notice about the missing seat or plan",
      actual: t.slice(t.indexOf("Welcome"), t.indexOf("Welcome") + 300),
      pass: /seat|plan|package|subscri|enabler|contributor/i.test(
        t.slice(t.indexOf("Welcome"))
      ),
    },
    page
  );
});

test("unseated junior joins a path from the path page", async ({ page }) => {
  await loginUi(page, "juniorUnseated");
  await page.goto("/junior/paths/4");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  const btn = page.getByRole("button", { name: /^Join Path/ }).first();
  const shown = await btn.waitFor({ timeout: 15_000 }).then(
    () => true,
    () => false
  );
  if (shown) await btn.click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(3000);
  const cur = await api<{ data?: { id: number; nameEn?: string }[] }>(
    await tok(),
    "GET",
    "/api/junior-learning-path/current?PageNumber=1&PageSize=20"
  );
  await check(
    P,
    {
      id: "P6-JOIN-unseated",
      title:
        "A junior without a seat joins a path (missions have no free/premium flag)",
      expected:
        "product rule unknown: either allowed (free missions) or blocked with a message",
      actual: `toast: "${toast}" | url: ${pathOf(page)} | current paths: ${JSON.stringify(cur.json?.data?.map((p) => p.nameEn))}`,
      pass: false, // recorded as an open product question (E2E-026)
    },
    page
  );
});

test("unseated junior: backend gating for challenges and collaborations", async () => {
  const t = await tok();
  const ch = await api(t, "POST", "/api/junior-challenge/join/1");
  const col = await api(t, "POST", "/api/junior-collaboration/join-role", {
    roleId: 3,
    joiningReason: "E2E unseated check",
  });
  await check(P, {
    id: "P6-UNSEAT-backend",
    title:
      "Backend refuses challenge / collaboration joins from a junior without a seat",
    expected: "4xx with a 'no seat / plan' message for both",
    actual: `challenge 1 join: ${ch.status} ${JSON.stringify(ch.json).slice(0, 160)} | collab role 3 join: ${col.status} ${JSON.stringify(col.json).slice(0, 160)}`,
    pass:
      ch.status >= 400 &&
      col.status >= 400 &&
      /seat|plan|package|subscri/i.test(JSON.stringify([ch.json, col.json])),
  });
});
