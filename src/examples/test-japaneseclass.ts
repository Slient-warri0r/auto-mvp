import { chromium } from 'playwright';
import { mkdir } from 'fs/promises';
import { join } from 'path';

async function testJapaneseClass() {
  console.log('Starting japaneseclass.jp test...');

  const screenshotDir = './screenshots';
  await mkdir(screenshotDir, { recursive: true });

  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const page = await context.newPage();

  try {
    // 1. Navigate to japaneseclass.jp
    console.log('Navigating to japaneseclass.jp...');
    await page.goto('https://japaneseclass.jp', { waitUntil: 'networkidle' });

    // Test: Click Login button and see what happens
    console.log('Testing Login button click...');
    const loginBtn = page.locator('button:has-text("Login")').first();
    console.log('Login button found:', await loginBtn.isVisible());

    // Click and wait for response
    await loginBtn.click();
    await page.waitForTimeout(1000);

    // Take screenshot after click
    const ssAfterClick = join(screenshotDir, `test-after-login-click-${Date.now()}.png`);
    await page.screenshot({ path: ssAfterClick, fullPage: false });
    console.log(`Screenshot after click: ${ssAfterClick}`);

    // Check if any form appeared
    const forms = await page.$$('form');
    console.log(`Forms on page: ${forms.length}`);

    const passwordInputs = await page.$$('input[type="password"]:visible');
    console.log(`Visible password inputs: ${passwordInputs.length}`);

    // 2. Take initial screenshot
    const screenshot1 = join(screenshotDir, `jclass-${Date.now()}-1-homepage.png`);
    await page.screenshot({ path: screenshot1, fullPage: false });
    console.log(`Screenshot saved: ${screenshot1}`);

    // 3. Find login/signup elements
    console.log('Looking for interactive elements...');

    // Get page title and URL
    const title = await page.title();
    const url = page.url();
    console.log(`Page title: ${title}`);
    console.log(`Current URL: ${url}`);

    // Find all links
    const links = await page.$$eval('a', (els) =>
      els.slice(0, 20).map((el) => ({
        text: el.textContent?.trim().slice(0, 50),
        href: el.href,
      }))
    );
    console.log('\nTop links found:');
    links.forEach((l, i) => console.log(`  ${i + 1}. ${l.text} -> ${l.href}`));

    // Find all buttons
    const buttons = await page.$$eval('button, input[type="submit"], input[type="button"]', (els) =>
      els.slice(0, 10).map((el) => ({
        text: el.textContent?.trim() || (el as HTMLInputElement).value || 'no text',
        type: el.tagName,
      }))
    );
    console.log('\nButtons found:');
    buttons.forEach((b, i) => console.log(`  ${i + 1}. [${b.type}] ${b.text}`));

    // Find login-related elements
    const loginSelectors = [
      'a[href*="login"]',
      'a[href*="signin"]',
      'a[href*="sign_in"]',
      'button:has-text("Login")',
      'button:has-text("Sign in")',
      'a:has-text("ログイン")',
      'button:has-text("ログイン")',
    ];

    console.log('\nSearching for login elements...');
    for (const selector of loginSelectors) {
      const el = await page.$(selector);
      if (el) {
        console.log(`  Found: ${selector}`);
        const box = await el.boundingBox();
        if (box) {
          console.log(`    BoundingBox: x=${box.x}, y=${box.y}, w=${box.width}, h=${box.height}`);
        }
      }
    }

    // 4. Try to click on a login element if found
    const loginLink = await page.$('button:has-text("Login"), a:has-text("ログイン"), a[href*="login"]');
    if (loginLink) {
      console.log('\nClicking login link...');
      await loginLink.click();
      await page.waitForLoadState('networkidle');

      const screenshot2 = join(screenshotDir, `jclass-${Date.now()}-2-login-page.png`);
      await page.screenshot({ path: screenshot2, fullPage: false });
      console.log(`Login page screenshot saved: ${screenshot2}`);

      const loginTitle = await page.title();
      console.log(`Login page title: ${loginTitle}`);
      console.log(`Login page URL: ${page.url()}`);

      // Find input fields on login page
      const inputs = await page.$$eval('input', (els) =>
        els.slice(0, 10).map((el) => ({
          type: el.type,
          name: el.name,
          placeholder: el.placeholder,
        }))
      );
      console.log('\nInput fields on login page:');
      inputs.forEach((inp, i) => console.log(`  ${i + 1}. type=${inp.type}, name=${inp.name}, placeholder=${inp.placeholder}`));
    }

    // 5. Test login form interaction
    if (loginLink) {
      console.log('\nTesting login form interaction...');

      // Try filling email field
      const emailInput = await page.$('input[type="email"], input[name="email"], input[name="username"]');
      if (emailInput) {
        await emailInput.fill('test@example.com');
        console.log('  Filled email field');
      }

      // Try filling password field
      const passwordInput = await page.$('input[type="password"]');
      if (passwordInput) {
        await passwordInput.fill('testpassword123');
        console.log('  Filled password field');
      }

      // Take screenshot of filled form
      const screenshot3 = join(screenshotDir, `jclass-${Date.now()}-3-form-filled.png`);
      await page.screenshot({ path: screenshot3, fullPage: false });
      console.log(`Form filled screenshot: ${screenshot3}`);
    }

    console.log('\n✅ Test completed successfully!');

  } catch (error) {
    console.error('Test failed:', error);
  } finally {
    // Wait a bit before closing
    await page.waitForTimeout(3000);
    await browser.close();
  }
}

testJapaneseClass().catch(console.error);
