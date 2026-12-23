import { test, type Browser, type Page } from "@playwright/test";
import { account, type Role } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { check, nextToast, pathOf } from "../lib/record";

// Phase 1: login, logout, sessions, password reset form, sign-up form checks,
// role routing and a deactivated account. Only E2E accounts are changed.

const P = "phase1";
test.describe.configure({ mode: "serial", timeout: 300_000 });

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto("/auth/login");
  await page.getByPlaceholder("Email Address").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.locator('button[type="submit"]').click();
}

async function asRole(browser: Browser, role: Role) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await loginUi(page, role);
  return { ctx, page };
}

const LANDING: Record<string, RegExp> = {
  admin: /^\/admin\/paths/,
  pm: /^\/project-manager\/paths/,
  contributor: /^\/contributor\/dashboard/,
  juniorUnseated: /^\/junior\/dashboard/,
};

test("login lands each role on its dashboard", async ({ browser }) => {
  for (const role of Object.keys(LANDING) as Role[]) {
    const { ctx, page } = await asRole(browser, role);
    await page.waitForLoadState("load");
    const at = pathOf(page);
    await check(
      P,
      {
        id: `P1-LOGIN-${role}`,
        title: `Login as ${role}`,
        expected: `lands on ${LANDING[role]}`,
        actual: at,
        pass: LANDING[role].test(at),
      },
      page
    );
    await ctx.close();
  }
});

test("wrong password and empty fields", async ({ page }) => {
  await fillLogin(page, account("admin").email, "WrongPass!99");
  const toast1 = await nextToast(page);
  await check(
    P,
    {
      id: "P1-LOGIN-wrong-password",
      title: "Login with a wrong password",
      expected: "stays on /auth/login and shows an error",
      actual: `${pathOf(page)} | toast: "${toast1}"`,
      pass: pathOf(page).startsWith("/auth/login") && toast1.length > 0,
    },
    page
  );

  await fillLogin(page, "", "");
  const toast2 = await nextToast(page, 5_000);
  const invalid = await page.locator("input:invalid").count();
  await check(
    P,
    {
      id: "P1-LOGIN-empty",
      title: "Login with empty fields",
      expected: "blocked with a message, stays on /auth/login",
      actual: `${pathOf(page)} | toast: "${toast2}" | invalid inputs: ${invalid}`,
      pass:
        pathOf(page).startsWith("/auth/login") &&
        (toast2.length > 0 || invalid > 0),
    },
    page
  );

  await fillLogin(page, "not-an-email", "x");
  const toast3 = await nextToast(page, 5_000);
  const invalid3 = await page.locator("input:invalid").count();
  await check(
    P,
    {
      id: "P1-LOGIN-bad-email",
      title: "Login with a malformed email",
      expected: "blocked with a message",
      actual: `${pathOf(page)} | toast: "${toast3}" | invalid inputs: ${invalid3}`,
      pass:
        pathOf(page).startsWith("/auth/login") &&
        (toast3.length > 0 || invalid3 > 0),
    },
    page
  );
});

