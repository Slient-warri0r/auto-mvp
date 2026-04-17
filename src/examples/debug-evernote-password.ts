/**
 * Debug Evernote password step
 */
import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { PlaywrightElementDetector } from '../core/playwright-element-detector.js';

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
        console.log('Cookie banner dismissed');
        await page.waitForTimeout(1000);
      }
    } catch {}

    // Click Start for free
    console.log('Clicking Start for free...');
    await page.locator('text=Start for free').first().click({ force: true });
    await page.waitForTimeout(2000);

    // Click For my productivity
    console.log('Clicking For my productivity...');
    await page.locator('text=For my productivity').first().click();
    await page.waitForTimeout(2000);

    // Type email
    console.log('Typing email...');
    await page.fill('#email', 'test123@devwp.buzz');
    await page.waitForTimeout(1000);

    // Click Continue
    console.log('Clicking Continue...');
    await page.locator('button:has-text("Continue")').first().click();
    await page.waitForTimeout(3000);

    console.log('After Continue URL:', page.url());

    // Detect elements
    const detector = new PlaywrightElementDetector(page);
    const result = await detector.detectElements('register password');

    console.log(`\nTotal elements: ${result.elements.length}`);

    console.log('\nAll elements:');
    for (const el of result.elements) {
      console.log(`  - [${el.type}] "${el.label}" attrs:`, el.attributes);
    }

    // Take screenshot
    await page.screenshot({ path: './screenshots/evernote-password.png' });
    console.log('\nScreenshot saved: ./screenshots/evernote-password.png');

  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
