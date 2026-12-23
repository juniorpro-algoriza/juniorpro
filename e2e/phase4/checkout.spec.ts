import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";
import { account, OUTPUT_DIR } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, pathOf } from "../lib/record";

// Phase 4: contributor checkout with Stripe test mode.
// Order: cancel on Stripe → declined card → successful payment.
const P = "phase4";
test.describe.configure({ mode: "serial", timeout: 400_000 });

// The backend sends Stripe back to https://www.dev.sawiha.com (does not resolve,
// bug E2E-018). Redirect that host to the local app so the return flow can be tested.
test.beforeEach(async ({ context }) => {
  await context.route(/^https:\/\/(www\.)?dev\.sawiha\.com\//, (route) => {
    const u = new URL(route.request().url());
    return route.fulfill({
      status: 302,
      headers: { location: `http://localhost:3000${u.pathname}${u.search}` },
    });
  });
});

const contributorToken = async () =>
  (await apiLogin(
    account("contributor").email,
    account("contributor").password
  ))!;

async function currentSub() {
  const r = await api<{
    data?: {
      id?: number;
      packageId?: number;
      status?: number;
      packageNameEn?: string;
      endDate?: string;
    };
  }>(
    await contributorToken(),
    "GET",
    "/api/Enabler-package/current-subscription"
  );
  return {
    status: r.status,
    data: r.json?.data ?? null,
    raw: JSON.stringify(r.json).slice(0, 300),
  };
}

async function startCheckout(
  page: Page,
  planName: string,
  period: "month" | "year" = "month"
) {
  await page.goto(`/contributor/subscription?period=${period}`);
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  const card = page
    .locator("div")
    .filter({ has: page.getByRole("heading", { name: planName, exact: true }) })
    .filter({ has: page.getByRole("button", { name: /Subscribe|Upgrade/ }) })
    .last();
  const btn = card.getByRole("button", { name: /Subscribe|Upgrade/ }).first();
  const label = (await btn.innerText()).trim();
  await btn.click();
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 45_000 });
  return label;
}

