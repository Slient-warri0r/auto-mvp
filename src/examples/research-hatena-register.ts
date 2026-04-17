/**
 * Research Hatena Registration Process
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Hatena Registration Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to registration page
    console.log('1. Going to registration page...');
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/hatena-register-page.png' });
    console.log(`   URL: ${page.url()}`);

    // Find all form fields
    console.log('\n2. Registration form fields:');
    const inputs = await page.locator('input, select').all();
    for (const input of inputs) {
      const name = await input.getAttribute('name');
      const type = await input.getAttribute('type');
      const id = await input.getAttribute('id');
      const placeholder = await input.getAttribute('placeholder');
      const required = await input.getAttribute('required');
      if (type !== 'hidden') {
        console.log(`   - name="${name}" type="${type}" id="${id}" placeholder="${placeholder}" required=${required !== null}`);
      }
    }

    // Find submit buttons
    console.log('\n3. Buttons:');
    const buttons = await page.locator('button, input[type="submit"]').all();
    for (const btn of buttons) {
      const text = (await btn.textContent())?.trim();
      const type = await btn.getAttribute('type');
      const id = await btn.getAttribute('id');
      console.log(`   - "${text}" type="${type}" id="${id}"`);
    }

    // Check for OAuth options
    console.log('\n4. OAuth registration options:');
    const oauthLinks = await page.locator('a[href*="oauth"], a[href*="google"], a[href*="apple"], button:has-text("Google"), button:has-text("Apple")').all();
    for (const link of oauthLinks) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      console.log(`   - "${text}" -> ${href || 'button'}`);
    }

    // Check page content for instructions
    console.log('\n5. Page structure:');
    const headings = await page.locator('h1, h2, h3, label').all();
    for (const h of headings.slice(0, 15)) {
      const text = (await h.textContent())?.trim();
      if (text) console.log(`   - ${text}`);
    }

    // Scroll and check for more fields
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: './screenshots/hatena-register-scroll.png' });

    console.log('\nScreenshots saved.');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-register-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
