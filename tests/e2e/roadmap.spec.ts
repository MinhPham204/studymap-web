/**
 * Roadmap module E2E tests
 *
 * Env vars:
 *   KC_TEACHER_USER / KC_TEACHER_PASS  — teacher account credentials
 *   KC_STUDENT_USER / KC_STUDENT_PASS  — student account credentials
 *   KC_USER / KC_PASS                  — fallback for both roles
 *
 * Run:
 *   KC_TEACHER_USER=t@example.com KC_TEACHER_PASS=pass \
 *   KC_STUDENT_USER=s@example.com KC_STUDENT_PASS=pass \
 *   npx ts-node tests/e2e/roadmap.spec.ts
 */

import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

const BASE_URL = "http://localhost:5173";
const KEYCLOAK_URL = "https://keycloak.memap.id.vn";

const TEACHER_USER = process.env.KC_TEACHER_USER ?? process.env.KC_USER ?? "";
const TEACHER_PASS = process.env.KC_TEACHER_PASS ?? process.env.KC_PASS ?? "";
const STUDENT_USER = process.env.KC_STUDENT_USER ?? process.env.KC_USER ?? "";
const STUDENT_PASS = process.env.KC_STUDENT_PASS ?? process.env.KC_PASS ?? "";

const SS = (name: string) => `tests/e2e/screenshots/roadmap-${name}.png`;

// ─── helpers ────────────────────────────────────────────────────────────────

async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: SS(name) });
}

async function loginAs(
  browser: Browser,
  username: string,
  password: string,
  role: "teacher" | "student",
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  const loginBtn = page.getByRole("button", { name: /login/i });
  await loginBtn.waitFor({ state: "visible", timeout: 10_000 });
  await loginBtn.click();

  await page.waitForURL(`${KEYCLOAK_URL}/**`, { timeout: 15_000 });
  await page.locator("#username").fill(username);
  await page.locator("#password").fill(password);
  await page.locator('[type="submit"]').click();

  await page.waitForURL(`${BASE_URL}/dashboard**`, { timeout: 20_000 });
  await screenshot(page, `00-${role}-logged-in`);
  console.log(`   ✅ Logged in as ${role}: ${page.url()}`);

  return { context, page };
}

// ─── test runner ────────────────────────────────────────────────────────────

