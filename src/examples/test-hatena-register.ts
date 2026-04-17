/**
 * Test Hatena Registration
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { GmailImapChecker, loadGmailConfig } from '../core/gmail-imap-checker.js';

async function main() {
  const timestamp = Date.now();
  const username = `testuser${timestamp.toString().slice(-8)}`;
  const password = 'TestPass123!';
  const email = `hatena-${timestamp}@devwp.buzz`;

  console.log('=== Hatena Registration Test ===\n');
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

  // Gmail checker
  const gmailConfig = loadGmailConfig();
  const emailChecker = gmailConfig ? new GmailImapChecker(gmailConfig) : null;

  try {
    // Go to registration page
    console.log('1. Going to registration page...');
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Fill form
    console.log('2. Filling registration form...');
    await page.fill('#username', username);
    console.log('   ✓ Username filled');

    await page.fill('#password', password);
    console.log('   ✓ Password filled');

    await page.fill('#email', email);
    console.log('   ✓ Email filled');

    // Uncheck announcement (optional, skip if fails)
    try {
      const checkbox = page.locator('#receive_announcement_mail');
      if (await checkbox.isChecked()) {
        await checkbox.click();
      }
    } catch {
      console.log('   - Checkbox skip');
    }

    await page.screenshot({ path: './screenshots/hatena-reg-filled.png' });
    console.log('   Screenshot: hatena-reg-filled.png');

    // Wait for CAPTCHA to be solved by 2captcha extension
    console.log('\n3. Waiting for CAPTCHA to be solved (60s)...');

    let captchaSolved = false;
    for (let i = 0; i < 30; i++) {
      await page.waitForTimeout(2000);

      // Check for solved captcha
      try {
        const recaptchaResponse = await page.locator('textarea[name="g-recaptcha-response"]').inputValue();
        if (recaptchaResponse && recaptchaResponse.length > 10) {
          captchaSolved = true;
          console.log('   ✓ CAPTCHA solved!');
          break;
        }
      } catch {
        // continue
      }

      if (i % 5 === 4) {
        console.log(`   ... waiting (${(i + 1) * 2}s)`);
      }
    }

    if (!captchaSolved) {
      console.log('   CAPTCHA not solved automatically');
      console.log('   Please solve CAPTCHA manually or check 2captcha extension');
      await page.screenshot({ path: './screenshots/hatena-reg-captcha.png' });

      // Wait more for manual solve
      console.log('\n   Waiting 30s more for manual CAPTCHA solve...');
      await page.waitForTimeout(30000);
    }

    // Submit
    console.log('\n4. Submitting registration...');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(5000);

    const currentUrl = page.url();
    console.log(`   URL after submit: ${currentUrl}`);
    await page.screenshot({ path: './screenshots/hatena-reg-submitted.png' });

    // Check result
    const bodyText = await page.textContent('body') || '';

    if (bodyText.includes('error') || bodyText.includes('Error') || bodyText.includes('エラー')) {
      console.log('\n❌ Registration error detected');
      console.log('   Check screenshot: hatena-reg-submitted.png');
    } else if (bodyText.includes('mail') || bodyText.includes('email') || bodyText.includes('メール') || currentUrl.includes('confirm')) {
      console.log('\n✅ Registration submitted! Verification email should be sent.');

      // Wait for verification email
      if (emailChecker) {
        console.log('\n5. Waiting for verification email...');

        const emailResult = await emailChecker.waitForVerification(email, {
          timeout: 120000,
          pollInterval: 10000,
          maxAge: 10,
        });

        if (emailResult.found) {
          console.log('\n✓ Verification email received!');
          console.log(`   Subject: ${emailResult.subject}`);
          console.log(`   From: ${emailResult.from}`);

          if (emailResult.link) {
            console.log(`   Link: ${emailResult.link}`);

            console.log('\n6. Clicking verification link...');
            await page.goto(emailResult.link, { waitUntil: 'networkidle', timeout: 30000 });
            await page.waitForTimeout(3000);
            await page.screenshot({ path: './screenshots/hatena-reg-verified.png' });

            console.log('\n✅ Account verified! Check screenshot: hatena-reg-verified.png');
          }
        } else {
          console.log('   No verification email received');
          console.log('   Check inbox manually');
        }
      }
    } else {
      console.log('\n⚠️ Registration status unclear');
      console.log('   Check screenshot: hatena-reg-submitted.png');
    }

    console.log('\n=== Summary ===');
    console.log(`Username: ${username}`);
    console.log(`Password: ${password}`);
    console.log(`Email: ${email}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-reg-error.png' });
  } finally {
    console.log('\nKeeping browser open for inspection...');
    // Keep open for manual check
    await new Promise(r => setTimeout(r, 30000));
    await browser.close(false);
  }
}

main().catch(console.error);
