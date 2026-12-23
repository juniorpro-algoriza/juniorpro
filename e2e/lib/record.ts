import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { OUTPUT_DIR } from "./env";

// Collects test cases as observations: each case records what happened and
// whether it matched the expected result, without stopping the run.

export type CaseResult = {
  id: string;
  title: string;
  pass: boolean;
  expected: string;
  actual: string;
  screenshot?: string;
};

const results: Record<string, CaseResult[]> = {};

export async function check(
  phase: string,
  c: Omit<CaseResult, "screenshot">,
  page?: Page
): Promise<boolean> {
  let screenshot: string | undefined;
  if (page && !c.pass) {
    const file = path.join(OUTPUT_DIR, phase, "fail", `${c.id}.png`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, fullPage: true }).catch(() => {});
    screenshot = path.relative(OUTPUT_DIR, file);
  }
  (results[phase] ??= []).push({ ...c, screenshot });
  flush(phase);
  return c.pass;
}

function flush(phase: string) {
  const file = path.join(OUTPUT_DIR, phase, "cases.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let existing: CaseResult[] = [];
  try {
    existing = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {}
  const byId = new Map(existing.map((r) => [r.id, r]));
  for (const r of results[phase]) byId.set(r.id, r);
  fs.writeFileSync(file, JSON.stringify([...byId.values()], null, 2));
}

// Waits for the next sonner toast and returns its text ("" when none shows).
export async function nextToast(page: Page, timeout = 10_000): Promise<string> {
  const t = page.locator("[data-sonner-toast]").last();
  try {
    await t.waitFor({ state: "visible", timeout });
    return (await t.innerText()).replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

export function pathOf(page: Page) {
  const u = new URL(page.url());
  return u.pathname + u.search;
}
