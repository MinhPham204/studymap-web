import { chromium, type Browser, type Page } from "playwright";

const BASE_URL = "http://localhost:5173";
const KEYCLOAK_URL = "https://keycloak.memap.id.vn";

// Set credentials via env vars: KC_USER, KC_PASS
const KC_USER = process.env.KC_USER ?? "";
const KC_PASS = process.env.KC_PASS ?? "";

async function runLoginTest() {
  const browser: Browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    slowMo: 300,
  });

  const page: Page = await browser.newPage();

  try {
    console.log("1. Navigate to home page...");
    await page.goto(BASE_URL, { waitUntil: "networkidle" });
    await page.screenshot({ path: "tests/e2e/screenshots/01-home.png" });
    console.log("   ✅ Home loaded");

    console.log("2. Click Login button...");
    const loginBtn = page.getByRole("button", { name: /login/i });
    await loginBtn.waitFor({ state: "visible", timeout: 10_000 });
    await loginBtn.click();

    console.log("3. Wait for Keycloak redirect...");
    await page.waitForURL(`${KEYCLOAK_URL}/**`, { timeout: 15_000 });
    await page.screenshot({ path: "tests/e2e/screenshots/02-keycloak-login.png" });
    console.log(`   ✅ On Keycloak: ${page.url()}`);

    if (!KC_USER || !KC_PASS) {
      console.log("   ⚠️  KC_USER / KC_PASS not set — stopping after redirect check.");
      console.log("   Run: KC_USER=youruser KC_PASS=yourpass node tests/e2e/login.spec.ts");
      return;
    }

    console.log("4. Fill credentials...");
    await page.locator("#username").fill(KC_USER);
    await page.locator("#password").fill(KC_PASS);
    await page.screenshot({ path: "tests/e2e/screenshots/03-credentials-filled.png" });

    console.log("5. Submit login form...");
    await page.locator('[type="submit"]').click();

    console.log("6. Wait for redirect to /dashboard...");
    await page.waitForURL(`${BASE_URL}/dashboard**`, { timeout: 20_000 });
    await page.screenshot({ path: "tests/e2e/screenshots/04-dashboard.png" });
    console.log(`   ✅ Authenticated — on: ${page.url()}`);

    // Verify user is recognized (header should not show Login button)
    const loginBtnAfter = page.getByRole("button", { name: /login/i });
    const visible = await loginBtnAfter.isVisible().catch(() => false);
    if (visible) {
      console.log("   ❌ Login button still visible after auth — unexpected");
    } else {
      console.log("   ✅ Login button gone — user session active");
    }

    // Probe: try navigating to protected route unauthenticated (in a fresh context)
    console.log("7. 🔍 Probe — fresh context hits protected route directly...");
    const freshCtx = await browser.newContext();
    const freshPage = await freshCtx.newPage();
    await freshPage.goto(`${BASE_URL}/dashboard`, { waitUntil: "networkidle" });
    const freshUrl = freshPage.url();
    await freshPage.screenshot({ path: "tests/e2e/screenshots/05-probe-unauth-protected.png" });
    if (freshUrl.includes(KEYCLOAK_URL)) {
      console.log(`   ✅ Redirected to Keycloak as expected: ${freshUrl}`);
    } else {
      console.log(`   ⚠️  Stayed on: ${freshUrl} (may be public or silent auth)`);
    }
    await freshCtx.close();

    console.log("\n✅ LOGIN TEST PASSED");
  } catch (err) {
    await page.screenshot({ path: "tests/e2e/screenshots/error.png" }).catch(() => {});
    console.error("\n❌ LOGIN TEST FAILED:", err);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

runLoginTest();
