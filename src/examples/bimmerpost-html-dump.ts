/**
 * Dump HTML of required fields section
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  await browser.connectAdsPower(loadAdsPowerConfig());
  const page = browser.getPage();
  if (!page) throw new Error('No page');

  await page.goto('https://g05.bimmerpost.com/forums/register.php?do=register', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2000);

  // Get HTML of fieldsets
  const fieldsets = await page.locator('fieldset').all();
  console.log(`Found ${fieldsets.length} fieldsets\n`);

  for (let i = 0; i < fieldsets.length; i++) {
    const legend = await fieldsets[i].locator('legend').textContent().catch(() => 'no legend');
    console.log(`=== Fieldset ${i}: ${legend?.trim()} ===`);

    // Get inner HTML
    const html = await fieldsets[i].innerHTML();
    // Find all input/select/textarea elements
    const matches = html.match(/<(input|select|textarea)[^>]*>/gi) || [];
    for (const m of matches) {
      // Extract name and id
      const nameMatch = m.match(/name="([^"]+)"/);
      const idMatch = m.match(/id="([^"]+)"/);
      const typeMatch = m.match(/type="([^"]+)"/);
      if (nameMatch || idMatch) {
        console.log(`  name="${nameMatch?.[1] || ''}" id="${idMatch?.[1] || ''}" type="${typeMatch?.[1] || ''}"`)
      }
    }
    console.log('');
  }

  await browser.close(false);
}
main();
