import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 8: re-run the cases that failed in Phases 6-7 against the fix branch.
const P = "phase8";
test.describe.configure({ mode: "serial", timeout: 400_000 });
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
const tok = async (r: "admin" | "juniorSeated" | "juniorUnseated") =>
  (await apiLogin(account(r).email, account(r).password))!;

test("E2E-015: lists load on a hard page load", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/challenges");
  const t0 = Date.now();
  const ok = await page
    .getByRole("tab", { name: /All Challenges \([1-9]/ })
    .waitFor({ timeout: 30_000 })
    .then(
      () => true,
      () => false
    );
  const ms = Date.now() - t0;
  await page.reload();
  const ok2 = await page
    .getByRole("tab", { name: /All Challenges \([1-9]/ })
    .waitFor({ timeout: 30_000 })
    .then(
      () => true,
      () => false
    );
  await check(
    P,
    {
      id: "R-015-junior-challenges",
      title:
        "/junior/challenges lists challenges on a hard load and after refresh",
      expected: "All Challenges (2) within a few seconds, also after refresh",
      actual: `first load: ${ok} in ${ms} ms | after refresh: ${ok2}`,
      pass: ok && ok2 && ms < 10_000,
    },
    page
  );
});

test("E2E-015: admin Plans list and levels page", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/subscription");
  const t0 = Date.now();
  const ok = await page
    .getByText(/Available Plans\s*[1-9]/)
    .first()
    .waitFor({ timeout: 30_000 })
    .then(
      () => true,
      () => false
    );
  const ms = Date.now() - t0;
  const plans = (await body(page)).match(/Available Plans\s*\d+/)?.[0];
  await page.goto("/admin/levels");
  const t1 = Date.now();
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 30_000 }
    )
    .catch(() => {});
  const levelsMs = Date.now() - t1;
  await check(
    P,
    {
      id: "R-015-admin-plans",
      title: "Admin Plans list loads; levels page load time",
      expected: "plans listed (was 0 forever); /admin/levels faster than 6.9 s",
      actual: `plans: ${ok} "${plans}" in ${ms} ms | /admin/levels ${levelsMs} ms`,
      pass: ok,
    },
    page
  );
});

test("E2E-027: join from the path page opens the joined path", async ({
  page,
}) => {
  await loginUi(page, "juniorUnseated");
  await page.goto("/junior/paths/3");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  const btn = page.getByRole("button", { name: /^Join Path/ }).first();
  const shown = await btn.waitFor({ timeout: 15_000 }).then(
    () => true,
    () => false
  );
  if (shown) await btn.click();
  const toast = await nextToast(page, 15_000);
  await page.waitForURL(/\/current/, { timeout: 15_000 }).catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
  const t = await body(page);
  const cur = await api<{ data?: { id: number; nameEn?: string }[] }>(
    await tok("juniorUnseated"),
    "GET",
    "/api/junior-learning-path/current?PageNumber=1&PageSize=20"
  );
  const enrol = cur.json?.data?.find((p) => /Scratch/i.test(p.nameEn ?? ""));
  await check(
    P,
    {
      id: "R-027-join-redirect",
      title:
        "After 'Join Path' on the path page the junior sees their new path with missions",
      expected: `url /junior/paths/${enrol?.id}/current; path name and missions; no 'Web Development Basics'`,
      actual: `toast: "${toast}" | url: ${pathOf(page)} | placeholder: ${t.includes("Web Development Basics")} | shows path: ${/Scratch/i.test(t)} | START link: ${/START/.test(t)}`,
      pass:
        !!enrol &&
        pathOf(page).startsWith(`/junior/paths/${enrol.id}/current`) &&
        !t.includes("Web Development Basics") &&
        /Scratch/i.test(t),
    },
    page
  );
});

test("E2E-038 / E2E-031: not-found and locked missions", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  const rows: string[] = [];
  let bad = 0;
  for (const u of [
    "/junior/paths/99999",
    "/junior/paths/99999/current",
    "/junior/paths/6/current/99999",
    "/junior/challenges/99999",
    "/junior/collaborations/99999",
    "/junior/paths/7/current/40",
  ]) {
    await page.goto(u);
    const ok = await page
      .getByText(/not found|unavailable|Challenge unavailable/i)
      .first()
      .waitFor({ timeout: 15_000 })
      .then(
        () => true,
        () => false
      );
    if (!ok) bad++;
    rows.push(`${u}: ${ok ? "message" : "NO MESSAGE"}`);
  }
  await check(
    P,
    {
      id: "R-038-not-found",
      title:
        "Unknown ids (and a mission from another path) show a not-found message",
      expected: "message within 15 s on all 6",
      actual: rows.join(" | "),
      pass: bad === 0,
    },
    page
  );

  // a locked mission of the in-progress path (enrolment 7)
  const ms = await api<{ data?: { id: number; status: number }[] }>(
    await tok("juniorSeated"),
    "GET",
    "/api/junior-learning-path/current/mission?Id=7&PageNumber=1&PageSize=50"
  );
  const locked = ms.json?.data?.find((m) => m.status === 1);
  await page.goto(`/junior/paths/7/current/${locked?.id}`);
  const ok = await page
    .getByText("This mission is locked")
    .waitFor({ timeout: 15_000 })
    .then(
      () => true,
      () => false
    );
  const form = await page
    .getByRole("button", { name: "Submit Mission" })
    .count();
  await check(
    P,
    {
      id: "R-031-locked",
      title:
        "A locked mission opened by URL says it is locked and has no submit form",
      expected: "'This mission is locked', no Submit Mission button",
      actual: `mission ${locked?.id}: locked message ${ok} | submit buttons ${form}`,
      pass: !!locked && ok && form === 0,
    },
    page
  );
});

