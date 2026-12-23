import { test } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 6 (part 1): a junior joins a path, with and without a seat.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const PATH_ID = Number(process.env.E2E_PATH_ID ?? 8);

async function joinFromUi(
  page: import("@playwright/test").Page,
  role: "juniorSeated" | "juniorUnseated"
) {
  await loginUi(page, role);
  await page.goto(`/junior/paths/${PATH_ID}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  const btn = page.getByRole("button", { name: /^Join Path/ }).first();
  const shown = await btn.isVisible({ timeout: 15_000 }).catch(() => false);
  const responses: string[] = [];
  page.on("response", async (r) => {
    if (
      r.request().method() === "POST" &&
      r.url().includes(`/junior/paths/${PATH_ID}`)
    ) {
      responses.push(
        `${r.status()} ${(await r.text().catch(() => "")).slice(0, 200)}`
      );
    }
  });
  if (shown) await btn.click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(4000);
  const tok = (await apiLogin(account(role).email, account(role).password))!;
  const cur = await api<{ data?: { id?: number; learningPathId?: number } }>(
    tok,
    "GET",
    "/api/junior-learning-path/current"
  );
  return { shown, toast, url: pathOf(page), cur };
}

test("unseated junior tries to join a path", async ({ page }) => {
  const r = await joinFromUi(page, "juniorUnseated");
  const joined = r.cur.status === 200 && !!r.cur.json?.data;
  await check(
    P,
    {
      id: "P6-JOIN-unseated",
      title: "A junior without a seat cannot join a paid path, and is told why",
      expected:
        "join blocked with a clear message (no seat / ask your enabler)",
      actual: `button shown: ${r.shown} | toast: "${r.toast}" | url: ${r.url} | current path API: ${r.cur.status} ${JSON.stringify(r.cur.json).slice(0, 200)}`,
      pass:
        !joined && /seat|package|subscri|enabler|contributor/i.test(r.toast),
    },
    page
  );
});

test("seated junior joins a path", async ({ page }) => {
  const r = await joinFromUi(page, "juniorSeated");
  const joined = r.cur.status === 200 && !!r.cur.json?.data;
  await check(
    P,
    {
      id: "P6-JOIN-seated",
      title:
        "A junior with a seat joins a path and lands on the current path page",
      expected:
        "success toast, redirect to /junior/paths/{id}/current, current path API returns the path",
      actual: `button shown: ${r.shown} | toast: "${r.toast}" | url: ${r.url} | current path API: ${r.cur.status} ${JSON.stringify(r.cur.json).slice(0, 300)}`,
      pass:
        joined &&
        /Successfully joined/i.test(r.toast) &&
        r.url.includes("/current"),
    },
    page
  );
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  const body = (
    await page
      .locator("main")
      .innerText()
      .catch(() => "")
  )
    .replace(/\s+/g, " ")
    .slice(0, 400);
  await check(
    P,
    {
      id: "P6-CURRENT-load",
      title: "Current path page loads after joining (and after refresh)",
      expected: "missions list visible, no endless loader",
      actual: body,
      pass: /E2E M1/.test(body),
    },
    page
  );
});
