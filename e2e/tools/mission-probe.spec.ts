import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { OUTPUT_DIR } from "../lib/env";
import { loginUi } from "../lib/session";

// Helper, not a test case: open the mission wizard on PATH_ID and dump each step.
test("mission probe", async ({ page }) => {
  test.setTimeout(300_000);
  await loginUi(page, "admin");
  await page.goto(`/admin/paths/${process.env.PATH_ID}`);
  await page.getByRole("button", { name: "Add Mission" }).click();
  await page.waitForTimeout(2000);
  const dlg = page.getByRole("dialog");
  let out = "# step 1\n" + (await dlg.ariaSnapshot());
  await dlg
    .getByRole("button", { name: /Next|Continue/ })
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(1000);
  out += "\n# after Next (empty)\n" + (await dlg.ariaSnapshot());
  fs.writeFileSync(path.join(OUTPUT_DIR, "probe", "mission.txt"), out);
});
