import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 6 (part 5): the seated junior joins a second (real) path after finishing the
// first one, and completes missions until 5 are done (challenges need 5 missions).
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 600_000 });
const PATH = Number(process.env.E2E_SECOND_PATH ?? 5);
const LINK = "https://github.com/e2e-test/e2e-mission";

const tok = async () =>
  (await apiLogin(
    account("juniorSeated").email,
    account("juniorSeated").password
  ))!;
const get = async <T>(url: string) =>
  (await api<T>(await tok(), "GET", url)).json;
type Cur = {
  data?: { id: number; nameEn?: string; progressPercentage?: number }[];
};

async function dismissTour(page: Page) {
  const go = page.getByRole("button", { name: /Let.s Go|Skip/ });
  if (
    await go
      .first()
      .isVisible({ timeout: 1500 })
      .catch(() => false)
  )
    await page.keyboard.press("Escape");
}

test("join a second path after finishing the first", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/paths");
  await page.waitForLoadState("networkidle").catch(() => {});
  await dismissTour(page);
  const card = page.locator(`a[href="/junior/paths/${PATH}"]`).first();
  const btn = card.getByRole("button", { name: /^Join Path/ });
  const shown = await btn.isVisible({ timeout: 15_000 }).catch(() => false);
  if (shown) await btn.click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(4000);
  const url = pathOf(page);
  const cur = await get<Cur>(
    "/api/junior-learning-path/current?PageNumber=1&PageSize=20"
  );
  const enrol = cur?.data?.find((p) => p.nameEn && !/E2E/.test(p.nameEn));
  const pageText = (await page.locator("body").innerText()).replace(
    /\s+/g,
    " "
  );
  await check(
    P,
    {
      id: "P6-JOIN-second",
      title:
        "After finishing a path the junior can join another one from the paths list",
      expected:
        "success toast; current path page of the new path with its missions",
      actual: `join button: ${shown} | toast: "${toast}" | url: ${url} | current paths: ${JSON.stringify(cur?.data?.map((p) => [p.id, p.nameEn, p.progressPercentage]))} | page shows "Web Development Basics" placeholder: ${pageText.includes("Web Development Basics")}`,
      pass: !!enrol && /Successfully joined/i.test(toast),
    },
    page
  );
  await check(
    P,
    {
      id: "P6-JOIN-redirect",
      title: "Redirect after joining opens the junior's own current path page",
      expected: `url /junior/paths/${enrol?.id}/current (enrolment id) showing the path's missions`,
      actual: `url ${url} | placeholder shown: ${pageText.includes("Web Development Basics")} | enrolment id ${enrol?.id}`,
      pass:
        url.startsWith(`/junior/paths/${enrol?.id}/current`) &&
        !pageText.includes("Web Development Basics"),
    },
    page
  );
});

test("complete missions until 5 missions are done", async ({ page }) => {
  const cur = await get<Cur>(
    "/api/junior-learning-path/current?PageNumber=1&PageSize=20"
  );
  const enrol = cur?.data?.find((p) => p.nameEn && !/E2E/.test(p.nameEn));
  if (!enrol) throw new Error("second path not joined");
  await loginUi(page, "juniorSeated");
  const done: string[] = [];
  for (let i = 0; i < 6; i++) {
    const stats = await get<{ missions?: number }>(
      "/api/junior-dashboard/stats"
    );
    if ((stats?.missions ?? 0) >= 5) break;
    const ms = await get<{
      data?: { id: number; status: number; nameEn?: string }[];
    }>(`/api/junior-learning-path/current/mission?Id=${enrol.id}`);
    const next = ms?.data?.find((m) => m.status === 2);
    if (!next) break;
    await page.goto(`/junior/paths/${enrol.id}/current/${next.id}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await dismissTour(page);
    await page.getByRole("tab", { name: "Submission" }).click();
    await page
      .getByRole("textbox", { name: "Submission Link" })
      .fill(`${LINK}-${next.id}`);
    await page.getByRole("button", { name: "Submit Mission" }).click();
    const ok = await page
      .waitForURL(/modal=MissionCompleted/, { timeout: 20_000 })
      .then(
        () => true,
        () => false
      );
    done.push(
      `${next.id}:${ok ? "ok" : "FAILED " + (await nextToast(page, 2000))}`
    );
  }
  const stats = await get<{
    missions?: number;
    totalXp?: number;
    myPoints?: number;
  }>("/api/junior-dashboard/stats");
  await check(
    P,
    {
      id: "P6-MIS-five",
      title: "Junior completes missions of a real path one after another",
      expected: "each submit opens the completed modal; stats reach 5 missions",
      actual: `submitted ${done.join(", ")} | stats ${JSON.stringify(stats)}`,
      pass: (stats?.missions ?? 0) >= 5 && done.every((d) => d.endsWith("ok")),
    },
    page
  );
});
