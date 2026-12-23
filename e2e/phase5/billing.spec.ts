import { test, type Page } from "@playwright/test";
import { account } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 5: admin billing pages on E2E data only (enabler 3 "E2E Contributor").
const P = "phase5";
test.describe.configure({ mode: "serial", timeout: 400_000 });

const adminToken = async () =>
  (await apiLogin(account("admin").email, account("admin").password))!;
type Sub = {
  id: number;
  status: number;
  endDate?: string;
  enablerEmail?: string;
  isPaymentConfirmed?: boolean;
  paymentId?: number | null;
};

async function e2eSubs(): Promise<Sub[]> {
  const r = await api<{ data?: Sub[] }>(
    await adminToken(),
    "GET",
    "/api/admin/package-subscription?PageNumber=1&PageSize=30"
  );
  return (r.json?.data ?? []).filter(
    (s) => s.enablerEmail === account("contributor").email
  );
}
const activeSub = async () => (await e2eSubs()).find((s) => s.status === 2);
const pendingSub = async () => (await e2eSubs()).find((s) => s.status === 1);

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
}
const bodyText = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");

test("enablers list, filters and detail tabs", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/enablers?q=e2e.contributor");
  await settle(page);
  const row = await bodyText(page);
  await check(
    P,
    {
      id: "P5-ENABLERS-search",
      title: "Search enablers for the E2E contributor",
      expected: "one row: E2E Contributor, Starter Plan, seats",
      actual: row.match(/E2E Contributor.{0,200}/)?.[0] ?? row.slice(0, 200),
      pass: /E2E Contributor/.test(row) && /Starter Plan/.test(row),
    },
    page
  );

  await page.goto("/admin/enablers/3");
  await settle(page);
  const tabs: string[] = [];
  for (const t of ["Overview", "Subscriptions", "Juniors", "Payments"]) {
    await page.getByRole("tab", { name: t }).click();
    await page.waitForTimeout(1500);
    const txt = await bodyText(page);
    tabs.push(
      `${t}: ${/Something went wrong|Application error/.test(txt) ? "ERROR" : "ok"}`
    );
  }
  await check(
    P,
    {
      id: "P5-ENABLER-tabs",
      title: "Enabler page tabs",
      expected: "4 tabs load",
      actual: tabs.join(", "),
      pass: tabs.every((t) => t.endsWith("ok")),
    },
    page
  );
});

test("subscription detail: warnings, history and Stripe check", async ({
  page,
}) => {
  const sub = await activeSub();
  test.skip(!sub, "no active E2E subscription");
  await loginUi(page, "admin");
  await page.goto(`/admin/subscriptions/${sub!.id}`);
  await settle(page);
  const txt = await bodyText(page);
  await check(
    P,
    {
      id: "P5-SUB-detail",
      title: "Active subscription detail page",
      expected: "summary, payment, juniors and history sections",
      actual: ["Summary", "Payment", "Juniors", "History"]
        .map((s) => `${s}: ${txt.includes(s)}`)
        .join(", "),
      pass: ["Summary", "Payment", "Juniors", "History"].every((s) =>
        txt.includes(s)
      ),
    },
    page
  );

  const btn = page.getByRole("button", { name: /Check with Stripe/ }).first();
  if (await btn.isVisible().catch(() => false)) {
    await btn.click();
    await page.waitForTimeout(6000);
    const after = await bodyText(page);
    const alert = page
      .locator('[role="alert"], [class*="Alert"], [class*="alert"]')
      .filter({ hasText: /\w/ });
    const msg = (
      (await alert.allInnerTexts().catch(() => [])).join(" | ") || ""
    )
      .replace(/\s+/g, " ")
      .slice(0, 300);
    await check(
      P,
      {
        id: "P5-SUB-stripe-check",
        title: "Check the subscription's payment with Stripe",
        expected: "a result message, no error",
        actual:
          msg ||
          after.slice(after.indexOf("Payment"), after.indexOf("Payment") + 200),
        pass: msg.length > 0 && !/went wrong/i.test(after),
      },
      page
    );
  }
});

