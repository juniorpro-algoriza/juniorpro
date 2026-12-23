import { test } from "@playwright/test";
import type { Role } from "../lib/env";
import { loginUi } from "../lib/session";

// Helper, not a test case: open NAV_FROM, click a visible link to NAV_HREF, print the page after NAV_WAIT ms.
test("clientnav", async ({ page }) => {
  test.setTimeout(300_000);
  await loginUi(page, (process.env.NAV_ROLE ?? "juniorSeated") as Role);
  const actions: string[] = [];
  page.on("request", (r) => {
    const a = r.headers()["next-action"];
    if (a) actions.push(a.slice(0, 12));
  });
  await page.goto(process.env.NAV_FROM ?? "/junior/dashboard");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  actions.length = 0;
  await page
    .locator(
      `a[href="${process.env.NAV_HREF ?? "/junior/challenges"}"]:visible`
    )
    .first()
    .click();
  await page.waitForTimeout(Number(process.env.NAV_WAIT ?? 10000));
  console.log(`CLIENTNAV url=${page.url()} actions=${actions.join(",")}`);
  console.log(
    `CLIENTNAV text=${(await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 700)}`
  );
});
