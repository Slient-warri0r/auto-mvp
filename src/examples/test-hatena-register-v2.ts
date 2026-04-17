/**
 * Test Hatena Registration v2 - with validation handling
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  // Generate unique username with letters
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  const randomStr = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const username = `dev${randomStr}`;
  const password = 'TestPass123!';
  const email = `${username}@devwp.buzz`;

  console.log('=== Hatena Registration Test v2 ===\n');
  console.log(`Username: ${username}`);
  console.log(`Password: ${password}`);
  console.log(`Email: ${email}`);
  console.log('');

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
    await page.waitForTimeout(3000);

    // Fill form with validation check
    console.log('2. Filling form...');

    // Username
    await page.fill('#username', username);
    await page.waitForTimeout(1500);

    // Check username validation
    let usernameError = await page.locator('text=unavailable, text=already, text=invalid').first().isVisible({ timeout: 1000 }).catch(() => false);
    if (usernameError) {
      const errorText = await page.textContent('body');
      console.log('   ❌ Username validation error');
      // Try different username
      const newUsername = `hatena${randomStr}${Math.floor(Math.random() * 100)}`;
      console.log(`   Trying: ${newUsername}`);
      await page.fill('#username', '');
      await page.fill('#username', newUsername);
      await page.waitForTimeout(1500);
    } else {
      console.log('   ✓ Username OK');
    }

    // Password
    await page.fill('#password', password);
    await page.waitForTimeout(500);
    console.log('   ✓ Password filled');

    // Email
    await page.fill('#email', email);
    await page.waitForTimeout(1500);

    // Check email validation
    let emailError = await page.locator('text=unavailable, text=invalid').first().isVisible({ timeout: 1000 }).catch(() => false);
    if (emailError) {
      console.log('   ⚠️ Email may have validation issue');
      // Try Gmail
      const gmailEmail = `${username}test@gmail.com`;
      console.log(`   Note: Hatena may not accept custom domains`);
    } else {
      console.log('   ✓ Email OK');
    }

    await page.screenshot({ path: './screenshots/hatena-v2-filled.png' });

    // Check all validation messages
    console.log('\n3. Current validation messages:');
    const validationMsgs = await page.locator('.error, .validation-error, [class*="error"]').all();
    for (const msg of validationMsgs) {
      const text = (await msg.textContent())?.trim();
      if (text) console.log(`   - ${text}`);
    }

    // Check if button is enabled
    const submitBtn = page.locator('button[type="submit"]');
    const isDisabled = await submitBtn.getAttribute('disabled');
    console.log(`\n4. Submit button disabled: ${isDisabled !== null}`);

    // Try to solve CAPTCHA by clicking it
    console.log('\n5. Clicking CAPTCHA checkbox...');
    try {
      const captchaFrame = page.frameLocator('iframe[title*="reCAPTCHA"]');
      const checkbox = captchaFrame.locator('.recaptcha-checkbox-border, .recaptcha-checkbox');
      if (await checkbox.isVisible({ timeout: 3000 })) {
        await checkbox.click();
        console.log('   Clicked CAPTCHA checkbox');
        await page.waitForTimeout(5000);
      }
    } catch (e) {
      console.log('   Could not click CAPTCHA automatically');
    }

    // Wait for manual CAPTCHA solve
    console.log('\n6. Please solve CAPTCHA manually in browser...');
    console.log('   Waiting 60 seconds...');

    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(2000);

      // Check if captcha solved
      const btnDisabled = await submitBtn.getAttribute('disabled');
      if (btnDisabled === null) {
        console.log('   ✓ CAPTCHA solved! Button is now enabled.');
        break;
      }

      // Also check for captcha response
      try {
        const response = await page.locator('textarea[name="g-recaptcha-response"]').inputValue();
        if (response && response.length > 10) {
          console.log('   ✓ CAPTCHA response detected!');
          break;
        }
      } catch {}

      if (i % 5 === 4) {
        console.log(`   ... waiting (${(i + 1) * 2}s)`);
      }
    }

    await page.screenshot({ path: './screenshots/hatena-v2-captcha.png' });

    // Final check and submit
    const finalDisabled = await submitBtn.getAttribute('disabled');
    if (finalDisabled === null) {
      console.log('\n7. Submitting...');
      await submitBtn.click();
      await page.waitForTimeout(5000);

      const newUrl = page.url();
      console.log(`   New URL: ${newUrl}`);
      await page.screenshot({ path: './screenshots/hatena-v2-result.png' });

      if (newUrl.includes('confirm') || newUrl.includes('verify')) {
        console.log('\n✅ Registration submitted! Check email for verification.');
      }
    } else {
      console.log('\n⚠️ Cannot submit - button still disabled');
      console.log('   Possible issues:');
      console.log('   - CAPTCHA not solved');
      console.log('   - Validation errors on form');
    }

    console.log('\n=== Account Info ===');
    console.log(`Username: ${username}`);
    console.log(`Password: ${password}`);
    console.log(`Email: ${email}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-v2-error.png' });
  } finally {
    console.log('\nBrowser stays open for 60s...');
    await page.waitForTimeout(60000);
    await browser.close(false);
  }
}

main().catch(console.error);
