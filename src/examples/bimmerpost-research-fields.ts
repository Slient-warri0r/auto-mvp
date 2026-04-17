/**
 * Research Bimmerpost required fields
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Bimmerpost Fields Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    await page.goto('https://g05.bimmerpost.com/forums/register.php', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Agree and go to form
    const agreeCheckbox = page.locator('#cb_rules_agree, input[name="agree"]');
    if (await agreeCheckbox.isVisible({ timeout: 3000 })) {
      await agreeCheckbox.check();
      const registerBtn = page.locator('input[type="submit"][value*="Register"]');
      if (await registerBtn.isVisible({ timeout: 2000 })) {
        await registerBtn.click();
        await page.waitForTimeout(3000);
      }
    }

    console.log('URL:', page.url());

    // Find all SELECT elements
    console.log('\n=== SELECT ELEMENTS ===');
    const selects = await page.locator('select').all();
    for (let i = 0; i < selects.length; i++) {
      const sel = selects[i];
      const name = await sel.getAttribute('name') || '';
      const id = await sel.getAttribute('id') || '';
      const className = await sel.getAttribute('class') || '';

      console.log(`\n[Select ${i}]`);
      console.log(`  name: "${name}"`);
      console.log(`  id: "${id}"`);
      console.log(`  class: "${className}"`);

      // Get options
      const options = await sel.locator('option').all();
      console.log(`  options (${options.length}):`);
      for (let j = 0; j < Math.min(options.length, 10); j++) {
        const val = await options[j].getAttribute('value') || '';
        const text = (await options[j].textContent())?.trim() || '';
        console.log(`    [${j}] value="${val}" text="${text}"`);
      }
      if (options.length > 10) {
        console.log(`    ... and ${options.length - 10} more`);
      }
    }

    // Find Additional Required Information section
    console.log('\n=== ADDITIONAL REQUIRED FIELDS ===');
    const additionalSection = page.locator('fieldset:has-text("Additional Required Information")');
    if (await additionalSection.isVisible({ timeout: 2000 }).catch(() => false)) {
      const inputs = await additionalSection.locator('input, select, textarea').all();
      for (const input of inputs) {
        const tagName = await input.evaluate(el => el.tagName);
        const name = await input.getAttribute('name') || '';
        const id = await input.getAttribute('id') || '';
        const type = await input.getAttribute('type') || '';
        console.log(`  ${tagName} name="${name}" id="${id}" type="${type}"`);
      }
    }

    // Find error messages if any
    console.log('\n=== ERROR MESSAGES ===');
    const errorBox = page.locator('.standard_error, .panel, fieldset:has-text("error")').first();
    if (await errorBox.isVisible({ timeout: 1000 }).catch(() => false)) {
      const text = await errorBox.textContent();
      console.log(text?.substring(0, 500));
    }

    await page.screenshot({ path: './screenshots/bimmerpost-fields-research.png', fullPage: true });
    console.log('\nScreenshot saved');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    console.log('\nClosing in 5s...');
    await page.waitForTimeout(5000);
    await browser.close(false);
  }
}

main().catch(console.error);
