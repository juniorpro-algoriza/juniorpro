import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast } from "../lib/record";

// Phase 6 (part 6): the seated junior asks to join a role in the E2E collaboration.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const COLLAB = 2;
const NAME = "E2E Collab Build a Calculator App";

const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
const jTok = async () =>
  (await apiLogin(
    account("juniorSeated").email,
    account("juniorSeated").password
  ))!;

test("seated junior asks to join a collaboration role", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await page
    .locator('a[href="/junior/collaborations"]:visible')
    .first()
    .click();
  await page
    .getByRole("heading", { name: NAME })
    .waitFor({ timeout: 30_000 })
    .catch(() => {});
  const card = page.locator("a, div.block").filter({ hasText: NAME }).last();
  const cardText = (await card.innerText().catch(() => "")).replace(
    /\s+/g,
    " "
  );
  let toast = "";
  let modal = "";
  if (/Join Collaboration/.test(cardText)) {
    await card.click();
    const dlg = page.getByRole("dialog");
    await dlg
      .getByText(/Select a role|No roles/)
      .waitFor({ timeout: 15_000 })
      .catch(() => {});
    modal = (await dlg.innerText().catch(() => "")).replace(/\s+/g, " ");
    const reason = dlg.getByRole("textbox").first();
    if (await reason.isVisible().catch(() => false))
      await reason.fill("E2E: I want to build the calculator UI.");
    await dlg
      .getByRole("button", { name: /Join Collaboration|Rejoin Collaboration/ })
      .click();
    toast = await nextToast(page, 15_000);
  }
  await page.waitForTimeout(2000);
  const r = await api<unknown>(
    await jTok(),
    "GET",
    `/api/junior-collaboration/${COLLAB}`
  );
  await check(
    P,
    {
      id: "P6-COL-join",
      title:
        "Seated junior (5 missions) asks to join a role in an open collaboration",
      expected:
        "card says Join Collaboration; modal lists roles 2 and 3 with mentor; toast 'pending approval'",
      actual: `card: "${cardText.slice(-90)}" | modal: ${modal.slice(0, 260)} | toast: "${toast}" | detail API ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`,
      pass: /pending approval/i.test(toast),
    },
    page
  );

  await page.goto(`/junior/collaborations/${COLLAB}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
  const t = await body(page);
  await check(
    P,
    {
      id: "P6-COL-pending-view",
      title: "While the request is pending, the collaboration page says so",
      expected: "page loads and shows the request is pending (no tasks yet)",
      actual:
        t.slice(t.indexOf(NAME), t.indexOf(NAME) + 400) || t.slice(0, 300),
      pass: /pending|waiting|review/i.test(t),
    },
    page
  );
});

test("admin approves the request and the junior sees the task board", async ({
  page,
  browser,
}) => {
  await loginUi(page, "admin");
  await page.goto(`/admin/collaborations/${COLLAB}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Applicants" }).click();
  const row = page
    .locator("div")
    .filter({ hasText: "E2E Junior-Seated" })
    .filter({ has: page.getByRole("button", { name: "Approve & Add" }) })
    .last();
  const seen = await row.waitFor({ timeout: 20_000 }).then(
    () => true,
    () => false
  );
  if (seen) await row.getByRole("button", { name: "Approve & Add" }).click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(2000);
  await page.getByRole("tab", { name: "Participants" }).click();
  await page.waitForTimeout(2500);
  const parts = await body(page);
  await check(
    P,
    {
      id: "P6-COL-approve",
      title: "Admin approves the junior's request from the Applicants tab",
      expected:
        "request listed; 'Applicant approved successfully'; junior listed in Participants",
      actual: `request listed: ${seen} | toast: "${toast}" | participants show junior: ${parts.includes("E2E Junior-Seated")}`,
      pass:
        seen && /approved/i.test(toast) && parts.includes("E2E Junior-Seated"),
    },
    page
  );

  const ctx = await browser.newContext({ baseURL: "http://localhost:3000" });
  const jp = await ctx.newPage();
  await loginUi(jp, "juniorSeated");
  await jp.goto(`/junior/collaborations/${COLLAB}`);
  await jp.waitForLoadState("networkidle").catch(() => {});
  const tb = jp.getByRole("tab", { name: /Task Board/ });
  if (await tb.isVisible().catch(() => false)) await tb.click();
  await jp.waitForTimeout(2500);
  const t = await body(jp);
  await check(
    P,
    {
      id: "P6-COL-taskboard",
      title: "After approval the junior sees their role and its tasks",
      expected: "no 'pending approval'; task board lists the role's tasks",
      actual: `pending text: ${/pending approval/i.test(t)} | page: ${t.slice(t.indexOf("Task Board"), t.indexOf("Task Board") + 400)}`,
      pass: !/pending approval/i.test(t) && /task/i.test(t),
    },
    jp
  );
  await ctx.close();
});
