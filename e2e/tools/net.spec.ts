import { test } from "@playwright/test";
import type { Role } from "../lib/env";
import { loginUi } from "../lib/session";

// Helper, not a test case: logs requests, responses and console output for NET_URL.
test("net", async ({ page }) => {
  test.setTimeout(300_000);
  await loginUi(page, (process.env.NET_ROLE ?? "admin") as Role);
  const t0 = Date.now();
  page.on("request", (r) => {
    if (!r.url().includes("/_next/static"))
      console.log(
        `NET ${Date.now() - t0}ms -> ${r.method()} ${r.url().slice(0, 120)} ${r.headers()["next-action"] ? "action=" + r.headers()["next-action"].slice(0, 12) : ""}`
      );
  });
  page.on("response", (r) => {
    if (!r.url().includes("/_next/static"))
      console.log(
        `NET ${Date.now() - t0}ms <- ${r.status()} ${r.url().slice(0, 120)}`
      );
  });
  if (process.env.NET_BODY)
    page.on("response", async (r) => {
      if (r.request().method() === "POST")
        console.log(
          `BODY ${r.request().headers()["next-action"]?.slice(0, 12)} ${(await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 400)}`
        );
    });
  page.on("console", (m) =>
    console.log(`CONSOLE ${m.type()}: ${m.text().slice(0, 300)}`)
  );
  page.on("pageerror", (e) =>
    console.log(`PAGEERROR ${e.message.slice(0, 300)}`)
  );
  await page.goto(process.env.NET_URL!);
  await page.waitForTimeout(Number(process.env.NET_WAIT ?? 20000));
});