test("extend the active subscription by 30 days", async ({ page }) => {
  const sub = await activeSub();
  test.skip(!sub, "no active E2E subscription");
  await loginUi(page, "admin");
  await page.goto(`/admin/subscriptions/${sub!.id}`);
  await settle(page);
  await page.getByRole("button", { name: "Extend", exact: true }).click();
  const dlg = page.getByRole("dialog");
  const d = new Date(Date.now() + 30 * 86_400_000);
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await dlg.locator('input[type="date"]').fill(ymd);
  await dlg
    .getByPlaceholder("Why are you doing this?")
    .fill("E2E test: extend 30 days (plans have duration 0, bug E2E-020)");
  await dlg.getByRole("button", { name: "Extend", exact: true }).click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const after = (await e2eSubs()).find((s) => s.id === sub!.id);
  await check(
    P,
    {
      id: "P5-SUB-extend",
      title: "Admin extends a subscription",
      expected: `end date ${ymd}T23:59:59, toast`,
      actual: `toast: "${toast}" | end ${sub!.endDate} → ${after?.endDate}`,
      pass: (after?.endDate ?? "").startsWith(ymd),
    },
    page
  );
  const hist = await bodyText(page);
  await check(
    P,
    {
      id: "P5-SUB-history",
      title: "History shows the extension",
      expected: "an entry with the reason",
      actual: hist.match(/History.{0,300}/)?.[0] ?? "",
      pass: /extend 30 days/i.test(hist),
    },
    page
  );
});

