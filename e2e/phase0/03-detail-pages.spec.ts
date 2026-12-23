import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { account, OUTPUT_DIR, type Role } from "../lib/env";
import { api, apiLogin, loginUi } from "../lib/session";
import { visit, type PageResult } from "../lib/visit";

// Phase 0: open the detail pages ([id]) that list pages do not link to with <a>.
// IDs come from the API at run time. Read-only: GET navigation only.

type Listed = { data?: unknown };

async function firstIds(token: string, url: string, n = 2): Promise<number[]> {
  const { json } = await api<Listed>(
    token,
    "GET",
    `${url}?PageIndex=1&PageSize=${n}`
  );
  const d = json?.data as
    | { items?: { id: number }[] }
    | { id: number }[]
    | undefined;
  const list = Array.isArray(d) ? d : (d?.items ?? []);
  return list.map((x) => x.id).filter((x) => x !== undefined);
}

const all: PageResult[] = [];
test.describe.configure({ timeout: 600_000 });

test.afterAll(() => {
  fs.mkdirSync(path.join(OUTPUT_DIR, "phase0"), { recursive: true });
  fs.writeFileSync(
    path.join(OUTPUT_DIR, "phase0", "details.json"),
    JSON.stringify(all, null, 2)
  );
});

async function urls() {
  const a = account("admin");
  const t = (await apiLogin(a.email, a.password))!;
  const [paths, challenges, collabs, badges, pms, enablers, subs, payments] =
    await Promise.all([
      firstIds(t, "/api/learning-path-management"),
      firstIds(t, "/api/admin-challenge"),
      firstIds(t, "/api/admin-collaboration"),
      firstIds(t, "/api/admin-badge"),
      firstIds(t, "/api/project-manager/get-all"),
      firstIds(t, "/api/Enabler/get-all", 10),
      firstIds(t, "/api/admin/package-subscription"),
      firstIds(t, "/api/admin/payment"),
    ]);
  const p = paths[0],
    c = challenges[0],
    co = collabs[0];
  return {
    public: [`/paths/${p}`, `/challenges/${c}`, `/collaboration/${co}`],
    admin: [
      `/admin/paths/${p}`,
      `/admin/challenges/${c}`,
      `/admin/challenges/${c}/edit`,
      `/admin/collaborations/${co}/edit`,
      `/admin/badges/${badges[0]}/edit`,
      `/admin/project-managers/${pms[0]}`,
      `/admin/project-managers/${pms[0]}/edit`,
      ...enablers.slice(0, 3).map((id) => `/admin/enablers/${id}`),
      `/admin/subscriptions/${subs[0]}`,
      `/admin/payments/${payments[0]}`,
      // Not-found handling
      `/admin/enablers/999999`,
      `/admin/subscriptions/999999`,
      `/admin/payments/999999`,
    ],
    juniorUnseated: [
      `/junior/challenges/${c}`,
      `/junior/collaborations/${co}`,
      `/junior/paths/${p}/current`,
    ],
  } as Record<string, string[]>;
}

let targets: Record<string, string[]>;

test.beforeAll(async () => {
  targets = await urls();
});

for (const role of ["public", "admin", "juniorUnseated"]) {
  test(`${role} detail pages`, async ({ page }) => {
    if (role !== "public") await loginUi(page, role as Role);
    for (const u of targets[role]) all.push(await visit(page, role, u));
  });
}
