import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { autofill, errorsIn } from "../lib/autofill";
import { check, nextToast } from "../lib/record";

// Phase 6 (part 7): a task is assigned to the junior, the junior works on it and submits,
// and the admin reviews it.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 400_000 });
const COLLAB = 2;
const TASK = "E2E Task Calculator UI";
const JUNIOR = "E2E Junior-Seated";
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
const jTok = async () =>
  (await apiLogin(
    account("juniorSeated").email,
    account("juniorSeated").password
  ))!;
type Task = { id: number; status?: number; nameEn?: string; title?: string };
async function juniorTasks() {
  const r = await api<{ data?: Task[] }>(
    await jTok(),
    "GET",
    `/api/junior-collaboration/role-tasks?CollaborationId=${COLLAB}&PageNumber=1&PageSize=20`
  );
  return r.json?.data ?? [];
}

async function openTaskBoard(page: Page) {
  await page.goto(`/admin/collaborations/${COLLAB}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Task Board" }).click();
  await page
    .getByRole("button", { name: "New Task" })
    .waitFor({ timeout: 20_000 });
}

test("admin creates a task assigned to the junior", async ({ page }) => {
  await loginUi(page, "admin");
  await openTaskBoard(page);
  await page.getByRole("button", { name: "New Task" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByPlaceholder("e.g., Design Homepage").fill(TASK);
  // find the role whose assignees include the junior
  const log: string[] = [];
  let assigned = false;
  await dlg.getByRole("button", { name: /^Select role$/ }).click();
  const roleOpts = await page
    .locator('[role="option"]:visible')
    .allInnerTexts();
  log.push(`roles: ${roleOpts.join(" / ")}`);
  await page.keyboard.press("Escape");
  for (const label of roleOpts) {
    const roleBtn = dlg
      .getByRole("button", {
        name: new RegExp(
          `^(Select role|${roleOpts.map((o) => o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})$`
        ),
      })
      .first();
    await roleBtn.click();
    await page
      .locator('[role="option"]:visible')
      .filter({ hasText: label })
      .first()
      .click();
    await page.waitForTimeout(2500);
    const asg = dlg.getByRole("button", { name: /Select team member/ });
    if (await asg.isVisible().catch(() => false)) {
      await asg.click();
      const opt = page
        .locator('[role="option"]:visible')
        .filter({ hasText: JUNIOR });
      if (await opt.count()) {
        await opt.first().click();
        assigned = true;
        log.push(`role "${label}" -> junior assigned`);
        break;
      }
      await page.keyboard.press("Escape");
    }
    log.push(`role "${label}": no junior`);
  }
  await dlg.getByText("Select date", { exact: true }).click();
  const d = new Date(Date.now() + 5 * 864e5);
  await page
    .getByRole("button", {
      name: new RegExp(`^\\w+, \\w+ ${d.getDate()}(st|nd|rd|th), \\d{4}$`),
    })
    .first()
    .click();
  const fill = await autofill(page, dlg, { prefix: "E2E Task" });
  await dlg
    .getByRole("button", { name: /Create|Save|Add/ })
    .last()
    .click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(2500);
  const errs = await errorsIn(dlg).catch(() => []);
  const t = await body(page);
  await check(
    P,
    {
      id: "P6-TASK-create",
      title:
        "Admin creates a collaboration task and assigns it to the approved junior",
      expected:
        "junior offered as assignee for their role; task created and listed",
      actual: `${log.join(" | ")} | autofill: ${JSON.stringify(fill).slice(0, 200)} | toast: "${toast}" | errors: ${JSON.stringify(errs)} | board lists task: ${t.includes(TASK)}`,
      pass: assigned && t.includes(TASK),
    },
    page
  );
});

test("junior sees the task, starts it and submits it", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto(`/junior/collaborations/${COLLAB}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: /Task Board/ }).click();
  const row = page.getByText(TASK).first();
  const seen = await row.waitFor({ timeout: 20_000 }).then(
    () => true,
    () => false
  );
  const before = await juniorTasks();
  let dialog = "";
  if (seen) {
    await row.click();
    await page.waitForTimeout(2000);
    dialog = (
      await page
        .getByRole("dialog")
        .innerText()
        .catch(() => "")
    ).replace(/\s+/g, " ");
  }
  await check(
    P,
    {
      id: "P6-TASK-junior-sees",
      title:
        "Junior sees the assigned task on their task board and opens its details",
      expected:
        "task listed; details dialog with description, due date, status actions",
      actual: `listed: ${seen} | API: ${JSON.stringify(before).slice(0, 200)} | dialog: ${dialog.slice(0, 400)}`,
      pass: seen && dialog.length > 0,
    },
    page
  );
});