test("E2E-037: sidebar starts closed on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/challenges/2");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  const overlay = await page.locator("div.fixed.inset-0.bg-black\\/60").count();
  // off-canvas links still count as "visible" to Playwright: check they are on screen
  const box = await page
    .locator('a[href="/junior/achievements"]')
    .first()
    .boundingBox();
  const menuLinks = box && box.x >= 0 && box.x < 375 ? 1 : 0;
  await page.screenshot({ path: "e2e/.output/phase8/sidebar-on-load.png" });
  const toggle = page.locator("button:has(svg.lucide-menu)").first();
  const canOpen = await toggle.isVisible().catch(() => false);
  if (canOpen) await toggle.click();
  await page.waitForTimeout(800);
  const box2 = await page
    .locator('a[href="/junior/achievements"]')
    .first()
    .boundingBox();
  const afterOpen = box2 && box2.x >= 0 && box2.x < 375 ? 1 : 0;
  await check(
    P,
    {
      id: "R-037-sidebar",
      title:
        "At 375 px the page is visible on load and the menu opens from the toggle",
      expected: "no overlay on load; menu button opens the links",
      actual: `overlay on load: ${overlay} | menu link x on load: ${box?.x} | menu links on screen on load: ${menuLinks} | toggle: ${canOpen} | links after toggle: ${afterOpen}`,
      pass: overlay === 0 && menuLinks === 0 && afterOpen > 0,
    },
    page
  );
});

test("E2E-032 / E2E-004: prize label and console logs", async ({ page }) => {
  const logs: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "log") logs.push(m.text().slice(0, 80));
  });
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/challenges/2");
  await page
    .getByText(/1st Place/)
    .first()
    .waitFor({ timeout: 20_000 })
    .catch(() => {});
  const t = await body(page);
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await check(
    P,
    {
      id: "R-032-prize",
      title: "Challenge prize shows points, not SAR",
      expected: "'5 Points', no 'SAR' in prizes",
      actual: t.match(/1st Place.{0,60}/)?.[0] ?? "-",
      pass: /5 Points/.test(t) && !/5 SAR/.test(t),
    },
    page
  );
  await check(
    P,
    {
      id: "R-004-console",
      title: "No debug console.log output on junior pages",
      expected: "0 console.log messages",
      actual: `${logs.length} logs: ${logs.slice(0, 3).join(" / ")}`,
      pass: logs.length === 0,
    },
    page
  );
});

test("E2E-033 / E2E-020: task due date range and plan Duration field", async ({
  page,
}) => {
  await loginUi(page, "admin");
  await page.goto("/admin/collaborations/2");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Task Board" }).click();
  await page.getByRole("button", { name: "New Task" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByText("Select date", { exact: true }).click();
  const next = page.getByRole("button", { name: "Go to the Next Month" });
  const enabled = await next.isEnabled().catch(() => false);
  await check(
    P,
    {
      id: "R-033-due-date",
      title: "Task due date calendar can go to next month",
      expected: "'Go to the Next Month' enabled",
      actual: `enabled: ${enabled}`,
      pass: enabled,
    },
    page
  );
  await page.keyboard.press("Escape");

  // edit the E2E plan (id 5): Duration must be there; re-save stores duration 1
  await page.goto("/admin/subscription?modal=CreateEditPlan&planId=5");
  const pd = page.getByRole("dialog");
  await pd.waitFor({ timeout: 20_000 });
  await page.waitForTimeout(2000);
  const cont = pd.getByRole("button", { name: /^Continue/i });
  await cont.click();
  const dur = pd.getByLabel("Duration *");
  const hasField = await dur.waitFor({ timeout: 10_000 }).then(
    () => true,
    () => false
  );
  const durVal = hasField ? await dur.inputValue() : "-";
  await cont.click().catch(() => {});
  await pd
    .getByRole("button", { name: /^Submit/ })
    .click()
    .catch(() => {});
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(2000);
  const r = await api<{ packageData?: { duration?: number } }>(
    await tok("admin"),
    "GET",
    "/api/admin/package/5"
  );
  await check(
    P,
    {
      id: "R-020-duration-field",
      title: "Plan form has a Duration field and saves it",
      expected:
        "Duration shown (1 for an old plan with 0); after Submit the API returns duration 1",
      actual: `field: ${hasField} value "${durVal}" | toast: "${toast}" | API duration: ${r.json?.packageData?.duration}`,
      pass: hasField && r.json?.packageData?.duration === 1,
    },
    page
  );
});

test("E2E-013: saving a collaboration without changes keeps its dates", async ({
  page,
}) => {
  type D = {
    collaborationDetails?: {
      startDate?: string;
      endDate?: string;
      registerationDeadline?: string;
    };
  };
  const before = (
    await api<D>(await tok("admin"), "GET", "/api/admin-collaboration/2")
  ).json?.collaborationDetails;
  await loginUi(page, "admin");
  await page.goto("/admin/collaborations/2/edit");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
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
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(2000);
  const after = (
    await api<D>(await tok("admin"), "GET", "/api/admin-collaboration/2")
  ).json?.collaborationDetails;
  const same =
    before?.startDate === after?.startDate &&
    before?.endDate === after?.endDate &&
    before?.registerationDeadline === after?.registerationDeadline;
  await check(
    P,
    {
      id: "R-013-dates",
      title: "Saving the collaboration without changes keeps the stored dates",
      expected: "start, end and registration unchanged",
      actual: `toast: "${toast}" | before ${JSON.stringify(before && [before.registerationDeadline, before.startDate, before.endDate])} after ${JSON.stringify(after && [after.registerationDeadline, after.startDate, after.endDate])}`,
      pass: same && /updated|success/i.test(toast),
    },
    page
  );
});
