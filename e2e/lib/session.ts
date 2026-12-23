import { expect, type Page } from "@playwright/test";
import { account, API_URL, type Role } from "./env";

// Logs in through the real login form.
export async function loginUi(page: Page, role: Role) {
  const { email, password } = account(role);
  await page.goto("/auth/login");
  await page.getByPlaceholder("Email Address").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).not.toHaveURL(/\/auth\/login/, { timeout: 45_000 });
}

// Logs in against the API directly. Returns null when the account cannot log in.
export async function apiLogin(
  email: string,
  password: string
): Promise<string | null> {
  const res = await fetch(`${API_URL}/api/User/Login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept-Language": "en-US" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    accessToken?: string;
    data?: { accessToken?: string };
  };
  return json.accessToken ?? json.data?.accessToken ?? null;
}

export async function api<T = unknown>(
  token: string,
  method: string,
  url: string,
  body?: unknown
): Promise<{ status: number; json: T | null }> {
  const res = await fetch(`${API_URL}${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Accept-Language": "en-US",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json: T | null = null;
  try {
    json = text ? (JSON.parse(text) as T) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json };
}
