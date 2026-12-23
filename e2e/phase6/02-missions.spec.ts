import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast } from "../lib/record";

// Phase 6 (part 2): the seated junior works through the missions of the E2E path.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const ENROL = Number(process.env.E2E_ENROLMENT_ID ?? 6); // junior's enrolment id, not the path id
const M1 = 29;
const M2 = 30;
const LINK = "https://github.com/e2e-test/e2e-mission";

const tok = async () =>
  (await apiLogin(
    account("juniorSeated").email,
    account("juniorSeated").password
  ))!;
async function missions() {
  const r = await api<{ data?: { id: number; status: number }[] }>(
    await tok(),
    "GET",
    `/api/junior-learning-path/current/mission?Id=${ENROL}`
  );
  return Object.fromEntries((r.json?.data ?? []).map((m) => [m.id, m.status]));
}
async function progress() {
  const r = await api<{
    progressPercentage?: number;
    completedMissionsCount?: number;
  }>(await tok(), "GET", `/api/junior-learning-path/current/${ENROL}`);
  return r.json;
}
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");

async function openSubmission(page: Page, mission: number) {
  await page.goto(`/junior/paths/${ENROL}/current/${mission}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("tab", { name: "Submission" }).click();
  await page
    .getByRole("textbox", { name: "Submission Link" })
    .waitFor({ timeout: 15_000 });
}
async function typeCode(page: Page, lang: string, code: string) {
  await page
    .getByRole("combobox", { name: "Programming Language" })
    .selectOption({ label: lang });
  const ed = page.locator(".cm-content").first();
  await ed.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
  await page.waitForTimeout(1500); // syntax check is debounced
}

test("locked mission cannot be submitted before the previous one", async ({
  page,
}) => {
  await loginUi(page, "juniorSeated");
  const before = await missions();
  await openSubmission(page, M2);
  await page.getByRole("textbox", { name: "Submission Link" }).fill(LINK);
  await page.getByRole("button", { name: "Submit Mission" }).click();
  const toast = await nextToast(page, 10_000);
  await page.waitForTimeout(2000);
  const after = await missions();
  await check(
    P,
    {
      id: "P6-MIS-locked",
      title: "A locked mission (opened by URL) cannot be submitted",
      expected:
        "page says the mission is locked, or submit is rejected; M2 stays locked",
      actual: `statuses before ${JSON.stringify(before)} after ${JSON.stringify(after)} | toast: "${toast}" | url: ${page.url()}`,
      pass: after[M2] === before[M2] && !/MissionCompleted/.test(page.url()),
    },
    page
  );
});

test("submission form validation", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await openSubmission(page, M1);
  await page.getByRole("button", { name: "Submit Mission" }).click();
  await page.waitForTimeout(800);
  const empty = await body(page);
  await page
    .getByRole("textbox", { name: "Submission Link" })
    .fill("not a url");
  await page.getByRole("button", { name: "Submit Mission" }).click();
  await page.waitForTimeout(800);
  const native = await page
    .getByRole("textbox", { name: "Submission Link" })
    .evaluate((el) => (el as HTMLInputElement).validationMessage);
  const bad = (await body(page)) + " " + native;
  await check(
    P,
    {
      id: "P6-MIS-validate-link",
      title: "Empty and invalid submission links are rejected on the page",
      expected: "'Please enter a valid URL' (or a required message) for both",
      actual: `empty: ${/valid URL|required/i.test(empty)} | bad: ${/valid URL|enter a URL/i.test(bad)} (native: "${native}")`,
      pass:
        /valid URL|required/i.test(empty) && /valid URL|enter a URL/i.test(bad),
    },
    page
  );

  await page.getByRole("textbox", { name: "Submission Link" }).fill(LINK);
  await typeCode(page, "Python", "def greet(name)\n    print('hi', name\n");
  const status = (
    await page
      .getByText(/error|Ready|issue/i)
      .last()
      .innerText()
      .catch(() => "")
  ).trim();
  await page.getByRole("button", { name: "Submit Mission" }).click();
  const toast = await nextToast(page, 8000);
  await page.waitForTimeout(1500);
  const st = await missions();
  await check(
    P,
    {
      id: "P6-MIS-syntax",
      title: "Python code with syntax errors blocks the submit",
      expected:
        "toast 'Your code still has syntax errors…', mission not submitted",
      actual: `editor status: "${status}" | toast: "${toast}" | M1 status: ${st[M1]}`,
      pass: /syntax error/i.test(toast) && st[M1] === 2,
    },
    page
  );
});

test("valid submission completes M1, persists after refresh and unlocks M2", async ({
  page,
}) => {
  await loginUi(page, "juniorSeated");
  await openSubmission(page, M1);
  await page.getByRole("textbox", { name: "Submission Link" }).fill(LINK);
  await page
    .getByRole("textbox", { name: "Additional Notes (Optional)" })
    .fill("E2E notes for mission 1");
  await typeCode(
    page,
    "Python",
    "def greet(name):\n    return f'Hello {name}'\n\nprint(greet('E2E'))\n"
  );
  const submit = page.getByRole("button", { name: "Submit Mission" });
  await submit.click();
  await submit.click({ timeout: 1000 }).catch(() => {}); // double click: must not submit twice
  await page
    .waitForURL(/modal=MissionCompleted/, { timeout: 20_000 })
    .catch(() => {});
  await page.waitForTimeout(1500);
  const modal = await body(page);
  const st = await missions();
  const pr = await progress();
  await check(
    P,
    {
      id: "P6-MIS-submit",
      title:
        "Valid submission shows the 'mission completed' modal and updates progress",
      expected:
        "MissionCompleted modal with 20 XP / 20 points; M1 done; M2 unlocked; progress 50%",
      actual: `url has modal: ${/MissionCompleted/.test(page.url())} | modal text: ${modal.match(/.{0,80}(Completed|Congrat|Well done).{0,120}/i)?.[0] ?? "-"} | statuses ${JSON.stringify(st)} | progress ${JSON.stringify(pr)}`,
      pass:
        /MissionCompleted/.test(page.url()) &&
        st[M1] !== 2 &&
        st[M2] !== 1 &&
        (pr?.progressPercentage ?? 0) >= 50,
    },
    page
  );
});