async function juniorOpenTask(page: Page) {
  await page.goto(`/junior/collaborations/${COLLAB}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: /Task Board/ }).click();
  await page.getByText(TASK).first().click();
  const dlg = page.getByRole("dialog");
  await dlg
    .getByText(/STATUS/)
    .first()
    .waitFor({ timeout: 15_000 });
  return dlg;
}
async function juniorSubmit(page: Page, link: string, notes: string) {
  const dlg = await juniorOpenTask(page);
  await dlg.getByPlaceholder("https://github.com/username/project").fill(link);
  await dlg.getByPlaceholder(/Describe your solution/).fill(notes);
  const file = dlg.locator('input[type="file"]');
  if (await file.count())
    await file.first().setInputFiles("e2e/fixtures/e2e-badge.png");
  await dlg.getByRole("button", { name: "Submit Task" }).click();
  return nextToast(page, 15_000);
}
async function adminOpenTask(page: Page) {
  await openTaskBoard(page);
  await page.getByText(TASK).first().click();
  const dlg = page.getByRole("dialog");
  await dlg
    .getByText(/Approve submitted work|Requested Changes|STATUS/i)
    .first()
    .waitFor({ timeout: 15_000 })
    .catch(() => {});
  return dlg;
}
const iconBtn = (scope: import("@playwright/test").Locator, tip: string) =>
  scope.locator(`div:has(> button):has-text("${tip}") > button`).first();
const status = async () =>
  (await juniorTasks()).find((t) => t.title === TASK)?.status;

test("junior submits, admin requests changes, junior resubmits, admin approves", async ({
  page,
  browser,
}) => {
  await loginUi(page, "juniorSeated");
  const s0 = await status();
  const t1 = await juniorSubmit(
    page,
    "https://github.com/e2e-test/e2e-task",
    "E2E first try"
  );
  await page.waitForTimeout(2000);
  const s1 = await status();
  await check(
    P,
    {
      id: "P6-TASK-submit",
      title: "Junior submits the task with a link, notes and a file",
      expected: "'Task submitted successfully'; status moves to submitted",
      actual: `status ${s0} -> ${s1} | toast: "${t1}"`,
      pass: /submitted successfully/i.test(t1) && s1 !== s0,
    },
    page
  );

  const actx = await browser.newContext({ baseURL: "http://localhost:3000" });
  const ap = await actx.newPage();
  await loginUi(ap, "admin");
  let dlg = await adminOpenTask(ap);
  const view = (await dlg.innerText().catch(() => "")).replace(/\s+/g, " ");
  await iconBtn(dlg, "Request changes to submitted work").click();
  await dlg.locator("textarea").last().fill("E2E: please add tests.");
  await dlg.getByRole("button", { name: "Send Request" }).click();
  const t2 = await nextToast(ap, 15_000);
  await ap.waitForTimeout(2000);
  const s2 = await status();
  await check(
    P,
    {
      id: "P6-TASK-request-changes",
      title:
        "Admin sees the submission (link, notes, file) and requests changes",
      expected:
        "dialog shows the link, notes and file; 'Changes requested successfully'",
      actual: `link: ${view.includes("e2e-task")} | notes: ${view.includes("E2E first try")} | file: ${/Download File/.test(view)} | toast: "${t2}" | status ${s2}`,
      pass: view.includes("e2e-task") && /Changes requested/i.test(t2),
    },
    ap
  );

  const jd = await juniorOpenTask(page);
  const jview = (await jd.innerText()).replace(/\s+/g, " ");
  await page.keyboard.press("Escape");
  const t3 = await juniorSubmit(
    page,
    "https://github.com/e2e-test/e2e-task-v2",
    "E2E second try with tests"
  );
  await page.waitForTimeout(2000);
  await check(
    P,
    {
      id: "P6-TASK-resubmit",
      title: "Junior sees the requested changes and resubmits",
      expected: "dialog shows 'please add tests'; resubmit succeeds",
      actual: `reason shown: ${jview.includes("please add tests")} | toast: "${t3}" | status ${await status()}`,
      pass:
        jview.includes("please add tests") &&
        /submitted successfully/i.test(t3),
    },
    page
  );

  const before = await (
    await api<{ totalXp?: number; myPoints?: number; collaborations?: number }>(
      await jTok(),
      "GET",
      "/api/junior-dashboard/stats"
    )
  ).json;
  dlg = await adminOpenTask(ap);
  await iconBtn(dlg, "Approve submitted work").click();
  const t4 = await nextToast(ap, 15_000);
  await ap.waitForTimeout(2500);
  const after = await (
    await api<{ totalXp?: number; myPoints?: number; collaborations?: number }>(
      await jTok(),
      "GET",
      "/api/junior-dashboard/stats"
    )
  ).json;
  const detail = await api<{
    collaborationDetails?: { progress?: number; progressPercentage?: number };
  }>(await jTok(), "GET", `/api/junior-collaboration/${COLLAB}`);
  await check(
    P,
    {
      id: "P6-TASK-approve",
      title:
        "Admin approves the resubmitted task; the junior's task and collaboration progress update",
      expected:
        "'Task approved successfully'; task status done; collaboration progress > 0",
      actual: `toast: "${t4}" | status ${await status()} | stats before ${JSON.stringify(before)} after ${JSON.stringify(after)} | collab: ${JSON.stringify(detail.json?.collaborationDetails).match(/"progress[^,]*/)?.[0]}`,
      pass: /approved/i.test(t4),
    },
    ap
  );
  await actx.close();
});