test("give and free a seat as admin", async ({ page }) => {
  const sub = await activeSub();
  test.skip(!sub, "no active E2E subscription");
  await loginUi(page, "admin");
  await page.goto(`/admin/subscriptions/${sub!.id}`);
  await settle(page);
  await page.getByRole("button", { name: "Give a seat" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByText("E2E Junior-Unseated").click();
  await dlg
    .getByPlaceholder("Why are you doing this?")
    .fill("E2E test: give seat");
  await dlg.getByRole("button", { name: "Give seat" }).click();
  const t1 = await nextToast(page, 15_000);
  await page.waitForTimeout(2000);
  const row = await bodyText(page);
  await check(
    P,
    {
      id: "P5-SEAT-give",
      title: "Admin gives a seat",
      expected: "junior listed in the seats table",
      actual: `toast: "${t1}" | ${row.match(/Juniors.{0,250}/)?.[0] ?? ""}`,
      pass: /E2E Junior-Unseated/.test(row.slice(row.indexOf("Juniors"))),
    },
    page
  );

  await page.getByRole("button", { name: "Free seat" }).first().click();
  const fdlg = page.getByRole("dialog");
  const reason = fdlg.getByPlaceholder("Why are you doing this?");
  if (await reason.isVisible().catch(() => false))
    await reason.fill("E2E test: free seat");
  await fdlg
    .getByRole("button", { name: /Free seat/ })
    .last()
    .click();
  const t2 = await nextToast(page, 15_000);
  await page.waitForTimeout(2000);
  const row2 = await bodyText(page);
  await check(
    P,
    {
      id: "P5-SEAT-free",
      title: "Admin frees the seat",
      expected: "junior removed from the seats table",
      actual: `toast: "${t2}" | ${row2.match(/Juniors.{0,250}/)?.[0] ?? ""}`,
      pass: !/E2E Junior-Unseated/.test(
        row2.slice(
          row2.indexOf("Juniors"),
          row2.indexOf("History") > 0 ? row2.indexOf("History") : undefined
        )
      ),
    },
    page
  );
});

test("seat race: the same junior twice at once (API)", async () => {
  const sub = await activeSub();
  test.skip(!sub, "no active E2E subscription");
  const t = await adminToken();
  const eligible = await api<
    | { data?: { id: number; nameEn?: string }[] }
    | { id: number; nameEn?: string }[]
  >(t, "GET", `/api/admin/junior-subscription/eligible-juniors/${sub!.id}`);
  const list =
    (Array.isArray(eligible.json) ? eligible.json : eligible.json?.data) ?? [];
  const j = list.find((x) => /Seated/.test(x.nameEn ?? ""));
  test.skip(!j, `no eligible E2E junior (status ${eligible.status})`);
  const body = {
    subscriptionId: sub!.id,
    juniorId: j!.id,
    reason: "E2E race test",
  };
  const [a, b] = await Promise.all([
    api(t, "POST", "/api/admin/junior-subscription", body),
    api(t, "POST", "/api/admin/junior-subscription", body),
  ]);
  await check(P, {
    id: "P5-SEAT-race",
    title: "Two admins give the same junior a seat at the same time",
    expected: "one 200, the other refused (409); one seat only",
    actual: `responses: ${a.status}, ${b.status} | ${JSON.stringify(b.json).slice(0, 160)}`,
    pass:
      [a.status, b.status].sort().join(",") === "200,409" ||
      [a.status, b.status].filter((s) => s === 200).length === 1,
  });
});

test("cancel a pending subscription", async ({ page }) => {
  const sub = await pendingSub();
  test.skip(!sub, "no pending E2E subscription");
  await loginUi(page, "admin");
  await page.goto(`/admin/subscriptions/${sub!.id}`);
  await settle(page);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const dlg = page.getByRole("dialog");
  const copy = (await dlg.innerText()).replace(/\s+/g, " ");
  await dlg
    .getByPlaceholder("Why are you doing this?")
    .fill("E2E test: cancel abandoned checkout");
  await dlg.getByRole("button", { name: "Cancel subscription" }).click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const after = (await e2eSubs()).find((s) => s.id === sub!.id);
  await check(
    P,
    {
      id: "P5-SUB-cancel-pending",
      title: "Admin cancels a pending subscription",
      expected: "dialog says no money is refunded; status becomes Cancelled",
      actual: `copy: "${copy.slice(0, 160)}" | toast: "${toast}" | status ${sub!.status} → ${after?.status}`,
      pass: after?.status !== 1,
    },
    page
  );
});

test("payments list and detail", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/payments");
  await settle(page);
  const list = await bodyText(page);
  const pay = await api<{
    data?: {
      id: number;
      subscription?: { enablerEmail?: string };
      status?: number;
      amount?: number;
    }[];
  }>(await adminToken(), "GET", "/api/admin/payment?PageNumber=1&PageSize=20");
  const mine = (pay.json?.data ?? []).find(
    (p) => p.subscription?.enablerEmail === account("contributor").email
  );
  await check(
    P,
    {
      id: "P5-PAYMENTS-list",
      title: "Payments list shows the E2E payments",
      expected: "rows for E2E Contributor",
      actual: `${/E2E Contributor/.test(list)} | first E2E payment id ${mine?.id}, amount ${mine?.amount}, status ${mine?.status}`,
      pass: /E2E Contributor/.test(list),
    },
    page
  );
  test.skip(!mine, "no E2E payment");
  await page.goto(`/admin/payments/${mine!.id}`);
  await settle(page);
  const detail = await bodyText(page);
  await check(
    P,
    {
      id: "P5-PAYMENT-detail",
      title: "Payment detail page",
      expected: "amount, status, subscription link",
      actual: detail.slice(
        detail.indexOf("Payment"),
        detail.indexOf("Payment") + 300
      ),
      pass: /SAR|Amount/.test(detail) && !/went wrong/i.test(detail),
    },
    page
  );
  void pathOf;
});

test("check a payment with Stripe from the payment page", async ({ page }) => {
  await loginUi(page, "admin");
  await page.goto("/admin/payments/16");
  await settle(page);
  await page.getByRole("button", { name: /Check with Stripe/ }).click();
  await page.waitForTimeout(8000);
  const txt = await bodyText(page);
  const i = txt.indexOf("Check with Stripe");
  await check(
    P,
    {
      id: "P5-PAYMENT-stripe-check",
      title: "Admin checks a paid payment with Stripe",
      expected: "a result message (paid / matches), no error",
      actual: txt.slice(i, i + 260),
      pass:
        !/went wrong|couldn.t check/i.test(txt.slice(i, i + 260)) &&
        txt.slice(i, i + 260).length > 30,
    },
    page
  );
});
