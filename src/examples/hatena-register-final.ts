/**
 * Hatena Registration - Fill form and wait for manual CAPTCHA
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  // Account info
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  const randomStr = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const username = `dev${randomStr}`;
  const password = 'TestPass123!';
  const email = `${username}@devwp.buzz`;

  console.log('=== Hatena Registration ===\n');
  console.log(`Username: ${username}`);
  console.log(`Password: ${password}`);
  console.log(`Email: ${email}\n`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Navigate to registration
    console.log('1. Going to registration page...');
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Fill form
    console.log('2. Filling form...');
    await page.fill('#username', username);
    await page.waitForTimeout(1000);
    console.log('   ✓ Username');

    await page.fill('#password', password);
    await page.waitForTimeout(500);
    console.log('   ✓ Password');

    await page.fill('#email', email);
    await page.waitForTimeout(1500);
    console.log('   ✓ Email');

    // Check validation
    const usernameOk = await page.locator('text=is available').first().isVisible({ timeout: 2000 }).catch(() => false);
    console.log(`   Username available: ${usernameOk}`);

    await page.screenshot({ path: './screenshots/hatena-final-filled.png' });

    // Click CAPTCHA checkbox
    console.log('\n3. Clicking CAPTCHA...');
    try {
      const iframes = await page.locator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').all();
      if (iframes.length > 0) {
        const box = await iframes[0].boundingBox();
        if (box) {
          await page.mouse.click(box.x + 30, box.y + box.height / 2);
          console.log('   ✓ Clicked CAPTCHA checkbox');
        }
      }
    } catch (e) {
      console.log('   Could not click CAPTCHA automatically');
    }

    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/hatena-final-captcha.png' });

    // Wait for manual CAPTCHA solution
    console.log('\n4. Please solve CAPTCHA in browser...');
    console.log('   Waiting up to 3 minutes...\n');

    let solved = false;
    for (let i = 0; i < 90; i++) {
      await page.waitForTimeout(2000);

      // Check if solved
      try {
        const response = await page.locator('textarea[name="g-recaptcha-response"]').inputValue();
        if (response && response.length > 10) {
          solved = true;
          console.log('   ✓ CAPTCHA SOLVED!');
          break;
        }
      } catch {}

      // Also check for checkmark in iframe
      try {
        const frame = page.frameLocator('iframe[title*="reCAPTCHA"]').first();
        const checked = await frame.locator('[aria-checked="true"]').count();
        if (checked > 0) {
          solved = true;
          console.log('   ✓ CAPTCHA checkbox checked!');
          break;
        }
      } catch {}

      if (i % 10 === 9) {
        console.log(`   ... waiting (${(i + 1) * 2}s)`);
      }
    }

    if (!solved) {
      console.log('\n⚠️ CAPTCHA not solved. Keeping browser open...');
      console.log('   Solve CAPTCHA and click "Confirm Form" manually.\n');
    } else {
      // Submit form
      console.log('\n5. Submitting...');
      await page.click('button:has-text("Confirm Form"), button[type="submit"]');
      await page.waitForTimeout(5000);

      const url = page.url();
      console.log(`   URL: ${url}`);
      await page.screenshot({ path: './screenshots/hatena-final-result.png' });

      if (url.includes('confirm') || url.includes('sent') || url.includes('verify')) {
        console.log('\n✅ Registration submitted!');
        console.log('   Check email for verification link.');
      }
    }

    console.log('\n=== Account Info ===');
    console.log(`Username: ${username}`);
    console.log(`Password: ${password}`);
    console.log(`Email: ${email}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-final-error.png' });
  } finally {
    console.log('\nBrowser stays open for 5 minutes...');
    await page.waitForTimeout(300000);
    await browser.close(false);
  }
}

main().catch(console.error);
