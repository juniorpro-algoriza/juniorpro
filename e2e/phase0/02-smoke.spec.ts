import fs from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";
import { OUTPUT_DIR, type Role } from "../lib/env";
import { loginUi } from "../lib/session";
import { patternOf, visit, type PageResult } from "../lib/visit";

// Phase 0: open every page for each role (read-only). Dynamic pages ([id]) are
// reached by following the first link of each URL pattern found on list pages.
// Only GET navigation and clicks on links: no form is submitted.

const START: Record<string, string[]> = {
  public: [
    "/",
    "/home",
    "/paths",
    "/challenges",
    "/collaboration",
    "/pricing",
    "/auth/login",
    "/auth/sign-up",
    "/auth/reset-password",
  ],
  admin: [
    "/admin/dashboard",
    "/admin/levels",
    "/admin/badges",
    "/admin/badges/create",
    "/admin/paths",
    "/admin/paths/new-path",
    "/admin/challenges",
    "/admin/challenges/create",
    "/admin/collaborations",
    "/admin/collaborations/create",
    "/admin/project-managers",
    "/admin/project-managers/create",
    "/admin/subscription",
    "/admin/enablers",
    "/admin/subscriptions",
    "/admin/payments",
  ],
  pm: [
    "/project-manager/paths",
    "/project-manager/challenges",
    "/project-manager/collaborations",
  ],
  contributor: [
    "/contributor/dashboard",
    "/contributor/juniors",
    "/contributor/subscription",
  ],
  juniorUnseated: [
    "/junior/dashboard",
    "/junior/paths",
    "/junior/challenges",
    "/junior/collaborations",
    "/junior/achievements",
  ],
};

const PREFIX: Record<string, RegExp> = {
  public: /^\/(home|paths|challenges|collaboration)(\/|$)/,
  admin: /^\/admin\//,
  pm: /^\/project-manager\//,
  contributor: /^\/contributor\//,
  juniorUnseated: /^\/junior\//,
};

const MAX_PAGES = 60;

async function crawl(page: Page, role: string) {
  const results: PageResult[] = [];
  const seenPatterns = new Set<string>();
  const queue = [...START[role]];
  for (const u of queue) seenPatterns.add(patternOf(u));

  while (queue.length && results.length < MAX_PAGES) {
    const url = queue.shift()!;
    const r = await visit(page, role, url);
    results.push(r);

    const hrefs = await page
      .locator("a[href^='/']")
      .evaluateAll((as) =>
        as.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? "")
      )
      .catch(() => [] as string[]);
    for (const href of hrefs) {
      const p = href.split(/[?#]/)[0];
      if (!PREFIX[role].test(p)) continue;
      const pat = patternOf(p);
      if (seenPatterns.has(pat)) continue;
      seenPatterns.add(pat);
      queue.push(p);
    }
  }
  return results;
}

const all: PageResult[] = [];

// A crawl opens up to MAX_PAGES pages, so each role gets 20 minutes.
test.describe.configure({ timeout: 1_200_000 });

test.afterAll(() => {
  fs.mkdirSync(path.join(OUTPUT_DIR, "phase0"), { recursive: true });
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "phase0", "smoke.json"),
    JSON.stringify(all, null, 2)
  );
});

test("public pages", async ({ page }) => {
  all.push(...(await crawl(page, "public")));
});

for (const role of ["admin", "pm", "contributor", "juniorUnseated"] as Role[]) {
  test(`${role} pages`, async ({ page }) => {
    await loginUi(page, role);
    all.push(...(await crawl(page, role)));
  });
}
