import { expect, test } from "@playwright/test";
import { account } from "../lib/env";
import { apiLogin, loginUi } from "../lib/session";

// Phase 0: create the test accounts through the real UI.
// Each test is skipped when its account can already log in, so re-runs are safe.

test("admin creates the E2E project manager", async ({ page }) => {
  const pm = account("pm");
  test.skip(!!(await apiLogin(pm.email, pm.password)), "PM already exists");

  await loginUi(page, "admin");
  await page.goto("/admin/project-managers/create");
  await page.getByPlaceholder("Enter first name").fill("E2E");
  await page.getByPlaceholder("Enter last name").fill("PM");
  await page.getByPlaceholder("Enter email address").fill(pm.email);
  await page.getByPlaceholder("Enter password").fill(pm.password);
  await page.getByRole("button", { name: "Create Project Manager" }).click();

  await expect
    .poll(() => apiLogin(pm.email, pm.password), { timeout: 30_000 })
    .not.toBeNull();
});

for (const [role, name, gender] of [
  ["juniorSeated", "E2E Junior-Seated", "Male"],
  ["juniorUnseated", "E2E Junior-Unseated", "Female"],
] as const) {
  test(`contributor adds ${name}`, async ({ page }) => {
    const junior = account(role);
    test.skip(
      !!(await apiLogin(junior.email, junior.password)),
      "junior already exists"
    );

    await loginUi(page, "contributor");
    await page.goto("/contributor/juniors?modal=AddJuniors");
    await page.getByRole("tab", { name: "Add Junior" }).click();
    await page.getByPlaceholder("e.g. Ali Ahmed").fill(name);
    await page
      .getByPlaceholder("e.g. ali.ahmed@example.com")
      .fill(junior.email);
    await page.getByPlaceholder("Enter password").fill(junior.password);

    await page.getByRole("button", { name: "Gender" }).click();
    await page.getByRole("option", { name: gender, exact: true }).click();

    await page.getByText("Select date").click();
    const years = page
      .locator("select")
      .filter({ has: page.locator('option[value="2005"]') });
    if (await years.count()) await years.first().selectOption("2005");
    await page.getByRole("gridcell", { name: "15" }).first().click();

    await page.getByRole("button", { name: "Create Junior Profile" }).click();
    await expect(page.getByText("Junior added successfully!")).toBeVisible({
      timeout: 30_000,
    });

    await expect
      .poll(() => apiLogin(junior.email, junior.password), { timeout: 30_000 })
      .not.toBeNull();
  });
}
