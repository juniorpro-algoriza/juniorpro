import type { Locator, Page } from "@playwright/test";

// Fills every empty field in a form step with test values:
// text → "<prefix> ...", numbers → value, Headless UI "Select ..." buttons → first option,
// date / datetime inputs → a future date. Returns a log of what it touched.

function ymd(daysFromNow: number) {
  const d = new Date(Date.now() + daysFromNow * 86_400_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    time: "10:00",
  };
}

export async function autofill(
  page: Page,
  scope: Locator,
  opts: { prefix: string; number?: string; dateOffsets?: number[] } = {
    prefix: "E2E",
  }
): Promise<string[]> {
  const log: string[] = [];
  const number = opts.number ?? "10";

  const dateInputs = scope.locator(
    'input[type="date"], input[type="datetime-local"]'
  );
  const offsets = opts.dateOffsets ?? [1, 2, 9, 10, 11];
  for (let i = 0; i < (await dateInputs.count()); i++) {
    const el = dateInputs.nth(i);
    if (!(await el.isVisible()) || (await el.inputValue())) continue;
    const { date, time } = ymd(offsets[i] ?? 3 + i);
    const type = await el.getAttribute("type");
    await el.fill(type === "date" ? date : `${date}T${time}`);
    log.push(`date[${i}]=${type === "date" ? date : `${date}T${time}`}`);
  }

  const texts = scope.locator(
    'input:not([type]), input[type="text"], input[type="url"], input[type="email"], textarea'
  );
  for (let i = 0; i < (await texts.count()); i++) {
    const el = texts.nth(i);
    if (
      !(await el.isVisible()) ||
      !(await el.isEditable()) ||
      (await el.inputValue())
    )
      continue;
    const ph = (await el.getAttribute("placeholder")) ?? "";
    const type = await el.getAttribute("type");
    const value =
      type === "url" || /url|link|http/i.test(ph)
        ? "https://example.com/e2e"
        : type === "email"
          ? "e2e.field@example.com"
          : `${opts.prefix} ${ph.replace(/^e\.g\.,?\s*/i, "").slice(0, 40) || "text"}`;
    await el.fill(value);
    log.push(`text "${ph.slice(0, 30)}"`);
  }

  const editors = scope.locator('[contenteditable="true"]');
  for (let i = 0; i < (await editors.count()); i++) {
    const el = editors.nth(i);
    if (!(await el.isVisible())) continue;
    if (((await el.innerText()) ?? "").trim()) continue;
    await el.click();
    await page.keyboard.type(`${opts.prefix} rich text content for the test.`);
    log.push("rich text");
  }

  const nums = scope.locator('input[type="number"]');
  for (let i = 0; i < (await nums.count()); i++) {
    const el = nums.nth(i);
    if (!(await el.isVisible()) || !(await el.isEditable())) continue;
    const v = await el.inputValue();
    if (v && v !== "0") continue;
    await el.fill(number);
    log.push(`number=${number}`);
  }

  const selects = scope.getByRole("button", { name: /^Select\b/ });
  const done = new Set<string>();
  for (let i = 0; i < (await selects.count()); i++) {
    const btn = selects.nth(i);
    if (!(await btn.isVisible())) continue;
    const name = (await btn.innerText()).trim();
    if (done.has(name)) continue;
    done.add(name);
    await btn.click();
    const option = page.locator('[role="option"]:visible').first();
    if (
      await option.waitFor({ state: "visible", timeout: 3_000 }).then(
        () => true,
        () => false
      )
    ) {
      const label = (await option.innerText()).trim();
      await option.click();
      log.push(`${name} → ${label}`);
      // A multi-select stays open: toggle it closed with its own button.
      await page.waitForTimeout(200);
      if (await page.locator('[role="option"]:visible').count())
        await btn.click().catch(() => {});
    } else {
      log.push(`${name}: no options`);
    }
    i = -1; // the clicked button was renamed; start over on the remaining "Select ..." buttons
    if (
      log.filter((l) => l.includes("→") || l.includes("no options")).length > 12
    )
      break;
  }
  return log;
}

// Visible validation messages in a scope (red text only).
export async function errorsIn(scope: Locator): Promise<string[]> {
  const els = scope.locator(
    '[class*="text-red"], [class*="text-error"], [aria-invalid="true"] + p'
  );
  const out: string[] = [];
  for (let i = 0; i < Math.min(await els.count(), 8); i++) {
    const el = els.nth(i);
    if (await el.isVisible().catch(() => false)) {
      const t = (await el.innerText().catch(() => "")).trim();
      if (t) out.push(t);
    }
  }
  return out;
}

// Walks a multi-step form: fill each step, press the forward button, stop on
// validation errors or when the form is gone. Returns a readable trail.
export async function runWizard(
  page: Page,
  scope: Locator,
  opts: {
    prefix: string;
    number?: string;
    maxSteps?: number;
    forward?: RegExp;
    beforeFill?: (step: number) => Promise<void>;
    stuckDump?: string;
  }
): Promise<{ trail: string[]; stuck: string[] }> {
  const trail: string[] = [];
  const forward =
    opts.forward ??
    /^(Continue|Next|Submit|Create|Save|Finish|Publish|Create [A-Z][a-z]+|Save [A-Z][a-z]+)$/i;
  for (let step = 1; step <= (opts.maxSteps ?? 8); step++) {
    await page.waitForTimeout(1200);
    if (opts.beforeFill) await opts.beforeFill(step);
    const filled = await autofill(page, scope, {
      prefix: opts.prefix,
      number: opts.number,
    });
    const btn = scope.getByRole("button", { name: forward }).last();
    if (!(await btn.isVisible().catch(() => false))) {
      trail.push(
        `step ${step}: ${filled.join(", ") || "-"} → no forward button`
      );
      break;
    }
    const label = (await btn.innerText()).trim();
    const before = page.url();
    const sig = async () =>
      (await scope
        .locator("input:visible, textarea:visible")
        .evaluateAll((els) =>
          els
            .map(
              (e) =>
                (e as HTMLInputElement).placeholder ||
                (e as HTMLInputElement).name ||
                e.tagName
            )
            .join("|")
        )
        .catch(() => "")) +
      "#" +
      (
        await scope
          .getByRole("heading")
          .allInnerTexts()
          .catch(() => [])
      ).join("|");
    const sigBefore = await sig();
    trail.push(`step ${step}: ${filled.join(", ") || "-"} → ${label}`);
    await btn.click();
    await page.waitForTimeout(1500);
    if (!(await scope.isVisible().catch(() => false)) || page.url() !== before)
      break;
    const errs = await errorsIn(scope);
    if (errs.length && (await sig()) === sigBefore) {
      if (opts.stuckDump) {
        const fs = await import("node:fs");
        fs.writeFileSync(opts.stuckDump, await scope.ariaSnapshot());
      }
      return { trail, stuck: errs };
    }
  }
  return { trail, stuck: [] };
}
