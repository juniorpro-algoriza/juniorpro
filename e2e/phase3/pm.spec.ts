import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { OUTPUT_DIR } from "../lib/env";
import { loginUi } from "../lib/session";
import { check, pathOf } from "../lib/record";

// Phase 3: project manager pages. Read-only except following links.
const P = "phase3";
test.describe.configure({ mode: "serial", timeout: 400_000 });

test("PM pages: content, links and actions", async ({ page }) => {
  await loginUi(page, "pm");
  const report: Record<string, unknown> = {};
  fs.mkdirSync(path.join(OUTPUT_DIR, P), { recursive: true });
  for (const u of [
    "/project-manager/paths",
    "/project-manager/challenges",
    "/project-manager/collaborations",
  ]) {
    await page.goto(u);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page
      .waitForFunction(
        () => document.querySelectorAll(".animate-pulse").length === 0,
        null,
        { timeout: 20_000 }
      )
      .catch(() => {});
    const links = await page
      .locator("a[href]")
      .evaluateAll((as) =>
        [
          ...new Set(
            as.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? "")
          ),
        ].filter(
          (h) =>
            h.startsWith("/") &&
            !/^\/(project-manager\/(paths|challenges|collaborations))$/.test(h)
        )
      );
    const buttons = (await page.getByRole("button").allInnerTexts())
      .map((b) => b.trim())
      .filter(Boolean);
    const body = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const adminLinks = links.filter((h) => h.startsWith("/admin"));
    report[u] = {
      links,
      buttons: [...new Set(buttons)].slice(0, 30),
      text: body.slice(0, 600),
    };
    await page.screenshot({
      path: path.join(OUTPUT_DIR, P, `${u.replace(/\//g, "_")}.png`),
      fullPage: true,
    });
    await check(
      P,
      {
        id: `P3-LINKS${u.replace(/\//g, "-")}`,
        title: `Links on ${u} stay in the PM area`,
        expected: "no links to /admin/*",
        actual: adminLinks.length
          ? `admin links: ${adminLinks.slice(0, 8).join(", ")}`
          : `links: ${links.slice(0, 8).join(", ")}`,
        pass: adminLinks.length === 0,
      },
      page
    );

    const detail = links.find((h) => /\/\d+/.test(h));
    if (detail) {
      await page.goto(detail);
      await page.waitForLoadState("networkidle").catch(() => {});
      const txt = (await page.locator("body").innerText()).replace(/\s+/g, " ");
      const actions = await page
        .getByRole("button", { name: /Edit|Delete|Publish/ })
        .allInnerTexts();
      await check(
        P,
        {
          id: `P3-DETAIL${u.replace(/\//g, "-")}`,
          title: `PM opens an item from ${u}`,
          expected: "detail page opens for a PM",
          actual: `${detail} → ${pathOf(page)} | actions: ${actions.join(", ") || "none"} | ${txt.slice(0, 160)}`,
          pass:
            !/Application error|could not be found/i.test(txt) &&
            !pathOf(page).startsWith("/auth"),
        },
        page
      );
    }
  }
  fs.writeFileSync(
    path.join(OUTPUT_DIR, P, "pm-report.json"),
    JSON.stringify(report, null, 2)
  );
});

test("PM cannot open billing or other roles' pages", async ({ page }) => {
  await loginUi(page, "pm");
  for (const u of [
    "/admin/enablers",
    "/admin/subscriptions/1",
    "/admin/payments",
    "/contributor/juniors",
    "/junior/paths",
  ]) {
    await page.goto(u);
    await check(
      P,
      {
        id: `P3-BLOCK${u.replace(/\//g, "-")}`,
        title: `PM opens ${u}`,
        expected: "redirected to /project-manager/paths",
        actual: pathOf(page),
        pass: pathOf(page).startsWith("/project-manager/paths"),
      },
      page
    );
  }
});
