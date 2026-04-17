/**
 * Zepodcast - Final test with proper selectors
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast Final Test ===\n');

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
    await page.screenshot({ path: './screenshots/zp-step1-home.png' });

    // Scroll to top to make sure login link is visible
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);

    // Click login using JavaScript or specific non-mobile selector
    console.log('2. Opening login modal...');
    try {
      // Try desktop login link first
      await page.click('#login-link', { timeout: 5000 });
    } catch {
      // Try any Se connecter link with force
      await page.evaluate(() => {
        const links = document.querySelectorAll('a');
        for (const link of links) {
          if (link.textContent?.includes('Se connecter') && link.id !== 'login-link-mob') {
            (link as HTMLElement).click();
            return;
          }
        }
        // Fallback: click first one
        const first = document.querySelector('a[id*="login"]') as HTMLElement;
        if (first) first.click();
      });
    }
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zp-step2-modal.png' });

    // Find visible login form
    console.log('3. Finding login form...');
    const forms = ['#login_email', '#login_email-mob'];
    let usedForm = '';

    for (const selector of forms) {
      try {
        const visible = await page.locator(selector).isVisible({ timeout: 2000 });
        if (visible) {
          usedForm = selector.replace('_email', '');
          console.log(`   Using form: ${usedForm}`);
          break;
        }
      } catch {
        continue;
      }
    }

    if (!usedForm) {
      console.log('   No login form found, checking page state...');
      const bodyText = await page.textContent('body') || '';
      if (bodyText.includes('Déconnexion')) {
        console.log('   Already logged in!');
      } else {
        await page.screenshot({ path: './screenshots/zp-no-form.png' });
        console.log('   Screenshot saved: zp-no-form.png');
      }
    } else {
      // Fill and submit login
      console.log('4. Logging in...');
      await page.fill(`${usedForm}_email`, username);
      await page.fill(`${usedForm}_pass`, password);
      await page.click(`${usedForm}_button`);
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: './screenshots/zp-step3-afterlogin.png' });

    // Check login status
    const bodyText = await page.textContent('body') || '';
    const loggedIn = bodyText.includes('Déconnexion');
    console.log(`5. Logged in: ${loggedIn}`);

    // Explore L'Atelier du Podcasteur
    console.log('\n6. Exploring L\'Atelier du Podcasteur...');
    const atelierLink = page.locator('a:has-text("L\'ATELIER DU PODCASTEUR"), a:has-text("ATELIER")').first();

    if (await atelierLink.isVisible({ timeout: 3000 })) {
      // Hover to see submenu
      await atelierLink.hover();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: './screenshots/zp-step4-atelier-hover.png' });

      // Get submenu items
      const subItems = await page.locator('.sub-menu li a, .sf-menu ul li a, nav ul ul a').all();
      console.log(`   Submenu items: ${subItems.length}`);

      for (const item of subItems) {
        const text = (await item.textContent())?.trim();
        const href = await item.getAttribute('href');
        if (text && !href?.includes('voguerre') && !href?.includes('1xbet')) {
          console.log(`   - "${text}" -> ${href?.slice(0, 50)}`);
        }
      }

      // Click on Atelier
      await atelierLink.click();
      await page.waitForTimeout(2000);
      console.log(`   Atelier URL: ${page.url()}`);
      await page.screenshot({ path: './screenshots/zp-step5-atelier.png' });
    }

    // Check Forum
    console.log('\n7. Checking Forum...');
    await page.goto('https://zepodcast.com/forum/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zp-step6-forum.png' });
    console.log(`   Forum URL: ${page.url()}`);

    // Look for "new topic" or similar
    const newTopicBtn = await page.locator('a:has-text("Nouveau"), a:has-text("Créer"), button:has-text("Nouveau"), a[href*="new"], a[href*="topic"]').all();
    console.log(`   New topic buttons: ${newTopicBtn.length}`);
    for (const btn of newTopicBtn) {
      const text = (await btn.textContent())?.trim();
      const href = await btn.getAttribute('href');
      if (text) console.log(`   - "${text}" -> ${href || 'button'}`);
    }

    // Check Contact page for submission form
    console.log('\n8. Checking Contact page...');
    await page.goto('https://zepodcast.com/contact/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zp-step7-contact.png' });

    const forms2 = await page.locator('form').count();
    const textareas = await page.locator('textarea').count();
    console.log(`   Forms: ${forms2}, Textareas: ${textareas}`);

    console.log('\n=== Summary ===');
    console.log('Screenshots saved in ./screenshots/zp-*.png');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zp-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
