import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Main routes checked for WCAG 2.1 A/AA violations on every run. */
const ROUTES = [
  "/",
  "/login",
  "/calculator",
  "/help",
  "/dashboard",
  "/dashboard/circles",
  "/dashboard/circles/1",
  "/dashboard/circles/1/analytics",
  "/dashboard/contributions",
  "/dashboard/payouts",
  "/dashboard/settings",
];

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const route of ROUTES) {
  test(`${route} has no detectable accessibility violations`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

    // Compact summary so failures are readable in CI logs.
    const summary = results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.map((node) => node.target.join(" ")),
    }));

    expect(summary).toEqual([]);
  });
}

test("chart data table toggle has no violations", async ({ page }) => {
  await page.goto("/dashboard/circles/1/analytics");
  await page.getByRole("button", { name: "View as table" }).first().click();

  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include("table").analyze();

  expect(results.violations).toEqual([]);
});

test("modal dialogs have no violations", async ({ page }) => {
  await page.goto("/dashboard/circles");
  await page.getByRole("button", { name: /create circle/i }).click();
  await page.waitForSelector('[role="dialog"]', { state: "visible" });

  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).include('[role="dialog"]').analyze();

  expect(results.violations).toEqual([]);
});

test("form inputs have proper labels and associations", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");

  const results = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .include("input, select, textarea")
    .analyze();

  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));

  expect(summary).toEqual([]);
});

test("navigation menu is keyboard accessible", async ({ page }) => {
  await page.goto("/dashboard");
  
  // Press Tab to navigate through the menu
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .include("nav")
    .analyze();

  expect(results.violations).toEqual([]);
});

test("error states maintain accessibility", async ({ page }) => {
  await page.goto("/dashboard/circles");
  await page.getByRole("button", { name: /create circle/i }).click();
  
  // Try to submit form without filling required fields
  const submitButton = page.getByRole("button", { name: /create/i }).last();
  if (await submitButton.isVisible()) {
    await submitButton.click();
  }

  const results = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();

  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    targets: violation.nodes.map((node) => node.target.join(" ")),
  }));

  expect(summary).toEqual([]);
});

test("color contrast meets WCAG standards on calculator page", async ({ page }) => {
  await page.goto("/calculator");
  await page.waitForLoadState("networkidle");

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2aa"])
    .disableRules(["duplicate-id"]) // Focus on color contrast
    .analyze();

  const contrastViolations = results.violations.filter(
    (v) => v.id === "color-contrast" || v.id === "color-contrast-enhanced"
  );

  expect(contrastViolations).toEqual([]);
});
