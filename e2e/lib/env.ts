import fs from "node:fs";
import path from "node:path";

// Reads .env.e2e.local (gitignored). Values already in process.env win.
function load(): Record<string, string> {
  const file = path.resolve(__dirname, "../../.env.e2e.local");
  const out: Record<string, string> = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2];
    }
  }
  return { ...out, ...(process.env as Record<string, string>) };
}

const env = load();

export function need(key: string): string {
  const v = env[key];
  if (!v) throw new Error(`Missing ${key} in .env.e2e.local`);
  return v;
}

export type Role =
  | "admin"
  | "pm"
  | "contributor"
  | "juniorSeated"
  | "juniorUnseated";

export const API_URL = env.E2E_API_URL ?? "https://dev-api.sawiha.com";

export function account(role: Role): { email: string; password: string } {
  switch (role) {
    case "admin":
      return {
        email: need("E2E_ADMIN_EMAIL"),
        password: need("E2E_ADMIN_PASSWORD"),
      };
    case "pm":
      return { email: need("E2E_PM_EMAIL"), password: need("E2E_PASSWORD") };
    case "contributor":
      return {
        email: need("E2E_CONTRIBUTOR_EMAIL"),
        password: need("E2E_PASSWORD"),
      };
    case "juniorSeated":
      return {
        email: need("E2E_JUNIOR_SEATED_EMAIL"),
        password: need("E2E_PASSWORD"),
      };
    case "juniorUnseated":
      return {
        email: need("E2E_JUNIOR_UNSEATED_EMAIL"),
        password: need("E2E_PASSWORD"),
      };
  }
}

export const OUTPUT_DIR = path.resolve(__dirname, "../.output");