test("logout, protected routes and redirect back", async ({ browser }) => {
  const { ctx, page } = await asRole(browser, "admin");
  await page.getByText("Logout", { exact: true }).click();
  await page.waitForURL(/\/auth\/login/, { timeout: 20_000 }).catch(() => {});
  const cookies = (await ctx.cookies()).filter(
    (c) => c.name === "auth_token" && c.value
  );
  await check(
    P,
    {
      id: "P1-LOGOUT",
      title: "Logout from the sidebar",
      expected: "on /auth/login, auth_token cleared",
      actual: `${pathOf(page)} | auth_token present: ${cookies.length > 0}`,
      pass: pathOf(page).startsWith("/auth/login") && cookies.length === 0,
    },
    page
  );

  await page.goto("/admin/enablers?q=abc");
  await check(
    P,
    {
      id: "P1-PROTECTED",
      title: "Open an admin page after logout",
      expected: "redirect to /auth/login?redirect=/admin/enablers?q=abc",
      actual: pathOf(page),
      pass: /^\/auth\/login\?redirect=%2Fadmin%2Fenablers%3Fq%3Dabc/.test(
        pathOf(page)
      ),
    },
    page
  );

  await page.getByPlaceholder("Email Address").fill(account("admin").email);
  await page.getByPlaceholder("Password").fill(account("admin").password);
  await page.locator('button[type="submit"]').click();
  await page
    .waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 30_000 })
    .catch(() => {});
  await check(
    P,
    {
      id: "P1-REDIRECT-BACK",
      title: "Login returns to the page that was asked for",
      expected: "/admin/enablers?q=abc",
      actual: pathOf(page),
      pass: pathOf(page) === "/admin/enablers?q=abc",
    },
    page
  );

  await page.goto("/auth/login");
  await check(
    P,
    {
      id: "P1-LOGIN-WHEN-LOGGED-IN",
      title: "Open /auth/login while logged in",
      expected: "redirect to the role's dashboard",
      actual: pathOf(page),
      pass: !pathOf(page).startsWith("/auth"),
    },
    page
  );
  await ctx.close();
});

test("invalid or expired token", async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addCookies([
    {
      name: "auth_token",
      value: "garbage.token.value",
      url: "http://localhost:3000",
    },
    { name: "user_type", value: "1", url: "http://localhost:3000" },
  ]);
  const page = await ctx.newPage();
  await page.goto("/admin/subscriptions");
  await page.waitForLoadState("networkidle").catch(() => {});
  const cookie =
    (await ctx.cookies()).find((c) => c.name === "auth_token")?.value ?? "";
  await check(
    P,
    {
      id: "P1-BAD-TOKEN",
      title: "Session with an invalid token",
      expected: "signed out and sent to /auth/login",
      actual: `${pathOf(page)} | auth_token after: "${cookie.slice(0, 20)}"`,
      pass: pathOf(page).startsWith("/auth/login") && !cookie,
    },
    page
  );

  await ctx.addCookies([
    {
      name: "auth_token",
      value: "garbage.token.value",
      url: "http://localhost:3000",
    },
    { name: "user_type", value: "2", url: "http://localhost:3000" },
  ]);
  await page.goto("/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  await check(
    P,
    {
      id: "P1-BAD-TOKEN-junior",
      title: "Junior session with an invalid token",
      expected: "signed out and sent to /auth/login",
      actual: pathOf(page),
      pass: pathOf(page).startsWith("/auth/login"),
    },
    page
  );
  await ctx.close();
});

test("role routing matrix", async ({ browser }) => {
  const targets = [
    "/admin/paths",
    "/admin/enablers",
    "/project-manager/paths",
    "/contributor/dashboard",
    "/junior/dashboard",
  ];
  const allowed: Record<string, string[]> = {
    // Middleware sends admins from PM pages to /admin/paths (admins use the admin pages).
    admin: ["/admin/paths", "/admin/enablers"],
    pm: ["/admin/paths", "/project-manager/paths"],
    contributor: ["/contributor/dashboard"],
    juniorUnseated: ["/junior/dashboard"],
  };
  for (const role of Object.keys(allowed) as Role[]) {
    const { ctx, page } = await asRole(browser, role);
    for (const t of targets) {
      await page.goto(t);
      const at = pathOf(page);
      const ok = allowed[role].includes(t);
      const pass = ok
        ? at.startsWith(t)
        : !at.startsWith(t) &&
          !at.startsWith("/auth") &&
          at !== "/" &&
          at !== "/home";
      await check(
        P,
        {
          id: `P1-ROLE-${role}-${t.replace(/\//g, "_")}`,
          title: `${role} opens ${t}`,
          expected: ok ? "allowed" : "redirected to own dashboard",
          actual: at,
          pass,
        },
        page
      );
    }
    await ctx.close();
  }
});

