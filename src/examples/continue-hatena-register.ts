/**
 * Continue Hatena Registration - Click CAPTCHA and Submit
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Continue Hatena Registration ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Take screenshot of current state
    console.log('1. Current state:');
    await page.screenshot({ path: './screenshots/hatena-continue-1.png' });
    console.log(`   URL: ${page.url()}`);

    // Check if we're on the registration page
    if (!page.url().includes('register')) {
      console.log('   Not on registration page, navigating...');
      await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(3000);
    }

    // Try to click the reCAPTCHA checkbox
    console.log('\n2. Clicking reCAPTCHA checkbox...');

    try {
      // Method 1: Try iframe approach
      const captchaFrame = page.frameLocator('iframe[title*="reCAPTCHA"]');
      const checkbox = captchaFrame.locator('.recaptcha-checkbox-border, #recaptcha-anchor');

      if (await checkbox.isVisible({ timeout: 3000 })) {
        await checkbox.click();
        console.log('   ✓ Clicked reCAPTCHA checkbox via iframe');
        await page.waitForTimeout(3000);
      }
    } catch (e) {
      console.log('   Method 1 failed, trying method 2...');

      // Method 2: Click by coordinates
      try {
        const iframes = await page.locator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').all();
        if (iframes.length > 0) {
          const box = await iframes[0].boundingBox();
          if (box) {
            console.log(`   Found iframe at: ${JSON.stringify(box)}`);
            // Click center of the checkbox area (usually left side of iframe)
            await page.mouse.click(box.x + 30, box.y + box.height / 2);
            console.log('   ✓ Clicked at checkbox coordinates');
            await page.waitForTimeout(3000);
          }
        }
      } catch (e2) {
        console.log('   Method 2 failed:', e2);
      }
    }

    await page.screenshot({ path: './screenshots/hatena-continue-2.png' });

    // Wait for CAPTCHA to be solved (either auto or manual)
    console.log('\n3. Waiting for CAPTCHA solution...');
    console.log('   If image challenge appears, please solve it manually.');
    console.log('   Or wait for 2captcha extension to solve.');

    let captchaSolved = false;
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(2000);

      // Check for solved captcha response
      try {
        const response = await page.locator('textarea[name="g-recaptcha-response"]').inputValue();
        if (response && response.length > 10) {
          captchaSolved = true;
          console.log('   ✓ CAPTCHA solved!');
          break;
        }
      } catch {}

      // Check if submit button is enabled
      try {
        const submitBtn = page.locator('button:has-text("Confirm"), button[type="submit"]');
        const isDisabled = await submitBtn.getAttribute('disabled');
        if (isDisabled === null) {
          // Button might be enabled, check if captcha is done
          const checkmark = await page.locator('iframe[title*="reCAPTCHA"]').first().boundingBox();
          if (checkmark) {
            // Try to check if checkbox is checked
            const frame = page.frameLocator('iframe[title*="reCAPTCHA"]').first();
            const checked = await frame.locator('.recaptcha-checkbox-checked, [aria-checked="true"]').count();
            if (checked > 0) {
              captchaSolved = true;
              console.log('   ✓ CAPTCHA checkbox is checked!');
              break;
            }
          }
        }
      } catch {}

      if (i % 5 === 4) {
        console.log(`   ... waiting (${(i + 1) * 2}s)`);
        await page.screenshot({ path: './screenshots/hatena-continue-wait.png' });
      }
    }

    await page.screenshot({ path: './screenshots/hatena-continue-3.png' });

    // Try to submit if captcha is solved
    if (captchaSolved) {
      console.log('\n4. Submitting registration...');
      const submitBtn = page.locator('button:has-text("Confirm Form"), button[type="submit"]');
      await submitBtn.click();
      await page.waitForTimeout(5000);

      const newUrl = page.url();
      console.log(`   New URL: ${newUrl}`);
      await page.screenshot({ path: './screenshots/hatena-continue-result.png' });

      if (newUrl.includes('confirm') || newUrl.includes('verify') || newUrl.includes('complete')) {
        console.log('\n✅ Registration submitted successfully!');
        console.log('   Check email for verification link.');
      }
    } else {
      console.log('\n⚠️ CAPTCHA not solved within timeout');
      console.log('   Please solve the CAPTCHA manually in the browser.');
    }

    console.log('\n=== Account Info ===');
    console.log('Username: devhzvwmg');
    console.log('Password: TestPass123!');
    console.log('Email: devhzvwmg@devwp.buzz');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-continue-error.png' });
  } finally {
    console.log('\nBrowser stays open for 120s...');
    await page.waitForTimeout(120000);
    await browser.close(false);
  }
}

main().catch(console.error);
