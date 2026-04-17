/**
 * Test Zepodcast post creation function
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
    await page.goto('https://zepodcast.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Check if logged in
    const pageContent = await page.textContent('body');
    const isLoggedIn = pageContent?.includes('Déconnexion') || pageContent?.includes('Mon compte');
    console.log(`Logged in: ${isLoggedIn}`);

    if (!isLoggedIn) {
      console.log('\n2. Need to login first...');
      // Click Connexion
      await page.locator('text=Connexion').first().click();
      await page.waitForTimeout(2000);

      // Check for login form
      const loginForm = await page.locator('#login_email').isVisible();
      if (loginForm) {
        console.log('Login form found. Please login manually or provide credentials.');
        await page.screenshot({ path: './screenshots/zepodcast-login.png' });
      }
    }

    // Look for post/article creation options
    console.log('\n3. Looking for post creation options...');

    // Check navigation menu
    const navLinks = await page.locator('nav a, header a, .menu a').all();
    console.log(`\nFound ${navLinks.length} navigation links:`);
    for (const link of navLinks.slice(0, 20)) {
      const text = await link.textContent();
      const href = await link.getAttribute('href');
      if (text?.trim()) {
        console.log(`  - "${text.trim()}" -> ${href}`);
      }
    }

    // Check for user menu / dashboard
    console.log('\n4. Looking for user dashboard...');
    const dashboardLinks = await page.locator('a[href*="dashboard"], a[href*="account"], a[href*="profile"], a[href*="admin"], a[href*="wp-admin"]').all();
    for (const link of dashboardLinks) {
      const text = await link.textContent();
      const href = await link.getAttribute('href');
      console.log(`  Dashboard link: "${text?.trim()}" -> ${href}`);
    }

    // Check for "Mon compte" or similar
    const accountLink = page.locator('text=Mon compte, text=My Account, text=Dashboard, text=Tableau de bord').first();
    if (await accountLink.isVisible()) {
      console.log('\n5. Clicking account/dashboard link...');
      await accountLink.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './screenshots/zepodcast-dashboard.png' });
      console.log('Dashboard screenshot saved');

      // Check for post creation
      const createLinks = await page.locator('a[href*="post"], a[href*="new"], a[href*="create"], a[href*="submit"], button:has-text("Créer"), button:has-text("Nouveau")').all();
      console.log(`\nPost creation links found: ${createLinks.length}`);
      for (const link of createLinks) {
        const text = await link.textContent();
        const href = await link.getAttribute('href');
        console.log(`  - "${text?.trim()}" -> ${href || 'button'}`);
      }
    }

    // Check page source for any post-related forms
    console.log('\n6. Checking for post-related elements...');
    const postElements = await page.locator('[class*="post"], [id*="post"], [name*="post"], form[action*="post"]').all();
    console.log(`Post-related elements: ${postElements.length}`);

    // Final screenshot
    await page.screenshot({ path: './screenshots/zepodcast-explore.png' });
    console.log('\nScreenshot saved: zepodcast-explore.png');

    console.log('\nKeeping browser open for manual inspection...');
    await new Promise(() => {});

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  }
}

main().catch(console.error);
