import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PUBLIC_ROUTES = ["/", "/rooms", "/book", "/lookup", "/staff/login", "/terms", "/privacy"];

test.describe("WCAG AA Accessibility Audit (Axe)", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`no critical or serious a11y violations on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa"])
        .analyze();

      const severe = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious"
      );
      expect(severe, JSON.stringify(severe, null, 2)).toEqual([]);
    });
  }
});
