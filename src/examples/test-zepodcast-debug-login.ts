/**
 * Debug Zepodcast login - find correct selectors
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    console.log('1. Navigating to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Screenshot current state
    await page.screenshot({ path: './screenshots/zepodcast-home.png' });
    console.log('Screenshot: zepodcast-home.png');

    // Find all clickable elements in header/nav
    console.log('\n2. All links and buttons on page:');
    const elements = await page.locator('a, button').all();

    for (const el of elements.slice(0, 40)) {
      const text = (await el.textContent())?.trim().slice(0, 30);
      const href = await el.getAttribute('href');
      const className = await el.getAttribute('class');
      if (text && text.length > 0) {
        console.log(`   "${text}" -> ${href || className?.slice(0, 30) || 'button'}`);
      }
    }

    // Specifically look for login-related
    console.log('\n3. Login-related elements:');
    const loginSelectors = [
      'text=Connexion',
      'text=Login',
      'text=Se connecter',
      'a[href*="login"]',
      'a[href*="connexion"]',
      'a[href*="mon-compte"]',
      '.login',
      '#login',
      '[class*="login"]',
    ];

    for (const selector of loginSelectors) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          console.log(`   Found ${count} elements for: ${selector}`);
        }
      } catch {
        // ignore
      }
    }

    // Check body text for current state
    const bodyText = await page.textContent('body') || '';
    const isLoggedIn = bodyText.includes('Déconnexion') || bodyText.includes('Mon compte') || bodyText.includes('Logout');
    console.log(`\n4. Currently logged in: ${isLoggedIn}`);

    if (isLoggedIn) {
      console.log('   Already logged in! Looking for post features...');

      // Find Mon compte or similar
      const accountLink = await page.locator('a:has-text("Mon compte"), a:has-text("compte"), a:has-text("Profile")').first();
      if (await accountLink.isVisible()) {
        const href = await accountLink.getAttribute('href');
        console.log(`   Account link found: ${href}`);
        await accountLink.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: './screenshots/zepodcast-account-page.png' });
      }
    }

    // Try direct URL to login page
    console.log('\n5. Trying direct login page URL...');
    await page.goto('https://zepodcast.com/mon-compte/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-mon-compte.png' });
    console.log('Screenshot: zepodcast-mon-compte.png');

    // Check what's on this page
    const currentUrl = page.url();
    console.log(`Current URL: ${currentUrl}`);

    const forms = await page.locator('form').count();
    const inputs = await page.locator('input').all();
    console.log(`Forms: ${forms}, Inputs: ${inputs.length}`);

    for (const input of inputs.slice(0, 15)) {
      const name = await input.getAttribute('name');
      const type = await input.getAttribute('type');
      const id = await input.getAttribute('id');
      console.log(`   Input: name="${name}" type="${type}" id="${id}"`);
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
