/**
 * Zepodcast - Login and explore post creation
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast Post Creation Test ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go directly to login page
    console.log('1. Going to login page...');
    await page.goto('https://zepodcast.com/mon-compte/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Fill login
    console.log('2. Logging in...');
    await page.fill('#login_email', username);
    await page.fill('#login_pass', password);
    await page.click('#login_button');
    await page.waitForTimeout(3000);

    // Check if logged in
    await page.screenshot({ path: './screenshots/zepodcast-after-login.png' });
    const pageText = await page.textContent('body') || '';

    if (pageText.includes('Déconnexion') || pageText.includes('Bienvenue')) {
      console.log('   Login successful!');
    } else if (pageText.includes('erreur') || pageText.includes('incorrect')) {
      console.log('   Login failed! Check credentials.');
      return;
    }

    // Explore current page (should be account page after login)
    console.log('\n3. Exploring account page...');
    const currentUrl = page.url();
    console.log(`   URL: ${currentUrl}`);

    // Find all available menu items / actions
    const links = await page.locator('a').all();
    console.log('\n   Available links:');
    const seenHrefs = new Set<string>();

    for (const link of links) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      if (text && href && !seenHrefs.has(href) && !href.includes('voguerre') && !href.includes('1xbet')) {
        seenHrefs.add(href);
        if (text.length > 1 && text.length < 50) {
          console.log(`   - "${text}" -> ${href.slice(0, 60)}`);
        }
      }
    }

    // Look for submit/create post
    console.log('\n4. Looking for post creation features...');
    const postKeywords = ['soumettre', 'submit', 'créer', 'create', 'nouveau', 'new', 'article', 'post', 'écrire', 'podcast'];

    for (const kw of postKeywords) {
      const found = await page.locator(`a:has-text("${kw}")`).all();
      for (const el of found) {
        const text = (await el.textContent())?.trim();
        const href = await el.getAttribute('href');
        if (text && href && !href.includes('voguerre')) {
          console.log(`   Found "${kw}": "${text}" -> ${href}`);
        }
      }
    }

    // Try common WordPress URLs for post submission
    console.log('\n5. Checking WordPress submission pages...');
    const wpUrls = [
      'https://zepodcast.com/wp-admin/',
      'https://zepodcast.com/wp-admin/post-new.php',
      'https://zepodcast.com/soumettre/',
      'https://zepodcast.com/submit/',
      'https://zepodcast.com/soumettre-un-podcast/',
      'https://zepodcast.com/proposer-un-podcast/',
    ];

    for (const url of wpUrls) {
      try {
        console.log(`   Checking: ${url}`);
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
        await page.waitForTimeout(1000);

        const finalUrl = page.url();
        const title = await page.title();

        if (!finalUrl.includes('wp-login') && !finalUrl.includes('404')) {
          console.log(`   ✓ Accessible: ${title}`);
          await page.screenshot({ path: `./screenshots/zepodcast-${url.split('/').filter(Boolean).pop()}.png` });

          // Check for forms
          const forms = await page.locator('form').count();
          const textareas = await page.locator('textarea').count();
          const fileInputs = await page.locator('input[type="file"]').count();

          if (forms > 0 || textareas > 0) {
            console.log(`      Forms: ${forms}, Textareas: ${textareas}, File inputs: ${fileInputs}`);
          }
        } else {
          console.log(`   ✗ Redirected to: ${finalUrl.slice(0, 50)}`);
        }
      } catch (e: any) {
        console.log(`   ✗ Error: ${e.message?.slice(0, 50)}`);
      }
    }

    // Go back to mon-compte and look for profile/submission links
    console.log('\n6. Checking profile page for submission options...');
    await page.goto('https://zepodcast.com/mon-compte/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // Check all tabs/sections on profile
    const tabs = await page.locator('.tab, .menu-item, [role="tab"], nav a').all();
    console.log(`   Found ${tabs.length} navigation items`);

    for (const tab of tabs.slice(0, 15)) {
      const text = (await tab.textContent())?.trim();
      if (text && text.length > 1 && text.length < 30) {
        console.log(`   - Tab: "${text}"`);
      }
    }

    await page.screenshot({ path: './screenshots/zepodcast-final.png' });
    console.log('\n=== Done ===');
    console.log('Screenshots saved in ./screenshots/');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
