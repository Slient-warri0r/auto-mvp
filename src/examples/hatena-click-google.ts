/**
 * Click Google button on Hatena registration
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Click Google Button ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to registration
    console.log('1. Going to registration...');
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Click Google button using JavaScript
    console.log('2. Finding Google button...');

    const clicked = await page.evaluate(() => {
      // Find all links and buttons
      const elements = document.querySelectorAll('a, button');
      for (const el of elements) {
        const text = el.textContent || '';
        const html = el.innerHTML || '';
        // Check if contains Google (icon or text)
        if (text.includes('Google') || html.includes('google') || html.includes('G logo')) {
          console.log('Found Google button:', el);
          (el as HTMLElement).click();
          return true;
        }
      }
      // Try finding by class or image
      const googleBtn = document.querySelector('[class*="google"], a[href*="google"]');
      if (googleBtn) {
        (googleBtn as HTMLElement).click();
        return true;
      }
      return false;
    });

    console.log(`   JS click result: ${clicked}`);

    if (!clicked) {
      // Fallback: click all OAuth buttons and find Google
      console.log('   Trying locator approach...');

      // Find the button with Google text (Thai)
      const buttons = await page.locator('a, button').all();
      for (const btn of buttons) {
        const text = await btn.textContent().catch(() => '');
        if (text && (text.includes('Google') || text.includes('ลงชื่อสมัครใช้ด้วย'))) {
          console.log(`   Found: "${text.slice(0, 50)}"`);
          await btn.click();
          console.log('   ✓ Clicked');
          break;
        }
      }
    }

    await page.waitForTimeout(5000);
    await page.screenshot({ path: './screenshots/hatena-google-click.png' });

    const url = page.url();
    console.log(`\nCurrent URL: ${url}`);

    if (url.includes('google.com') || url.includes('accounts.google')) {
      console.log('\n✅ Redirected to Google login!');
      console.log('Please login with Google account...');

      // Wait for completion
      for (let i = 0; i < 60; i++) {
        await page.waitForTimeout(2000);
        const newUrl = page.url();
        if (newUrl.includes('hatena.ne.jp') && !newUrl.includes('register')) {
          console.log('\n✅ OAuth complete!');
          break;
        }
        if (i % 15 === 14) console.log(`   waiting (${(i+1)*2}s)`);
      }
    } else {
      console.log('\nNot redirected to Google');
    }

    await page.screenshot({ path: './screenshots/hatena-google-final.png' });
    console.log(`\nFinal URL: ${page.url()}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-google-error.png' });
  } finally {
    console.log('\nBrowser open for 2 minutes...');
    await page.waitForTimeout(120000);
    await browser.close(false);
  }
}

main().catch(console.error);