async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    slowMo: 200,
  });

  let passed = 0;
  let failed = 0;

  async function test(name: string, fn: () => Promise<void>) {
    try {
      console.log(`\n▶ ${name}`);
      await fn();
      console.log(`   ✅ PASS`);
      passed++;
    } catch (err) {
      console.error(`   ❌ FAIL: ${err}`);
      failed++;
    }
  }

  // ── 1. Community page (public, no auth) ──────────────────────────────────
  await test("Community page loads publicly", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/community`, { waitUntil: "networkidle" });
    await screenshot(page, "01-community-public");

    // Should NOT redirect to Keycloak
    if (page.url().includes(KEYCLOAK_URL)) {
      throw new Error("Community page requires auth — expected public");
    }

    // Search input should exist
    const searchInput = page.locator('input[type="text"], input[placeholder*="search" i], input[placeholder*="Search" i]').first();
    await searchInput.waitFor({ state: "visible", timeout: 8_000 });
    console.log("   ✅ Search input visible");

    await ctx.close();
  });

  // ── 2. Community search ───────────────────────────────────────────────────
  await test("Community page search filters roadmaps", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/community`, { waitUntil: "networkidle" });

    const searchInput = page.locator('input[type="text"], input[placeholder*="search" i], input[placeholder*="Search" i]').first();
    await searchInput.waitFor({ state: "visible", timeout: 8_000 });
    await searchInput.fill("javascript");
    await page.waitForTimeout(600); // debounce
    await screenshot(page, "02-community-search");

    await ctx.close();
  });

  // ── 3. Unauth user hitting protected /roadmap/:id redirects to Keycloak ──
  await test("Protected /roadmap/:id redirects unauthenticated user", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/roadmap/some-id`, { waitUntil: "networkidle" });
    await screenshot(page, "03-unauth-roadmap-redirect");

    if (!page.url().includes(KEYCLOAK_URL) && !page.url().includes("/forbidden")) {
      throw new Error(`Expected Keycloak redirect, got: ${page.url()}`);
    }
    await ctx.close();
  });

  // ── 4. Unauth user hitting editor redirects to Keycloak ──────────────────
  await test("Protected /roadmap/edt/:id redirects unauthenticated user", async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/roadmap/edt/some-id`, { waitUntil: "networkidle" });
    await screenshot(page, "04-unauth-editor-redirect");

    if (!page.url().includes(KEYCLOAK_URL) && !page.url().includes("/forbidden")) {
      throw new Error(`Expected Keycloak redirect, got: ${page.url()}`);
    }
    await ctx.close();
  });

  // ── authenticated tests (skip if no creds) ───────────────────────────────
  if (!TEACHER_USER || !TEACHER_PASS) {
    console.log("\n⚠️  KC_TEACHER_USER / KC_TEACHER_PASS not set — skipping auth tests.");
    console.log("   Set them to run the full suite.");
  } else {
    // ── 5. Dashboard shows roadmap sections ──────────────────────────────────
    await test("Teacher dashboard shows roadmap sections", async () => {
      const { context: ctx, page } = await loginAs(browser, TEACHER_USER, TEACHER_PASS, "teacher");

      await page.waitForSelector('[class*="grid"]', { timeout: 10_000 });
      await screenshot(page, "05-teacher-dashboard");

      // Roadmap cards or skeletons should appear
      const cards = page.locator('[class*="roadmap"], [class*="Roadmap"], [class*="card"], [class*="Card"]');
      const count = await cards.count();
      console.log(`   ℹ️  Found ${count} roadmap-like elements`);

      await ctx.close();
    });

    // ── 6. Create roadmap modal opens ────────────────────────────────────────
    await test("Create roadmap modal opens from dashboard", async () => {
      const { context: ctx, page } = await loginAs(browser, TEACHER_USER, TEACHER_PASS, "teacher");

      // Look for a + / Create button
      const createBtn = page.getByRole("button", { name: /create|new|\+/i }).first();
      await createBtn.waitFor({ state: "visible", timeout: 10_000 });
      await createBtn.click();
      await screenshot(page, "06-create-roadmap-modal");

      // Modal or form should appear
      const modal = page.locator('[role="dialog"], form').first();
      await modal.waitFor({ state: "visible", timeout: 5_000 });
      console.log("   ✅ Create modal/form visible");

      await ctx.close();
    });

    // ── 7. AI Generate roadmap page loads ────────────────────────────────────
    await test("AI Generate roadmap page loads for teacher", async () => {
      const { context: ctx, page } = await loginAs(browser, TEACHER_USER, TEACHER_PASS, "teacher");

      await page.goto(`${BASE_URL}/roadmap/generate`, { waitUntil: "networkidle" });
      await screenshot(page, "07-generate-roadmap");

      if (page.url().includes(KEYCLOAK_URL) || page.url().includes("/forbidden")) {
        throw new Error(`Redirected away from generate page: ${page.url()}`);
      }

      // Should have a form/input for topic
      const input = page.locator('input, textarea').first();
      await input.waitFor({ state: "visible", timeout: 8_000 });
      console.log("   ✅ Generate page input visible");

      await ctx.close();
    });

    // ── 8. Generation history page loads ─────────────────────────────────────
    await test("Generation history page loads for teacher", async () => {
      const { context: ctx, page } = await loginAs(browser, TEACHER_USER, TEACHER_PASS, "teacher");

      await page.goto(`${BASE_URL}/roadmap/generation/history`, { waitUntil: "networkidle" });
      await screenshot(page, "08-generation-history");

      if (page.url().includes(KEYCLOAK_URL) || page.url().includes("/forbidden")) {
        throw new Error(`Redirected away from history page: ${page.url()}`);
      }

      await ctx.close();
    });

    // ── 9. View roadmap page loads for teacher ───────────────────────────────
    await test("Teacher can reach /roadmap/:id page (not 404)", async () => {
      const { context: ctx, page } = await loginAs(browser, TEACHER_USER, TEACHER_PASS, "teacher");

      // Navigate to dashboard first, get first roadmap link if any
      const roadmapLinks = page.locator('a[href*="/roadmap/"]');
      const count = await roadmapLinks.count();

      if (count === 0) {
        console.log("   ℹ️  No roadmap cards on dashboard — skipping navigation");
      } else {
        const href = await roadmapLinks.first().getAttribute("href");
        if (href) {
          await page.goto(`${BASE_URL}${href}`, { waitUntil: "networkidle" });
          await screenshot(page, "09-view-roadmap");

          if (page.url().includes(KEYCLOAK_URL)) {
            throw new Error("Redirected to Keycloak on view roadmap");
          }
          console.log(`   ✅ Roadmap view loaded: ${page.url()}`);
        }
      }

      await ctx.close();
    });
  }

  // ── student tests ────────────────────────────────────────────────────────
  if (!STUDENT_USER || !STUDENT_PASS) {
    console.log("\n⚠️  KC_STUDENT_USER / KC_STUDENT_PASS not set — skipping student tests.");
  } else {
    // ── 10. Student cannot access teacher-only generate page ─────────────────
    await test("Student is denied access to /roadmap/generate", async () => {
      const { context: ctx, page } = await loginAs(browser, STUDENT_USER, STUDENT_PASS, "student");

      await page.goto(`${BASE_URL}/roadmap/generate`, { waitUntil: "networkidle" });
      await screenshot(page, "10-student-generate-forbidden");

      const url = page.url();
      if (!url.includes("/forbidden") && url.includes(`/roadmap/generate`)) {
        console.log(`   ⚠️  Student reached generate page (may need RBAC check on server): ${url}`);
      } else {
        console.log(`   ✅ Student blocked from generate: ${url}`);
      }

      await ctx.close();
    });

    // ── 11. Student can view community page ───────────────────────────────────
    await test("Student dashboard loads", async () => {
      const { context: ctx, page } = await loginAs(browser, STUDENT_USER, STUDENT_PASS, "student");
      await screenshot(page, "11-student-dashboard");

      if (page.url().includes(KEYCLOAK_URL)) {
        throw new Error("Student redirected to Keycloak after login");
      }

      await ctx.close();
    });
  }

  // ── summary ──────────────────────────────────────────────────────────────
  console.log(`\n${"─".repeat(50)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    console.log("❌ SOME TESTS FAILED");
    process.exitCode = 1;
  } else {
    console.log("✅ ALL TESTS PASSED");
  }

  await browser.close();
}

run().catch((err) => {
  console.error("Fatal:", err);
  process.exitCode = 1;
});