test("forgot password form", async ({ page }) => {
  await page.goto("/auth/reset-password");
  await page.locator('button[type="submit"]').click();
  const t1 = await nextToast(page, 5_000);
  const inv1 = await page.locator("input:invalid").count();
  await check(
    P,
    {
      id: "P1-RESET-empty",
      title: "Reset password with empty email",
      expected: "blocked with a message",
      actual: `toast: "${t1}" | invalid inputs: ${inv1}`,
      pass: t1.length > 0 || inv1 > 0,
    },
    page
  );

  await page.goto("/auth/reset-password");
  await page
    .getByPlaceholder("Email Address")
    .fill(account("juniorUnseated").email);
  await page.locator('button[type="submit"]').click();
  const t2 = await nextToast(page, 20_000);
  await check(
    P,
    {
      id: "P1-RESET-known",
      title: "Reset password for an existing account",
      expected: 'toast "Reset link sent successfully!"',
      actual: `toast: "${t2}"`,
      pass: /sent/i.test(t2),
    },
    page
  );

  await page.goto("/auth/reset-password");
  await page
    .getByPlaceholder("Email Address")
    .fill("e2e.nobody.1223@example.com");
  await page.locator('button[type="submit"]').click();
  const t3 = await nextToast(page, 20_000);
  await check(
    P,
    {
      id: "P1-RESET-unknown",
      title: "Reset password for an unknown email",
      expected:
        "a clear message (either a neutral 'if it exists' or 'not found')",
      actual: `toast: "${t3}"`,
      pass: t3.length > 0,
    },
    page
  );
});

test("contributor sign-up form checks (no OTP)", async ({ page }) => {
  async function fill(v: {
    f: string;
    l: string;
    e: string;
    p: string;
    c: string;
  }) {
    await page.goto("/auth/sign-up");
    await page.getByText("Contributor", { exact: true }).click();
    await page.getByPlaceholder("First Name").fill(v.f);
    await page.getByPlaceholder("Last Name").fill(v.l);
    await page.getByPlaceholder("Email Address").fill(v.e);
    await page.getByPlaceholder("Password", { exact: true }).fill(v.p);
    await page.getByPlaceholder("Confirm Password").fill(v.c);
    await page.locator('button[type="submit"]').click();
    return nextToast(page, 15_000);
  }

  const t1 = await fill({ f: "", l: "", e: "", p: "", c: "" });
  const inv = await page.locator("input:invalid").count();
  await check(
    P,
    {
      id: "P1-SIGNUP-empty",
      title: "Contributor sign-up with empty fields",
      expected: "blocked with field messages",
      actual: `toast: "${t1}" | invalid inputs: ${inv} | at ${pathOf(page)}`,
      pass:
        (t1.length > 0 || inv > 0) && pathOf(page).startsWith("/auth/sign-up"),
    },
    page
  );

  const t2 = await fill({
    f: "E2E",
    l: "Short",
    e: "e2e.signup.short.1223@example.com",
    p: "123",
    c: "123",
  });
  await check(
    P,
    {
      id: "P1-SIGNUP-short-password",
      title: "Contributor sign-up with a 3-character password",
      expected: "message that says the password is too short",
      actual: `toast: "${t2}"`,
      pass: /password/i.test(t2),
    },
    page
  );

  const t3 = await fill({
    f: "E2E",
    l: "Dupe",
    e: account("contributor").email,
    p: account("contributor").password,
    c: account("contributor").password,
  });
  await check(
    P,
    {
      id: "P1-SIGNUP-duplicate",
      title: "Contributor sign-up with an existing email",
      expected: "message that says the email is already used",
      actual: `toast: "${t3}" | at ${pathOf(page)}`,
      pass: /exist|already|used|registered/i.test(t3),
    },
    page
  );

  const t4 = await fill({
    f: "E2E",
    l: "Mismatch",
    e: "e2e.signup.mismatch.1223@example.com",
    p: account("contributor").password,
    c: "Other.Pass@2026",
  });
  await check(
    P,
    {
      id: "P1-SIGNUP-mismatch",
      title: "Contributor sign-up with passwords that do not match",
      expected: "blocked before sending: 'Passwords do not match'",
      actual: `toast: "${t4}" | at ${pathOf(page)}`,
      pass: /match/i.test(t4) && pathOf(page).startsWith("/auth/sign-up"),
    },
    page
  );
});

