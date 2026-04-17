/**
 * Hatena Registration via Google OAuth
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Hatena Google Sign Up ===\n');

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
    await page.waitForTimeout(2000);

    // Find and click Google button (by icon/logo, not text)
    console.log('2. Clicking Google sign up...');

    // Try multiple selectors
    const googleSelectors = [
      'a[href*="google"]',
      'button:has(svg[aria-label*="Google"])',
      'a:has(img[alt*="Google"])',
      '.google-button',
      '[data-provider="google"]',
      // Click by position - Google button is usually second OAuth button
    ];

    let clicked = false;
    for (const sel of googleSelectors) {
      try {
        const btn = page.locator(sel).first();
        if (await btn.isVisible({ timeout: 1000 })) {
          await btn.click();
          clicked = true;
          console.log(`   ✓ Clicked: ${sel}`);
          break;
        }
      } catch {}
    }

    if (!clicked) {
      // Try clicking by finding Google logo image or icon
      console.log('   Trying to find Google button by image...');
      const allButtons = await page.locator('a, button').all();

      for (const btn of allButtons) {
        const html = await btn.innerHTML().catch(() => '');
        if (html.includes('google') || html.includes('Google') || html.includes('G ')) {
          await btn.click();
          clicked = true;
          console.log('   ✓ Found Google button by content');
          break;
        }
      }
    }

    if (!clicked) {
      // Last resort: click by coordinates (Google button position from screenshot)
      console.log('   Clicking by coordinates...');
      // Google button is at approximately y=647 based on screenshot layout
      await page.mouse.click(721, 647);
      clicked = true;
      console.log('   ✓ Clicked at coordinates');
    }

    await page.waitForTimeout(5000);
    await page.screenshot({ path: './screenshots/hatena-google-1.png' });

    const currentUrl = page.url();
    console.log(`   URL: ${currentUrl}`);

    // Check if on Google login page
    if (currentUrl.includes('google.com') || currentUrl.includes('accounts.google')) {
      console.log('\n3. Google login page!');
      console.log('   Please login with your Google account...');
      console.log('   Waiting 2 minutes...');

      for (let i = 0; i < 60; i++) {
        await page.waitForTimeout(2000);
        const url = page.url();

        if (url.includes('hatena.ne.jp') && !url.includes('oauth')) {
          console.log('\n✅ OAuth complete!');
          console.log(`   URL: ${url}`);
          await page.screenshot({ path: './screenshots/hatena-google-success.png' });
          break;
        }

        if (i % 15 === 14) {
          console.log(`   ... waiting (${(i + 1) * 2}s)`);
        }
      }
    } else {
      console.log('   Not redirected to Google');
      await page.screenshot({ path: './screenshots/hatena-google-noredirect.png' });
    }

    // Final state
    console.log(`\nFinal URL: ${page.url()}`);
    await page.screenshot({ path: './screenshots/hatena-google-final.png' });

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-google-error.png' });
  } finally {
    console.log('\nBrowser stays open for 2 minutes...');
    await page.waitForTimeout(120000);
    await browser.close(false);
  }
}

main().catch(console.error);
