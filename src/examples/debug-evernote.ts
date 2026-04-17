/**
 * Debug Evernote registration flow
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
    // Go to evernote using browser controller (handles cookie banner)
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

    // Find and click 'Start for free'
    const btn = await page.locator('text=Start for free').first();
    const href = await btn.getAttribute('href');
    console.log('Start for free href:', href);

    await btn.click({ force: true });
    console.log('Clicked Start for free, waiting for page...');
    await page.waitForTimeout(4000);

    console.log('After click URL:', page.url());

    // Detect elements on new page
    const detector = new PlaywrightElementDetector(page);
    const result = await detector.detectElements();

    console.log(`\nTotal elements: ${result.elements.length}`);
    console.log('\nINPUT elements:');
    for (const el of result.elements.filter(e => e.type === 'input')) {
      console.log(`  - "${el.label}" [${el.bbox.map(b => Math.round(b)).join(',')}]`);
      console.log(`    attributes:`, el.attributes);
    }

    console.log('\nBUTTON elements:');
    for (const el of result.elements.filter(e => e.type === 'button')) {
      console.log(`  - "${el.label}" [${el.bbox.map(b => Math.round(b)).join(',')}]`);
    }

    console.log('\nLINK elements:');
    for (const el of result.elements.filter(e => e.type === 'link')) {
      console.log(`  - "${el.label}" [${el.bbox.map(b => Math.round(b)).join(',')}]`);
    }

    // Take screenshot
    await page.screenshot({ path: './screenshots/evernote-register.png' });
    console.log('\nScreenshot saved: ./screenshots/evernote-register.png');

  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
