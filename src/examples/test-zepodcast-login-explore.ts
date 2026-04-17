/**
 * Login to Zepodcast and explore post creation
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  // Use the account we created
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast Login & Explore ===');
  console.log(`Username: ${username}`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Navigate
    console.log('\n1. Navigating to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Click Connexion
    console.log('2. Clicking Connexion...');
    await page.locator('text=Connexion').first().click();
    await page.waitForTimeout(2000);

    // Fill login form
    console.log('3. Filling login form...');
    await page.fill('#login_email', username);
    await page.fill('#login_pass', password);
    await page.screenshot({ path: './screenshots/zepodcast-login-filled.png' });

    // Submit login
    console.log('4. Submitting login...');
    await page.click('#login_button');
    await page.waitForTimeout(3000);

    // Check login result
    const currentUrl = page.url();
    const pageContent = await page.textContent('body') || '';
    console.log(`Current URL: ${currentUrl}`);

    if (pageContent.includes('erreur') || pageContent.includes('incorrect')) {
      console.log('Login failed!');
      await page.screenshot({ path: './screenshots/zepodcast-login-failed.png' });
      return;
    }

    console.log('5. Login successful! Exploring site...');
    await page.screenshot({ path: './screenshots/zepodcast-logged-in.png' });

    // Look for "Mon compte" or dashboard
    console.log('\n6. Looking for account/dashboard...');

    // Try clicking Mon compte
    const monCompte = page.locator('text=Mon compte').first();
    if (await monCompte.isVisible()) {
      console.log('   Found "Mon compte", clicking...');
      await monCompte.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: './screenshots/zepodcast-account.png' });
    }

    // Check current page for all links
    console.log('\n7. All available links:');
    const allLinks = await page.locator('a').all();
    const linkTexts = new Set<string>();
    for (const link of allLinks.slice(0, 50)) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      if (text && text.length > 1 && !linkTexts.has(text)) {
        linkTexts.add(text);
        console.log(`   - "${text}" -> ${href?.slice(0, 60)}`);
      }
    }

    // Look for post/article related links
    console.log('\n8. Searching for post-related features...');
    const postKeywords = ['post', 'article', 'soumettre', 'submit', 'créer', 'create', 'nouveau', 'new', 'écrire', 'write', 'publier', 'publish'];

    for (const keyword of postKeywords) {
      const elements = await page.locator(`a:has-text("${keyword}"), button:has-text("${keyword}")`).all();
      if (elements.length > 0) {
        console.log(`   Found "${keyword}": ${elements.length} elements`);
        for (const el of elements) {
          const text = await el.textContent();
          const href = await el.getAttribute('href');
          console.log(`      - "${text?.trim()}" -> ${href || 'button'}`);
        }
      }
    }

    // Try to find WordPress admin
    console.log('\n9. Checking for WordPress admin access...');
    await page.goto('https://zepodcast.com/wp-admin/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    const wpAdminUrl = page.url();
    console.log(`   WP Admin URL: ${wpAdminUrl}`);
    await page.screenshot({ path: './screenshots/zepodcast-wp-admin.png' });

    if (wpAdminUrl.includes('wp-admin') && !wpAdminUrl.includes('login')) {
      console.log('   Has WordPress admin access!');

      // Look for New Post
      const newPost = page.locator('a[href*="post-new"], #wp-admin-bar-new-content').first();
      if (await newPost.isVisible()) {
        console.log('   Found "New Post" option!');
      }
    } else {
      console.log('   No WordPress admin access (redirected to login or home)');
    }

    // Go back to main site and check profile page
    console.log('\n10. Checking profile page...');
    await page.goto('https://zepodcast.com/mon-compte/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-profile.png' });

    // Check all buttons and forms
    const buttons = await page.locator('button, input[type="submit"]').all();
    console.log(`\nFound ${buttons.length} buttons:`);
    for (const btn of buttons) {
      const text = await btn.textContent();
      const value = await btn.getAttribute('value');
      const name = await btn.getAttribute('name');
      if (text?.trim() || value) {
        console.log(`   - "${text?.trim() || value}" (name=${name})`);
      }
    }

    console.log('\n=== Exploration Complete ===');
    console.log('Screenshots saved in ./screenshots/');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