// Stripe Checkout renders its form inside iframes: find each field in any frame.
async function stripeField(page: Page, placeholder: RegExp, timeout = 30_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const f of page.frames()) {
      const loc = f.getByPlaceholder(placeholder);
      if (await loc.count().catch(() => 0)) {
        if (
          await loc
            .first()
            .isVisible()
            .catch(() => false)
        )
          return loc.first();
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error(`Stripe field ${placeholder} not found`);
}

async function stripeButton(page: Page, name: RegExp) {
  for (const f of page.frames()) {
    const b = f.getByRole("button", { name });
    if (await b.count().catch(() => 0)) {
      for (let i = 0; i < (await b.count()); i++)
        if (
          await b
            .nth(i)
            .isVisible()
            .catch(() => false)
        )
          return b.nth(i);
    }
  }
  throw new Error(`Stripe button ${name} not found`);
}

async function payOnStripe(page: Page, cardNumber: string) {
  const email = await stripeField(page, /you@example\.com|Email/i);
  if (!(await email.inputValue()))
    await email.fill(account("contributor").email);
  await (await stripeField(page, /Card number|1234 1234/i)).fill(cardNumber);
  await (await stripeField(page, /MM \/ YY/)).fill("12 / 34");
  await (await stripeField(page, /Security code|CVC/i)).fill("123");
  const name = await stripeField(
    page,
    /First and last name|Name on card/i,
    3000
  ).catch(() => null);
  if (name) await name.fill("E2E Contributor");
  await (await stripeButton(page, /^(Pay|Subscribe)$/)).click();
}

async function resultText(page: Page, timeoutMs = 60_000) {
  const dlg = page.getByRole("dialog");
  const end = Date.now() + timeoutMs;
  let text = "";
  while (Date.now() < end) {
    text = (
      (await dlg
        .first()
        .innerText()
        .catch(() => "")) || ""
    )
      .replace(/\s+/g, " ")
      .trim();
    if (text && !/Checking your payment/i.test(text)) return text;
    await page.waitForTimeout(1000);
  }
  return text || "(no dialog)";
}

test("cancel on Stripe (Back) shows 'not completed'", async ({ page }) => {
  const before = await currentSub();
  test.skip(
    before.status === 200 && !!before.data,
    "contributor already has a plan"
  );
  await loginUi(page, "contributor");
  const label = await startCheckout(page, "Starter Plan");
  const back = page
    .locator(
      'a[data-testid="business-link"], a[href*="cancel"], a:has-text("Back")'
    )
    .first();
  await back.click({ timeout: 20_000 });
  await page.waitForURL((u) => u.hostname === "localhost", { timeout: 45_000 });
  const text = await resultText(page);
  await check(
    P,
    {
      id: "P4-CANCEL",
      title: "Contributor presses Back on Stripe",
      expected: `"The payment wasn't completed"; URL without modal/sessionId`,
      actual: `button "${label}" | result: ${text.slice(0, 200)} | at ${pathOf(page)}`,
      pass:
        /wasn.t completed/i.test(text) &&
        !/sessionId|modal=/.test(pathOf(page)),
    },
    page
  );
});

test("declined card stays on Stripe with an error", async ({ page }) => {
  const before = await currentSub();
  test.skip(
    before.status === 200 && !!before.data,
    "contributor already has a plan"
  );
  await loginUi(page, "contributor");
  await startCheckout(page, "Starter Plan");
  await payOnStripe(page, "4000 0000 0000 0002");
  let seen = false;
  for (let i = 0; i < 40 && !seen; i++) {
    for (const f of page.frames()) {
      if (
        await f
          .getByText(/declined/i)
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        seen = true;
        break;
      }
    }
    if (!seen) await page.waitForTimeout(750);
  }
  await check(
    P,
    {
      id: "P4-DECLINED",
      title: "Declined test card",
      expected: "Stripe shows 'Your card was declined', stays on Stripe",
      actual: `declined message: ${seen} | host ${new URL(page.url()).hostname}`,
      pass: seen && /stripe\.com/.test(page.url()),
    },
    page
  );

  // Same session: pay with a good card.
  await (
    await stripeField(page, /Card number|1234 1234/i)
  ).fill("4242 4242 4242 4242");
  await (await stripeButton(page, /^(Pay|Subscribe)$/)).click();
  await page.waitForURL((u) => u.hostname === "localhost", { timeout: 90_000 });
  const text = await resultText(page, 90_000);
  const after = await currentSub();
  fs.mkdirSync(path.join(OUTPUT_DIR, P), { recursive: true });
  fs.writeFileSync(
    path.join(OUTPUT_DIR, P, "subscription.json"),
    JSON.stringify(after, null, 2)
  );
  await check(
    P,
    {
      id: "P4-PAY-SUCCESS",
      title: "Pay Starter Plan (10 SAR) with 4242 card",
      expected: `result "Your plan is active" (or "Payment received"); API shows the new plan`,
      actual: `result: ${text.slice(0, 220)} | at ${pathOf(page)} | API: ${after.raw}`,
      pass:
        /active|received/i.test(text) && after.status === 200 && !!after.data,
    },
    page
  );

  await page.reload();
  await page.waitForTimeout(3000);
  const dlgAfterReload = await page
    .getByRole("dialog")
    .isVisible()
    .catch(() => false);
  await check(
    P,
    {
      id: "P4-REFRESH",
      title: "Refresh after the payment result",
      expected: "no second check / no result dialog",
      actual: `dialog visible after reload: ${dlgAfterReload} | at ${pathOf(page)}`,
      pass: !dlgAfterReload,
    },
    page
  );
});

test("plan page and dashboard after subscribing", async ({ page }) => {
  await loginUi(page, "contributor");
  await page.goto("/contributor/subscription");
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  const buttons = await page
    .getByRole("button", { name: /Current plan|Upgrade|Subscribe/ })
    .allInnerTexts();
  await check(
    P,
    {
      id: "P4-PLAN-BUTTONS",
      title: "Plan buttons after subscribing to Starter monthly",
      expected:
        '"Current plan" on Starter Plan; others "Upgrade" or not allowed',
      actual: buttons.map((b) => b.trim()).join(", "),
      pass: buttons.some((b) => /Current plan/i.test(b)),
    },
    page
  );

  await page.goto("/contributor/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  const txt = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const m = txt.match(/Current Plan.{0,200}/);
  await check(
    P,
    {
      id: "P4-DASHBOARD-PLAN",
      title: "Dashboard shows the current plan",
      expected: "Starter Plan shown, not 'No Active Plan'",
      actual: m?.[0] ?? txt.slice(0, 200),
      pass:
        /Starter/i.test(m?.[0] ?? "") && !/No Active Plan/.test(m?.[0] ?? ""),
    },
    page
  );
});

test("upgrade Starter monthly → Starter yearly", async ({ page }) => {
  const beforeId = (
    await api<{ id?: number }>(
      await contributorToken(),
      "GET",
      "/api/Enabler-package/current-subscription"
    )
  ).json?.id;
  await loginUi(page, "contributor");
  const label = await startCheckout(page, "Starter Plan", "year");
  await payOnStripe(page, "4242 4242 4242 4242");
  await page.waitForURL((u) => u.hostname === "localhost", { timeout: 90_000 });
  const text = await resultText(page, 90_000);
  const r = await api<{
    id?: number;
    nameEn?: string;
    durationType?: number;
    endDate?: string;
  }>(
    await contributorToken(),
    "GET",
    "/api/Enabler-package/current-subscription"
  );
  await check(
    P,
    {
      id: "P4-UPGRADE",
      title: "Upgrade to the yearly plan (100 SAR)",
      expected: `button "Upgrade"; result "Your plan is active"; current plan id changes and durationType 4`,
      actual: `button "${label}" | result: ${text.slice(0, 200)} | before id ${beforeId} → after id ${r.json?.id}, durationType ${r.json?.durationType}, end ${r.json?.endDate}`,
      pass:
        label === "Upgrade" &&
        /active/i.test(text) &&
        r.json?.durationType === 4,
    },
    page
  );
});
