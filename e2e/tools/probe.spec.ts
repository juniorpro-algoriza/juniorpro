import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { OUTPUT_DIR, type Role } from "../lib/env";
import { loginUi } from "../lib/session";

// Helper, not a test case: dumps the accessibility tree of the pages in
// PROBE_URLS (comma-separated) for PROBE_ROLE, to learn form structure.
// Optional PROBE_CLICK: text of a button to click before the second dump.

test("probe", async ({ page }) => {
  test.setTimeout(600_000);
  const role = (process.env.PROBE_ROLE ?? "admin") as Role;
  const urls = (process.env.PROBE_URLS ?? "").split(",").filter(Boolean);
  const click = process.env.PROBE_CLICK;
  await loginUi(page, role);
  const dir = path.join(OUTPUT_DIR, "probe");
  fs.mkdirSync(dir, { recursive: true });
  for (const u of urls) {
    await page.goto(u);
    await page.waitForLoadState("networkidle").catch(() => {});
    const name = u.replace(/[^a-z0-9]+/gi, "_");
    let out =
      `# ${u}\n` +
      (await page
        .locator("main")
        .first()
        .ariaSnapshot()
        .catch(async () => page.locator("body").ariaSnapshot()));
    if (click) {
      const [kind, label] = click.includes(":")
        ? (click.split(":") as ["tab" | "button", string])
        : ["button", click];
      await page
        .getByRole(kind as "button", { name: label })
        .first()
        .click()
        .catch(() => {});
      await page.waitForTimeout(1500);
      out +=
        `\n\n# after clicking "${click}"\n` +
        (await page.locator("body").ariaSnapshot());
    }
    fs.writeFileSync(path.join(dir, `${role}${name}.txt`), out);
  }
});
