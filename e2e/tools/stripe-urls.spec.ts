import { test } from "@playwright/test";
import { loginUi } from "../lib/session";

// Helper, not a test case: where do Stripe's return URLs point?
test("stripe urls", async ({ page }) => {
  test.setTimeout(200_000);
  await loginUi(page, "contributor");
  await page.goto("/contributor/subscription?period=month");
  await page.waitForTimeout(4000);
  page.on("framenavigated", (f) => {
    if (f === page.mainFrame()) console.log("NAV", f.url().slice(0, 200));
  });
  const card = page
    .locator("div")
    .filter({
      has: page.getByRole("heading", { name: "Starter Plan", exact: true }),
    })
    .filter({ has: page.getByRole("button", { name: /Subscribe/ }) })
    .last();
  await card
    .getByRole("button", { name: /Subscribe/ })
    .first()
    .click();
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 45_000 });
  await page.waitForTimeout(4000);
  const hrefs = await page
    .locator("a[href]")
    .evaluateAll((as) =>
      as
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((h) => !h.includes("stripe.com/"))
    );
  console.log("LINKS", JSON.stringify(hrefs).slice(0, 500));
  await page
    .locator('a[data-testid="business-link"]')
    .first()
    .click()
    .catch(() => console.log("no business-link"));
  await page.waitForTimeout(10000);
  console.log("FINAL", page.url().slice(0, 300));
});
