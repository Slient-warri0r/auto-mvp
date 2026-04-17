/**
 * Debug Evernote registration error
 */
import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const config = loadConfig();
  const browser = new BrowserController(config.browser);

  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to evernote
    console.log('Navigating to evernote.com...');
    await page.goto('https://evernote.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Dismiss cookie banner
    try {
      const acceptBtn = page.locator('button:has-text("Accept All")').first();
      if (await acceptBtn.isVisible({ timeout: 1000 })) {
        await acceptBtn.click();
        await page.waitForTimeout(1000);
      }
    } catch {}

    // Click Start for free
    console.log('1. Click Start for free...');
    await page.locator('text=Start for free').first().click({ force: true });
    await page.waitForTimeout(2000);

    // Click For my productivity
    console.log('2. Click For my productivity...');
    await page.locator('text=For my productivity').first().click();
    await page.waitForTimeout(2000);

    // Type email - use unique email
    const uniqueEmail = `testuser${Date.now()}@devwp.buzz`;
    console.log('3. Type email:', uniqueEmail);
    await page.fill('#email', uniqueEmail);
    await page.waitForTimeout(500);

    // Click Continue
    console.log('4. Click Continue...');
    await page.locator('button:has-text("Continue")').first().click();
    await page.waitForTimeout(3000);

    console.log('URL:', page.url());

    // Type password - meet complexity requirements
    console.log('5. Type password...');
    await page.fill('input[type="password"]', 'MySecure@Pass123!');
    await page.waitForTimeout(500);

    // Click Create account
    console.log('6. Click Create account...');
    await page.locator('button:has-text("Create account")').first().click();

    // Wait for 2Captcha to solve
    console.log('7. Waiting 20s for 2Captcha extension to solve...');
    await page.waitForTimeout(20000);

    // Take screenshot to see result
    await page.screenshot({ path: './screenshots/evernote-2captcha.png' });
    console.log('\nScreenshot saved: ./screenshots/evernote-2captcha.png');
    console.log('Current URL:', page.url());

    // Check for error messages
    const errorText = await page.locator('[class*="error"], [class*="Error"], [role="alert"]').allTextContents();
    if (errorText.length > 0) {
      console.log('\nError messages found:');
      errorText.forEach(e => console.log('  -', e));
    }

    // Get all visible text
    const pageText = await page.locator('body').textContent();
    console.log('\nPage contains:');
    console.log(pageText?.slice(0, 500));

  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
