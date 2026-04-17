/**
 * Debug zepodcast registration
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
    console.log('1. Navigate to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    console.log('2. Click Inscription...');
    await page.locator('text=Inscription').first().click();
    await page.waitForTimeout(2000);

    // Screenshot the form
    await page.screenshot({ path: './screenshots/zepodcast-form.png' });
    console.log('Screenshot saved: zepodcast-form.png');

    // Check all input fields
    const inputs = await page.locator('input').all();
    console.log(`\nFound ${inputs.length} input fields:`);
    for (const input of inputs) {
      const name = await input.getAttribute('name');
      const type = await input.getAttribute('type');
      const placeholder = await input.getAttribute('placeholder');
      const id = await input.getAttribute('id');
      console.log(`  - name="${name}" type="${type}" id="${id}" placeholder="${placeholder}"`);
    }

  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
