/**
 * Zepodcast - Login via modal and check L'Atelier du Podcasteur
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast - Atelier du Podcasteur Test ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Navigate to homepage
    console.log('1. Going to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Click "Se connecter" to open login modal
    console.log('2. Clicking "Se connecter"...');
    await page.click('text=Se connecter');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-login-modal.png' });

    // Check for visible login form
    const loginEmailVisible = await page.locator('#login_email').isVisible();
    const loginEmailMobVisible = await page.locator('#login_email-mob').isVisible();
    console.log(`   Desktop form visible: ${loginEmailVisible}`);
    console.log(`   Mobile form visible: ${loginEmailMobVisible}`);

    // Use whichever form is visible
    const emailSelector = loginEmailVisible ? '#login_email' : '#login_email-mob';
    const passSelector = loginEmailVisible ? '#login_pass' : '#login_pass-mob';
    const buttonSelector = loginEmailVisible ? '#login_button' : '#login_button-mob';

    console.log('3. Filling login form...');
    await page.fill(emailSelector, username);
    await page.fill(passSelector, password);
    await page.screenshot({ path: './screenshots/zepodcast-login-filled2.png' });

    console.log('4. Submitting login...');
    await page.click(buttonSelector);
    await page.waitForTimeout(3000);

    // Check login status
    const bodyText = await page.textContent('body') || '';
    if (bodyText.includes('Déconnexion')) {
      console.log('   ✓ Login successful!');
    } else {
      console.log('   Login status unclear, continuing...');
    }
    await page.screenshot({ path: './screenshots/zepodcast-logged-in2.png' });

    // Now check L'ATELIER DU PODCASTEUR menu
    console.log('\n5. Exploring "L\'ATELIER DU PODCASTEUR"...');

    // Hover or click on the menu
    const atelierMenu = page.locator('text=L\'ATELIER DU PODCASTEUR').first();
    if (await atelierMenu.isVisible()) {
      await atelierMenu.hover();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: './screenshots/zepodcast-atelier-menu.png' });

      // Check for dropdown items
      const dropdownItems = await page.locator('.sub-menu a, .dropdown a, ul.menu ul a').all();
      console.log(`   Found ${dropdownItems.length} submenu items`);

      for (const item of dropdownItems) {
        const text = (await item.textContent())?.trim();
        const href = await item.getAttribute('href');
        if (text && href && !href.includes('voguerre') && !href.includes('1xbet')) {
          console.log(`   - "${text}" -> ${href}`);
        }
      }

      // Click on Atelier
      console.log('\n6. Clicking on Atelier menu...');
      await atelierMenu.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: './screenshots/zepodcast-atelier-page.png' });
      console.log(`   URL: ${page.url()}`);
    }

    // Look for any post/submission related links
    console.log('\n7. Looking for submission options...');
    const allLinks = await page.locator('a').all();
    const relevantLinks: string[] = [];

    for (const link of allLinks) {
      const text = (await link.textContent())?.trim().toLowerCase() || '';
      const href = (await link.getAttribute('href')) || '';

      const keywords = ['soumettre', 'submit', 'proposer', 'créer', 'nouveau', 'post', 'article', 'podcast', 'formulaire', 'contact'];
      const hasKeyword = keywords.some(kw => text.includes(kw) || href.includes(kw));

      if (hasKeyword && !href.includes('voguerre') && !href.includes('1xbet')) {
        const fullText = (await link.textContent())?.trim();
        const entry = `"${fullText}" -> ${href}`;
        if (!relevantLinks.includes(entry)) {
          relevantLinks.push(entry);
          console.log(`   ${entry}`);
        }
      }
    }

    // Try Forum link
    console.log('\n8. Checking Forum...');
    await page.click('text=Forum');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-forum.png' });
    console.log(`   Forum URL: ${page.url()}`);

    // Check if forum has post creation
    const forumLinks = await page.locator('a').all();
    for (const link of forumLinks.slice(0, 30)) {
      const text = (await link.textContent())?.trim().toLowerCase() || '';
      const href = (await link.getAttribute('href')) || '';
      if ((text.includes('nouveau') || text.includes('créer') || text.includes('topic') || text.includes('sujet')) && !href.includes('voguerre')) {
        const fullText = (await link.textContent())?.trim();
        console.log(`   Forum action: "${fullText}" -> ${href}`);
      }
    }

    console.log('\n=== Exploration Complete ===');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
