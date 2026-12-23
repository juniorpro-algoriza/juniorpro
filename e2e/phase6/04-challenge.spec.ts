import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 6 (part 4): challenges for the seated and the unseated junior.
const P = "phase6";
test.describe.configure({ mode: "serial", timeout: 300_000 });
const CH = 2; // E2E challenge: registration until 2026-12-24 08:00, starts 2026-12-25

type Role = "juniorSeated" | "juniorUnseated";
const tok = async (r: Role) =>
  (await apiLogin(account(r).email, account(r).password))!;
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
async function joined(r: Role) {
  const x = await api<{ data?: { id: number; isJoined?: boolean }[] }>(
    await tok(r),
    "GET",
    "/api/junior-challenge?PageNumber=1&PageSize=20"
  );
  return x.json?.data?.find((c) => c.id === CH)?.isJoined;
}

test("challenge list shows the challenges the API returns", async ({
  page,
}) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/challenges");
  const t0 = Date.now();
  const ok = await page
    .getByRole("tab", { name: /All Challenges \([1-9]/ })
    .waitFor({ timeout: 45_000 })
    .then(
      () => true,
      () => false
    );
  const ms = Date.now() - t0;
  const tab = await page
    .getByRole("tab", { name: /All Challenges/ })
    .innerText()
    .catch(() => "");
  await check(
    P,
    {
      id: "P6-CH-list",
      title: "Challenge list shows the 2 challenges returned by the API",
      expected: "All Challenges (2) within a few seconds",
      actual: `tab: "${tab.trim()}" after ${ms} ms | cards: ${(await body(page)).match(/E2E Challenge[^|]{0,60}|Python AI Game Master[^|]{0,40}/g)?.join(" / ")}`,
      pass: ok && ms < 10_000,
    },
    page
  );
});

async function openListClientSide(page: Page) {
  // A hard load of /junior/challenges loses the list (E2E-015); go there from the dashboard.
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  await page.locator('a[href="/junior/challenges"]:visible').first().click();
  await page
    .getByRole("tab", { name: /All Challenges \([1-9]/ })
    .waitFor({ timeout: 30_000 })
    .catch(() => {});
}

async function tryJoin(page: Page, r: Role) {
  await loginUi(page, r);
  await openListClientSide(page);
  const card = page
    .locator("a, div.block")
    .filter({ hasText: "E2E Challenge Build a Calculator App" })
    .last();
  const cardText = (await card.innerText().catch(() => "")).replace(
    /\s+/g,
    " "
  );
  const joinable = /Join Challenge/.test(cardText);
  let toast = "";
  if (joinable) {
    await card.click();
    const dlg = page.getByRole("dialog");
    await dlg.waitFor({ timeout: 10_000 }).catch(() => {});
    await dlg
      .getByRole("button", { name: /Join/i })
      .last()
      .click()
      .catch(() => {});
    toast = await nextToast(page, 15_000);
  }
  await page.waitForTimeout(2500);
  return {
    card: cardText.slice(-80),
    joinable,
    toast,
    isJoined: await joined(r),
    url: pathOf(page),
  };
}

test("unseated junior tries to join a challenge", async ({ page }) => {
  const r = await tryJoin(page, "juniorUnseated");
  await check(
    P,
    {
      id: "P6-CH-join-unseated",
      title:
        "A junior without a seat cannot join a challenge (Challenges is a plan feature)",
      expected: "join blocked with a message about the plan / seat",
      actual: `card: "${r.card}" | toast: "${r.toast}" | API isJoined: ${r.isJoined}`,
      pass: r.isJoined !== true,
    },
    page
  );
});

test("seated junior joins the challenge and sees the submission state", async ({
  page,
}) => {
  const r = await tryJoin(page, "juniorSeated");
  await check(
    P,
    {
      id: "P6-CH-join-seated",
      title:
        "A seated junior with 5 missions joins an open challenge from the list",
      expected: "card says Join Challenge; modal; success toast; isJoined true",
      actual: `card: "${r.card}" | toast: "${r.toast}" | API isJoined: ${r.isJoined}`,
      pass: r.isJoined === true,
    },
    page
  );

  await page.goto(`/junior/challenges/${CH}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
  const tabs = await page.getByRole("tab").allInnerTexts();
  const sub = page.getByRole("tab", { name: /Submission|Submit/i });
  if (
    await sub
      .first()
      .isVisible()
      .catch(() => false)
  )
    await sub.first().click();
  await page.waitForTimeout(1500);
  const link = page.getByRole("textbox").first();
  const formShown = await link.isVisible().catch(() => false);
  let toast = "";
  if (formShown) {
    await link.fill("https://github.com/e2e-test/e2e-challenge");
    await page
      .getByRole("button", { name: /Submit/i })
      .last()
      .click()
      .catch(() => {});
    toast = await nextToast(page, 15_000);
  }
  const t = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  await check(
    P,
    {
      id: "P6-CH-submit-before-start",
      title:
        "Before the challenge starts (2026-12-25) the junior is told when they can submit",
      expected:
        "no submit form, or a clear 'starts on ...' message / rejection",
      actual: `tabs: ${tabs.join("/")} | form shown: ${formShown} | toast: "${toast}" | page: ${t.match(/(Submi|Start).{0,160}/)?.[0]}`,
      pass: !formShown || !/success/i.test(toast),
    },
    page
  );
});
