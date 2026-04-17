/**
 * Click Google Sign In iframe on Hatena
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Click Google Iframe ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Scroll to make OAuth buttons visible
    await page.evaluate(() => window.scrollTo(0, 400));
    await page.waitForTimeout(1000);

    // Find Google iframe
    console.log('1. Finding Google iframe...');
    const googleIframe = page.locator('iframe[src*="accounts.google.com"]');

    if (await googleIframe.isVisible({ timeout: 5000 })) {
      const box = await googleIframe.boundingBox();
      console.log(`   Found at: ${JSON.stringify(box)}`);

      if (box) {
        // Click center of iframe
        const clickX = box.x + box.width / 2;
        const clickY = box.y + box.height / 2;
        console.log(`   Clicking at (${clickX}, ${clickY})`);

        await page.mouse.click(clickX, clickY);
        console.log('   ✓ Clicked Google iframe');

        await page.waitForTimeout(5000);
        await page.screenshot({ path: './screenshots/hatena-google-iframe.png' });

        const url = page.url();
        console.log(`\n2. Current URL: ${url}`);

        // Check if Google login popup/redirect
        if (url.includes('google.com') || url.includes('accounts.google')) {
          console.log('\n✅ Redirected to Google!');
          console.log('   Please login with Google account...');

          // Wait for OAuth to complete
          for (let i = 0; i < 60; i++) {
            await page.waitForTimeout(2000);
            const newUrl = page.url();

            if (newUrl.includes('hatena.ne.jp') && !newUrl.includes('register')) {
              console.log('\n✅ OAuth complete!');
              console.log(`   Final URL: ${newUrl}`);
              await page.screenshot({ path: './screenshots/hatena-google-success.png' });
              break;
            }

            if (i % 15 === 14) {
              console.log(`   ... waiting (${(i + 1) * 2}s)`);
            }
          }
        } else {
          // Check for popup window
          const pages = page.context().pages();
          console.log(`   Open pages: ${pages.length}`);

          if (pages.length > 1) {
            console.log('   Found popup window!');
            const popup = pages[pages.length - 1];
            console.log(`   Popup URL: ${popup.url()}`);
            await popup.screenshot({ path: './screenshots/hatena-google-popup.png' });
          }
        }
      }
    } else {
      console.log('   Google iframe not found');

      // Try clicking by coordinates from debug output (783, 812)
      console.log('   Trying coordinates (783, 812)...');
      await page.mouse.click(783 + 160, 812 + 20); // Center of iframe area
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './screenshots/hatena-google-coord.png' });
    }

    console.log(`\nFinal URL: ${page.url()}`);
    await page.screenshot({ path: './screenshots/hatena-google-final.png' });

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
