import { test } from "@playwright/test";
import type { Role } from "../lib/env";
import { loginUi } from "../lib/session";

// Helper, not a test case: time until loading skeletons disappear on TIMING_URLS.
test("timing", async ({ page }) => {
  test.setTimeout(600_000);
  await loginUi(page, (process.env.TIMING_ROLE ?? "admin") as Role);
  for (const u of (process.env.TIMING_URLS ?? "").split(",").filter(Boolean)) {
    const t0 = Date.now();
    await page.goto(u);
    let ms = -1;
    try {
      await page.waitForFunction(
        () => document.querySelectorAll(".animate-pulse").length === 0,
        null,
        { timeout: 60_000 }
      );
      ms = Date.now() - t0;
    } catch {}
    const text = (await page.locator("body").innerText())
      .replace(/\s+/g, " ")
      .slice(0, 200);
    console.log(
      `TIMING ${u} ${ms < 0 ? "still loading after 60s" : ms + "ms"} | ${text}`
    );
  }
});
