import path from "node:path";
import type { Page } from "@playwright/test";
import { OUTPUT_DIR } from "./env";

// Opens one page and records status, redirects, errors and a screenshot.

export type PageResult = {
  role: string;
  url: string;
  pattern: string;
  finalUrl: string;
  status: number | null;
  ms: number;
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  errorText: string | null;
  screenshot: string;
};

const ERROR_TEXT =
  /Application error|Unhandled Runtime Error|Something went wrong|This page could not be found|Internal Server Error/i;

export function patternOf(pathname: string) {
  return pathname
    .split("/")
    .map((s) => (/^\d+$|^[0-9a-f-]{16,}$/i.test(s) ? "[id]" : s))
    .join("/");
}

export async function visit(
  page: Page,
  role: string,
  url: string,
  phase = "phase0"
): Promise<PageResult> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const onConsole = (m: { type(): string; text(): string }) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300));
  };
  const onPageError = (e: Error) => pageErrors.push(e.message.slice(0, 300));
  const onResponse = (r: {
    status(): number;
    url(): string;
    request(): { method(): string };
  }) => {
    if (r.status() >= 400 && !r.url().includes("/_next/static/"))
      failedRequests.push(
        `${r.status()} ${r.request().method()} ${r.url().slice(0, 200)}`
      );
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);

  const started = Date.now();
  let status: number | null = null;
  try {
    const res = await page.goto(url, { waitUntil: "load" });
    status = res?.status() ?? null;
    await page
      .waitForLoadState("networkidle", { timeout: 15_000 })
      .catch(() => {});
  } catch (e) {
    pageErrors.push(`navigation: ${(e as Error).message.slice(0, 200)}`);
  }
  const ms = Date.now() - started;

  const body =
    (await page
      .locator("body")
      .innerText()
      .catch(() => "")) ?? "";
  const match = body.match(ERROR_TEXT);
  const slug = `${role}${url.replace(/[^a-z0-9]+/gi, "_")}`.slice(0, 120);
  const screenshot = path.join(OUTPUT_DIR, phase, "screens", `${slug}.png`);
  await page.screenshot({ path: screenshot, fullPage: true }).catch(() => {});

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  page.off("response", onResponse);

  return {
    role,
    url,
    pattern: patternOf(new URL(url, "http://x").pathname),
    finalUrl: new URL(page.url()).pathname + new URL(page.url()).search,
    status,
    ms,
    consoleErrors,
    pageErrors,
    failedRequests,
    errorText: match ? match[0] : null,
    screenshot: path.relative(OUTPUT_DIR, screenshot),
  };
}
