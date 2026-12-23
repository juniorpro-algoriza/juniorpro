import { test } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 4 (part 2): contributor actions after subscribing.
const P = "phase4";
test.describe.configure({ mode: "serial", timeout: 400_000 });

const cToken = async () =>
  (await apiLogin(
    account("contributor").email,
    account("contributor").password
  ))!;
async function juniors() {
  const r = await api<{
    data?: {
      id: number;
      name: string;
      isJoinedToCurrentPackage?: boolean;
      points?: number;
    }[];
  }>(await cToken(), "GET", "/api/Enabler/juniors?PageIndex=1&PageSize=20");
  return r.json?.data ?? [];
}

test("give a seat to E2E Junior-Seated", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/juniors");
  await page.waitForLoadState("networkidle").catch(() => {});
  const card = page
    .locator("div")
    .filter({ hasText: "E2E Junior-Seated" })
    .filter({
      has: page.getByRole("button", {
        name: /Assign to a Package|Unassign|Assigned/,
      }),
    })
    .last();
  const btn = card.getByRole("button", { name: /Assign to a Package/ });
  const enabled = await btn.isEnabled().catch(() => false);
  if (enabled) await btn.click();
  const confirm = page
    .getByRole("dialog")
    .getByRole("button", { name: /Assign|Confirm|Yes/ });
  if (
    await confirm
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false)
  )
    await confirm.first().click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const j = (await juniors()).find((x) => x.name === "E2E Junior-Seated");
  await check(
    P,
    {
      id: "P4-SEAT-assign",
      title: "Contributor gives a seat to a junior",
      expected:
        "button enabled after subscribing; junior joined to the package",
      actual: `button enabled: ${enabled} | toast: "${toast}" | API isJoinedToCurrentPackage: ${j?.isJoinedToCurrentPackage}`,
      pass: enabled && j?.isJoinedToCurrentPackage === true,
    },
    page
  );
});

test("invite a junior by email", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/dashboard");
  await page
    .getByPlaceholder(/Junior's email address/)
    .fill("e2e.invite.1223@example.com");
  await page.getByRole("button", { name: "Invite" }).click();
  const toast = await nextToast(page, 15_000);
  await check(
    P,
    {
      id: "P4-INVITE",
      title: "Contributor invites a junior by email",
      expected: "success toast",
      actual: `toast: "${toast}"`,
      pass: /sent|invit/i.test(toast) && !/fail|error/i.test(toast),
    },
    page
  );
});

test("add a junior with an email that already exists", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/juniors?modal=AddJuniors");
  await page.getByRole("tab", { name: "Add Junior" }).click();
  await page.getByPlaceholder("e.g. Ali Ahmed").fill("E2E Duplicate");
  await page
    .getByPlaceholder("e.g. ali.ahmed@example.com")
    .fill(account("juniorSeated").email);
  await page
    .getByPlaceholder("Enter password")
    .fill(account("juniorSeated").password);
  await page.getByRole("button", { name: "Gender" }).click();
  await page.getByRole("option", { name: "Male", exact: true }).click();
  await page.getByText("Select date").click();
  await page.getByRole("gridcell", { name: "15" }).first().click();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await page.getByRole("button", { name: "Create Junior Profile" }).click();
  const toast = await nextToast(page, 15_000);
  await check(
    P,
    {
      id: "P4-ADD-DUPLICATE",
      title: "Add junior with an existing email (E2E-003)",
      expected: '"Email already exists"',
      actual: `toast: "${toast}" | page errors: ${errors.join(" | ") || "none"}`,
      pass: /already exists/i.test(toast),
    },
    page
  );
});

test("give points with a zero balance", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/dashboard");
  await page.getByRole("button", { name: /Choose a junior/ }).click();
  await page
    .getByRole("option", { name: /E2E Junior-Seated/ })
    .first()
    .click();
  await page.getByPlaceholder(/Enter points/).fill("5");
  await page.getByRole("button", { name: /Assign Points/ }).click();
  const toast = await nextToast(page, 15_000);
  const j = (await juniors()).find((x) => x.name === "E2E Junior-Seated");
  await check(
    P,
    {
      id: "P4-POINTS-zero-balance",
      title: "Contributor gives 5 points with a balance of 0",
      expected:
        "clear message that the balance is too low; junior points unchanged",
      actual: `toast: "${toast}" | junior points: ${j?.points}`,
      pass: toast.length > 0 && !/^\{/.test(toast) && (j?.points ?? 0) === 0,
    },
    page
  );
});

test("plan buttons: cheaper plans", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/subscription?period=month");
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  const cards = await page.locator("h3").allInnerTexts();
  const txt = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  await check(
    P,
    {
      id: "P4-DOWNGRADE-LABEL",
      title:
        "Button on cheaper plans (Free 0 SAR, E2E 1 SAR) while on Starter 10 SAR",
      expected:
        'not "Upgrade" for a cheaper plan (downgrade rules are a product decision)',
      actual: `${cards.join(", ")} | ${txt.match(/Free Plan.{0,80}/)?.[0] ?? ""}`,
      pass: false,
    },
    page
  );
  void pathOf;
});
