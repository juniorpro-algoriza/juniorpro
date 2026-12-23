import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check } from "../lib/record";

// Phase 6 (part 3): what the junior sees after submitting, finishing the path, and rewards.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const ENROL = Number(process.env.E2E_ENROLMENT_ID ?? 6);
const M1 = 29;
const M2 = 30;
const LINK = "https://github.com/e2e-test/e2e-mission";

const tok = async () =>
  (await apiLogin(
    account("juniorSeated").email,
    account("juniorSeated").password
  ))!;
const get = async <T>(url: string) =>
  (await api<T>(await tok(), "GET", url)).json;
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
type Stats = {
  myPoints?: number;
  totalXp?: number;
  missions?: number;
  badges?: number;
};

test("submitted mission shows the saved work after refresh", async ({
  page,
}) => {
  await loginUi(page, "juniorSeated");
  await page.goto(`/junior/paths/${ENROL}/current/${M1}?tab=3`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Submission" }).click();
  await page
    .getByText("Mission Submitted!")
    .waitFor({ timeout: 15_000 })
    .catch(() => {});
  const t = await body(page);
  await check(
    P,
    {
      id: "P6-MIS-persist",
      title:
        "After refresh the submission shows the saved link, notes and code",
      expected: `'Mission Submitted!' with ${LINK}, the notes and the Python code`,
      actual: `submitted view: ${/Mission Submitted!/.test(t)} | link: ${t.includes(LINK)} | notes: ${/E2E notes for mission 1/.test(t)} | code: ${/greet/.test(t)} | python label: ${/Python/.test(t)}`,
      pass:
        /Mission Submitted!/.test(t) &&
        t.includes(LINK) &&
        /E2E notes for mission 1/.test(t) &&
        /greet/.test(t),
    },
    page
  );
});

test("timeline unlocks the next mission", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto(`/junior/paths/${ENROL}/current`);
  await page.waitForLoadState("networkidle").catch(() => {});
  const m2 = await page.locator(`a[href$="/current/${M2}"]`).count();
  await check(
    P,
    {
      id: "P6-MIS-unlock",
      title: "Timeline shows M2 as startable after M1 is submitted",
      expected: "a link to M2; M1 shown as done",
      actual: `links to M2: ${m2} | page: ${(await body(page)).match(/E2E M1 Full.{0,260}/)?.[0]}`,
      pass: m2 > 0,
    },
    page
  );
});

test("rewards after the first mission", async ({ page }) => {
  const s = await get<Stats>("/api/junior-dashboard/stats");
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await check(
    P,
    {
      id: "P6-REWARD-points",
      title: "Mission points are credited (modal said '+20 Points Earned')",
      expected:
        "myPoints 20 and totalXp 20 after one 20 XP / 20 points mission",
      actual: `stats: ${JSON.stringify(s)}`,
      pass: s?.myPoints === 20 && s?.totalXp === 20,
    },
    page
  );
});

test("finishing the last mission completes the path", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto(`/junior/paths/${ENROL}/current/${M2}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Submission" }).click();
  await page
    .getByRole("textbox", { name: "Submission Link" })
    .fill(LINK + "-2");
  await page.getByRole("button", { name: "Submit Mission" }).click();
  await page
    .waitForURL(/modal=MissionCompleted/, { timeout: 20_000 })
    .catch(() => {});
  await page.waitForTimeout(2000);
  const modalUrl = /MissionCompleted/.test(page.url());
  const pr = await get<{
    progressPercentage?: number;
    completedMissionsCount?: number;
  }>(`/api/junior-learning-path/current/${ENROL}`);
  const dash = await get<unknown>("/api/junior-dashboard/current-path-details");
  const s = await get<Stats>("/api/junior-dashboard/stats");
  await page.goto("/junior/paths");
  await page.waitForLoadState("networkidle").catch(() => {});
  const list = (await body(page)).match(/My Current Path.{0,250}/)?.[0];
  await check(
    P,
    {
      id: "P6-MIS-path-complete",
      title:
        "Last mission completes the path (100%) and the paths page shows it",
      expected: "progress 100%, XP 40, paths page shows the path as completed",
      actual: `modal: ${modalUrl} | progress ${JSON.stringify(pr)} | stats ${JSON.stringify(s)} | dashboard current: ${JSON.stringify(dash).slice(0, 200)} | paths page: ${list}`,
      pass: (pr?.progressPercentage ?? 0) === 100 && s?.totalXp === 40,
    },
    page
  );

  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  const d = await body(page);
  await check(
    P,
    {
      id: "P6-DASH-after-path",
      title: "Dashboard after finishing a path",
      expected:
        "shows 40 XP, 2 missions, and either the finished path or a prompt to join the next one",
      actual: d.slice(d.indexOf("Dashboard"), d.indexOf("Dashboard") + 600),
      pass: /40\s*XP|40 XP/i.test(d),
    },
    page
  );
});
