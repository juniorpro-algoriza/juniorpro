import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { OUTPUT_DIR } from "../lib/env";
import { loginUi } from "../lib/session";
import { check, nextToast } from "../lib/record";
import { autofill, errorsIn } from "../lib/autofill";

// Phase 2: admin adds missions to the E2E path through the 5-step wizard.
const P = "phase2";
test.describe.configure({ mode: "serial", timeout: 300_000 });

const pathId = () =>
  fs.readFileSync(path.join(OUTPUT_DIR, P, "path-id.txt"), "utf8").trim();

for (const n of [1, 2]) {
  test(`add mission ${n}`, async ({ page }) => {
    await loginUi(page, "admin");
    await page.goto(`/admin/paths/${pathId()}`);
    await page.getByRole("button", { name: "Add Mission" }).click();
    const dlg = page.getByRole("dialog");
    await dlg.waitFor();
    const trail: string[] = [];
    for (let step = 1; step <= 6; step++) {
      await page.waitForTimeout(1500);
      const lang = dlg.getByRole("combobox", { name: "Programming Language" });
      if (await lang.isVisible().catch(() => false)) {
        await lang.selectOption({ label: "Python" });
        const editor = dlg.locator(".cm-content");
        await editor.click();
        await page.keyboard.type(`print("E2E mission ${n}")`);
      }
      const filled = await autofill(page, dlg, {
        prefix: `E2E M${n}`,
        number: "20",
      });
      const btn = dlg
        .getByRole("button", {
          name: /^(Continue|Next|Create Mission|Save Mission|Save|Create|Finish|Submit)$/,
        })
        .last();
      const label = (await btn.innerText().catch(() => "?")).trim();
      trail.push(
        `step ${step}: ${filled.join(", ") || "nothing to fill"} → ${label}`
      );
      await btn.click();
      await page.waitForTimeout(1200);
      if (!(await dlg.isVisible().catch(() => false))) break;
      const errs = await errorsIn(dlg);
      if (errs.length) {
        trail.push(`  errors: ${errs.join(" | ")}`);
        fs.writeFileSync(
          path.join(OUTPUT_DIR, P, `mission-${n}-stuck.txt`),
          await dlg.ariaSnapshot()
        );
        break;
      }
    }
    const toast = await nextToast(page, 10_000);
    await page.waitForTimeout(1500);
    const count = (await page.locator("body").innerText()).match(
      /(\d+) Missions/
    )?.[1];
    await check(
      P,
      {
        id: `P2-MISSION-${n}`,
        title: `Admin adds mission ${n} to the E2E path`,
        expected: "wizard completes, mission appears in the path",
        actual: `${trail.join(" ; ")} | toast: "${toast}" | missions shown: ${count}`,
        pass: !(await dlg.isVisible().catch(() => false)) && Number(count) >= n,
      },
      page
    );
  });
}
