/**
 * Hatena Registration via Google OAuth - Bypass CAPTCHA
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Hatena Registration via Google OAuth ===\n');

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
    await page.screenshot({ path: './screenshots/hatena-oauth-1.png' });

    // Click Google sign up button
    console.log('2. Clicking Google sign up...');
    const googleBtn = page.locator('a:has-text("Google"), button:has-text("Google")').first();

    if (await googleBtn.isVisible({ timeout: 3000 })) {
      await googleBtn.click();
      console.log('   ✓ Clicked Google button');
      await page.waitForTimeout(5000);

      const currentUrl = page.url();
      console.log(`   URL: ${currentUrl}`);
      await page.screenshot({ path: './screenshots/hatena-oauth-2.png' });

      // Check if Google login page
      if (currentUrl.includes('google.com') || currentUrl.includes('accounts.google')) {
        console.log('\n3. Google login page detected');
        console.log('   Please login with Google account in browser...');

        // Wait for Google auth to complete
        console.log('   Waiting for authentication (2 minutes)...');

        for (let i = 0; i < 60; i++) {
          await page.waitForTimeout(2000);
          const url = page.url();

          // Check if redirected back to Hatena
          if (url.includes('hatena.ne.jp') && !url.includes('register')) {
            console.log('\n✅ Google OAuth successful!');
            console.log(`   Final URL: ${url}`);
            await page.screenshot({ path: './screenshots/hatena-oauth-success.png' });
            break;
          }

          if (i % 10 === 9) {
            console.log(`   ... waiting (${(i + 1) * 2}s)`);
            await page.screenshot({ path: './screenshots/hatena-oauth-wait.png' });
          }
        }
      }
    } else {
      console.log('   Google button not found, trying alternative...');

      // Try clicking by text
      await page.click('text=Google').catch(() => {
        console.log('   Could not find Google sign up option');
      });
    }

    // Final state
    const finalUrl = page.url();
    console.log(`\nFinal URL: ${finalUrl}`);
    await page.screenshot({ path: './screenshots/hatena-oauth-final.png' });

    // Check if logged in
    const bodyText = await page.textContent('body') || '';
    if (bodyText.includes('ログアウト') || bodyText.includes('logout') || bodyText.includes('マイページ')) {
      console.log('\n✅ Successfully registered/logged in via Google!');
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-oauth-error.png' });
  } finally {
    console.log('\nBrowser stays open for 3 minutes...');
    await page.waitForTimeout(180000);
    await browser.close(false);
  }
}

main().catch(console.error);