test("deactivated account", async ({ browser }) => {
  const admin = account("admin");
  const token = (await apiLogin(admin.email, admin.password))!;
  const list = await api<{ data?: { id: number; email?: string }[] }>(
    token,
    "GET",
    `/api/Enabler/get-all?PageIndex=1&PageSize=50&SearchKey=${encodeURIComponent("e2e.contributor")}`
  );
  const me =
    (list.json?.data ?? []).find(
      (e) => e.email === account("contributor").email
    ) ?? (list.json?.data ?? [])[0];
  test.skip(!me, "E2E contributor not found in enabler list");

  // An open contributor session before the deactivation.
  const contributor = await asRole(browser, "contributor");

  const { ctx, page } = await asRole(browser, "admin");
  await page.goto(`/admin/enablers/${me!.id}`);
  await page.getByRole("button", { name: "Deactivate" }).click();
  await page
    .getByPlaceholder("Why are you doing this?")
    .fill("E2E test: deactivation check");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Deactivate" })
    .click();
  const t1 = await nextToast(page, 15_000);
  await check(
    P,
    {
      id: "P1-DEACTIVATE-admin",
      title: "Admin deactivates E2E-Contributor",
      expected: 'toast "Account deactivated"',
      actual: `toast: "${t1}"`,
      pass: /deactivated/i.test(t1),
    },
    page
  );

  const fresh = await browser.newContext();
  const fp = await fresh.newPage();
  await fillLogin(
    fp,
    account("contributor").email,
    account("contributor").password
  );
  const t2 = await nextToast(fp, 15_000);
  await check(
    P,
    {
      id: "P1-DEACTIVATE-login",
      title: "Deactivated contributor tries to log in",
      expected: "stays on login, shows the server message (deactivated)",
      actual: `${pathOf(fp)} | toast: "${t2}"`,
      pass: pathOf(fp).startsWith("/auth/login") && /deactivat/i.test(t2),
    },
    fp
  );
  await fresh.close();

  const cp = contributor.page;
  await cp.goto("/contributor/subscription");
  await cp.waitForLoadState("networkidle").catch(() => {});
  const body = (await cp.locator("main, body").first().innerText())
    .slice(0, 300)
    .replace(/\s+/g, " ");
  await check(
    P,
    {
      id: "P1-DEACTIVATE-open-session",
      title: "Contributor with an open session after deactivation",
      expected: "clear error or sign-out; no crash",
      actual: `${pathOf(cp)} | ${body}`,
      pass: !/Application error|Something went wrong/i.test(body),
    },
    cp
  );
  await contributor.ctx.close();

  await page.reload();
  await page.getByRole("button", { name: "Activate" }).click();
  await page
    .getByPlaceholder("Why are you doing this?")
    .fill("E2E test: reactivate");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Activate" })
    .click();
  const t3 = await nextToast(page, 15_000);
  const back = await apiLogin(
    account("contributor").email,
    account("contributor").password
  );
  await check(
    P,
    {
      id: "P1-REACTIVATE",
      title: "Admin reactivates E2E-Contributor",
      expected: 'toast "Account activated" and login works again',
      actual: `toast: "${t3}" | login: ${back ? "ok" : "fails"}`,
      pass: /activated/i.test(t3) && !!back,
    },
    page
  );
  await ctx.close();
});
