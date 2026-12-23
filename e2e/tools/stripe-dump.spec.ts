import fs from "node:fs";
import { test } from "@playwright/test";
import { loginUi } from "../lib/session";

// Helper, not a test case: dump the Stripe Checkout form (fields and frames).
test("stripe dump", async ({ page }) => {
  test.setTimeout(200_000);
  await loginUi(page, "contributor");
  await page.goto("/contributor/subscription?period=month");
  await page.waitForTimeout(4000);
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
  await page.waitForTimeout(6000);
  const inputs = await page
    .locator("input")
    .evaluateAll((els) =>
      els.map(
        (e) =>
          `${e.id}|${(e as HTMLInputElement).name}|${(e as HTMLInputElement).placeholder}|${e.getAttribute("aria-label")}|${(e as HTMLInputElement).type}`
      )
    );
  const frames = page.frames().map((f) => f.url().slice(0, 100));
  fs.writeFileSync(
    "e2e/.output/probe/stripe.txt",
    `INPUTS\n${inputs.join("\n")}\nFRAMES\n${frames.join("\n")}\n\n${await page.locator("body").ariaSnapshot()}`
  );
});
