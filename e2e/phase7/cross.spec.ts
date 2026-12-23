import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";
import { OUTPUT_DIR } from "../lib/env";
import { loginUi } from "../lib/session";
import { check, nextToast } from "../lib/record";

// Phase 7: cross-cutting checks on the junior pages (seated junior).
const P = "phase7";
test.describe.configure({ mode: "serial", timeout: 600_000 });
const ENROL = 6; // finished E2E path
const ENROL_REAL = 7; // "Python Programming for Beginners", in progress
const PAGES = [
  "/junior/dashboard",
  "/junior/paths",
  `/junior/paths/${ENROL_REAL}/current`,
  "/junior/paths/5",
  "/junior/challenges",
  "/junior/challenges/2",
  "/junior/collaborations",
  "/junior/collaborations/2",
  "/junior/achievements",
];
const body = async (page: Page) =>
  (await page.locator("body").innerText()).replace(/\s+/g, " ");
async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page
    .waitForFunction(
      () => document.querySelectorAll(".animate-pulse").length === 0,
      null,
      { timeout: 20_000 }
    )
    .catch(() => {});
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
}

for (const width of [375, 768]) {
  test(`junior pages at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 1024 });
    await loginUi(page, "juniorSeated");
    const dir = path.join(OUTPUT_DIR, P, `w${width}`);
    fs.mkdirSync(dir, { recursive: true });
    const rows: string[] = [];
    let bad = 0;
    for (const u of PAGES) {
      await page.goto(u);
      await settle(page);
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const wide = [...document.querySelectorAll<HTMLElement>("body *")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return (
              r.width > 0 &&
              r.right > vw + 2 &&
              getComputedStyle(e).position !== "fixed"
            );
          })
          .slice(0, 3)
          .map(
            (e) =>
              `${e.tagName.toLowerCase()}.${String(e.className).split(" ").slice(0, 2).join(".")}(${Math.round(e.getBoundingClientRect().right)})`
          );
        return { scroll: document.documentElement.scrollWidth, vw, wide };
      });
      const over = m.scroll > m.vw + 2;
      if (over) bad++;
      rows.push(
        `${u}: ${over ? `OVERFLOW ${m.scroll}>${m.vw} ${m.wide.join(",")}` : "ok"}`
      );
      await page.screenshot({
        path: path.join(dir, `${u.replace(/[^a-z0-9]+/gi, "_")}.png`),
        fullPage: true,
      });
    }
    // can the junior reach the menu?
    await page.goto("/junior/dashboard");
    await settle(page);
    const toggle = page.locator("button:has(svg.lucide-menu)").first();
    let menu = "no menu button";
    if (await toggle.isVisible().catch(() => false)) {
      await toggle.click();
      await page.waitForTimeout(800);
      menu = (await page
        .locator('a[href="/junior/challenges"]:visible')
        .count())
        ? "menu opens, links visible"
        : "menu button but no links";
    } else if (
      await page.locator('a[href="/junior/challenges"]:visible').count()
    )
      menu = "sidebar links visible";
    await check(
      P,
      {
        id: `P7-RESP-${width}`,
        title: `Junior pages fit a ${width}px screen and the menu is reachable`,
        expected: "no horizontal overflow on any page; menu reachable",
        actual: `${rows.join(" | ")} | menu: ${menu}`,
        pass: bad === 0 && !/no menu|no links/.test(menu),
      },
      page
    );
  });
}

test("not-found ids show a clear state", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  const rows: string[] = [];
  let bad = 0;
  for (const u of [
    "/junior/paths/99999",
    "/junior/paths/99999/current",
    `/junior/paths/${ENROL}/current/99999`,
    "/junior/challenges/99999",
    "/junior/collaborations/99999",
  ]) {
    await page.goto(u);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(6000);
    const t = await body(page);
    const loading = await page.locator(".animate-pulse").count();
    const clear =
      /not found|doesn.t exist|no longer|404|Something went wrong/i.test(t);
    if (!clear) bad++;
    rows.push(
      `${u}: ${clear ? "clear message" : loading ? `still loading (${loading} skeletons)` : `no message: "${t.slice(t.indexOf("Logout") + 6, t.indexOf("Logout") + 120)}"`}`
    );
  }
  await check(
    P,
    {
      id: "P7-NOTFOUND",
      title:
        "Unknown path / mission / challenge / collaboration ids show a not-found state",
      expected: "a 'not found' message, not an endless loader or a placeholder",
      actual: rows.join(" | "),
      pass: bad === 0,
    },
    page
  );
});

test("offline submit shows an error and keeps the input", async ({
  page,
  context,
}) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/challenges/2");
  await settle(page);
  // mission form: use the in-progress real path's next mission
  await page.goto(`/junior/paths/${ENROL_REAL}/current`);
  await settle(page);
  const next = page
    .locator(`a[href^="/junior/paths/${ENROL_REAL}/current/"]`)
    .last();
  const href = await next.getAttribute("href").catch(() => null);
  if (!href)
    return void check(
      P,
      {
        id: "P7-OFFLINE",
        title: "Offline submit",
        expected: "-",
        actual: "no open mission found",
        pass: false,
      },
      page
    );
  await page.goto(href);
  await settle(page);
  await page.getByRole("tab", { name: "Submission" }).click();
  const link = page.getByRole("textbox", { name: "Submission Link" });
  await link.fill("https://github.com/e2e-test/offline");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Submit Mission" }).click();
  const toast = await nextToast(page, 15_000);
  await page.waitForTimeout(1500);
  const kept = await link.inputValue().catch(() => "");
  const crashed = /Application error|client-side exception/i.test(
    await body(page)
  );
  await context.setOffline(false);
  await check(
    P,
    {
      id: "P7-OFFLINE",
      title:
        "Submitting a mission while offline shows an error and keeps what the junior typed",
      expected: "error toast; link still in the field; no crash page",
      actual: `toast: "${toast}" | link kept: ${kept} | crash page: ${crashed}`,
      pass: !!toast && kept.includes("offline") && !crashed,
    },
    page
  );
});

test("Back closes URL modals and returns to the list", async ({ page }) => {
  await loginUi(page, "juniorSeated");
  await page.goto("/junior/dashboard");
  await settle(page);
  await page
    .locator('a[href="/junior/collaborations"]:visible')
    .first()
    .click();
  await page.waitForURL(/\/junior\/collaborations/);
  await page
    .getByRole("heading", { name: "AI Python Game Lab" })
    .waitFor({ timeout: 30_000 })
    .catch(() => {});
  await page
    .getByRole("heading", { name: "AI Python Game Lab" })
    .click()
    .catch(() => {});
  const opened = await page
    .getByRole("dialog")
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false
    );
  const urlOpen = page.url();
  await page.goBack();
  await page.waitForTimeout(1500);
  const closed = !(await page
    .getByRole("dialog")
    .isVisible()
    .catch(() => false));
  await check(
    P,
    {
      id: "P7-BACK-modal",
      title:
        "Browser Back closes the join-collaboration modal and stays on the list",
      expected:
        "modal opens with ?modal=…; Back closes it; still on /junior/collaborations",
      actual: `opened: ${opened} (${urlOpen.replace(/^https?:\/\/[^/]+/, "")}) | after Back: dialog closed ${closed}, url ${page.url().replace(/^https?:\/\/[^/]+/, "")}`,
      pass: opened && closed && /\/junior\/collaborations/.test(page.url()),
    },
    page
  );
});
