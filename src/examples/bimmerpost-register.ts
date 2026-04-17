/**
 * Bimmerpost Forum - Register Account
 * With headless option for AdsPower
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { CaptchaSolver, extractRecaptchaSiteKey, injectRecaptchaToken } from '../core/captcha-solver.js';

async function main() {
  // Generate random username
  const randomStr = Math.random().toString(36).substring(2, 8);
  const username = `bmwfan${randomStr}`;
  const password = 'TestPass123!';
  const email = `${username}@devwp.buzz`;

  console.log('=== Bimmerpost Registration ===\n');
  console.log(`Username: ${username}`);
  console.log(`Password: ${password}`);
  console.log(`Email: ${email}\n`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();

  // Connect to AdsPower with headless mode (window hidden)
  // CAPTCHA auto-solved via 2captcha service
  await browser.connectAdsPower({
    ...adsConfig,
    headless: true,
    launchArgs: ['--window-position=-2000,-2000'],  // Move window off-screen
  });

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  // Window is hidden via --window-position=-2000,-2000 (off-screen)
  // Note: CDP minimize causes screenshot timeout (OS suspends render)
  console.log('[Browser] Window moved off-screen (headless mode)');

  try {
    // Go to registration page
    console.log('1. Going to registration page...');
    await page.goto('https://g05.bimmerpost.com/forums/register.php', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/bimmerpost-reg-1.png' });
    console.log(`   URL: ${page.url()}`);

    // Step 1: Agree to rules
    console.log('\n2. Agreeing to forum rules...');
    const agreeCheckbox = page.locator('#cb_rules_agree, input[name="agree"]');
    if (await agreeCheckbox.isVisible({ timeout: 3000 })) {
      await agreeCheckbox.check();
      console.log('   ✓ Checked agree checkbox');
    }

    // Click Register/Continue button
    const registerBtn = page.locator('input[type="submit"][value*="Register"], button:has-text("Register"), input[value="Register"]');
    if (await registerBtn.isVisible({ timeout: 3000 })) {
      await registerBtn.click();
      console.log('   ✓ Clicked Register button');
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: './screenshots/bimmerpost-reg-2.png' });
    console.log(`   URL: ${page.url()}`);

    // Step 2: Fill registration form
    console.log('\n3. Filling registration form...');

    // Username
    const usernameSelectors = ['input[name="username"]', '#username', 'input[name="user[username]"]'];
    for (const sel of usernameSelectors) {
      try {
        const el = page.locator(sel);
        if (await el.isVisible({ timeout: 2000 })) {
          await el.fill(username);
          console.log('   ✓ Username filled');
          break;
        }
      } catch {}
    }

    // Email
    const emailSelectors = ['input[name="email"]', '#email', 'input[name="user[email]"]', 'input[type="email"]'];
    for (const sel of emailSelectors) {
      try {
        const el = page.locator(sel);
        if (await el.isVisible({ timeout: 2000 })) {
          await el.fill(email);
          console.log('   ✓ Email filled');
          break;
        }
      } catch {}
    }

    // Confirm Email
    const confirmEmailSelectors = ['input[name="emailconfirm"]', 'input[name="email_confirm"]', '#emailconfirm'];
    for (const sel of confirmEmailSelectors) {
      try {
        const el = page.locator(sel);
        if (await el.isVisible({ timeout: 1000 })) {
          await el.fill(email);
          console.log('   ✓ Confirm email filled');
          break;
        }
      } catch {}
    }

    // Password
    const passwordSelectors = ['input[name="password"]', '#password', 'input[name="user[password]"]'];
    for (const sel of passwordSelectors) {
      try {
        const el = page.locator(sel);
        if (await el.isVisible({ timeout: 2000 })) {
          await el.fill(password);
          console.log('   ✓ Password filled');
          break;
        }
      } catch {}
    }

    // Confirm Password
    const confirmPwdSelectors = ['input[name="passwordconfirm"]', 'input[name="password_confirm"]', '#passwordconfirm'];
    for (const sel of confirmPwdSelectors) {
      try {
        const el = page.locator(sel);
        if (await el.isVisible({ timeout: 1000 })) {
          await el.fill(password);
          console.log('   ✓ Confirm password filled');
          break;
        }
      } catch {}
    }

    // Fill Additional Required Information (profiles)
    console.log('\n   Filling additional fields...');

    // Car field - text input (required) - "tell your own (brand & model)"
    const carSelectors = [
      'input[name*="userfield"][name*="1"]',
      'input[name*="field1"]',
      'input#userfield0001',
      'input[placeholder*="brand"]',
      'fieldset:has-text("Additional Required") input:first-of-type',
    ];
    for (const sel of carSelectors) {
      try {
        const carInput = page.locator(sel).first();
        if (await carInput.isVisible({ timeout: 1000 }).catch(() => false)) {
          await carInput.fill('BMW G05 X5 xDrive40i');
          console.log('   ✓ Car filled: BMW G05 X5 xDrive40i');
          break;
        }
      } catch {}
    }

    // Location field (text input)
    const locationSelectors = [
      'input[name*="userfield"][name*="2"]',
      'input[name*="field2"]',
      'input#userfield0002',
      'fieldset:has-text("Additional Required") input:nth-of-type(2)',
    ];
    for (const sel of locationSelectors) {
      try {
        const locInput = page.locator(sel).first();
        if (await locInput.isVisible({ timeout: 1000 }).catch(() => false)) {
          await locInput.fill('California, USA');
          console.log('   ✓ Location filled: California, USA');
          break;
        }
      } catch {}
    }

    // Full page screenshot
    await page.screenshot({ path: './screenshots/bimmerpost-reg-3.png', fullPage: true });

    // Check for reCAPTCHA (Bimmerpost uses Google reCAPTCHA)
    console.log('\n4. Checking for reCAPTCHA...');

    const recaptchaDiv = page.locator('.g-recaptcha, div[data-sitekey]').first();

    if (await recaptchaDiv.isVisible({ timeout: 3000 }).catch(() => false)) {
      console.log('   ⚠️ Google reCAPTCHA detected');

      // Extract siteKey
      const siteKey = await extractRecaptchaSiteKey(page);
      console.log(`   Site key: ${siteKey?.substring(0, 30)}...`);

      // Try auto-solve via 2captcha/anticaptcha if API key configured
      const solver = new CaptchaSolver();
      const balance = await solver.getBalance();

      if (balance !== null && balance > 0 && siteKey) {
        console.log(`   ✓ CAPTCHA service balance: $${balance.toFixed(3)}`);
        console.log('   Sending to CAPTCHA solving service...');

        const result = await solver.solveRecaptchaV2({
          siteKey,
          pageUrl: page.url(),
        });

        if (result.success && result.token) {
          console.log('   ✓ CAPTCHA solved via service!');
          await injectRecaptchaToken(page, result.token);
          await page.waitForTimeout(1000);
        } else {
          console.log(`   ✗ Auto-solve failed: ${result.error}`);
          console.log('   Falling back to manual solve...');
          await waitForManualCaptcha(page);
        }
      } else {
        // No API key or no balance - wait for manual solve
        if (balance === null) {
          console.log('   No CAPTCHA API key configured (set CAPTCHA_API_KEY env var)');
        } else if (balance <= 0) {
          console.log('   CAPTCHA service balance is zero');
        }
        console.log('   Waiting for manual CAPTCHA solve...');
        await waitForManualCaptcha(page);
      }
    } else {
      console.log('   ✓ No CAPTCHA detected');
    }

    // Helper function for manual CAPTCHA wait
    async function waitForManualCaptcha(p: typeof page) {
      if (!p) return;
      console.log('   Waiting 90s for manual solve...');
      for (let i = 0; i < 45; i++) {
        await p.waitForTimeout(2000);
        try {
          const response = await p.locator('textarea[name="g-recaptcha-response"]').inputValue();
          if (response && response.length > 10) {
            console.log('   ✓ reCAPTCHA solved manually!');
            return;
          }
        } catch {}
        if (i % 15 === 14) console.log(`   ... waiting (${(i+1)*2}s)`);
      }
      console.log('   ⚠️ CAPTCHA not solved in time, continuing anyway...');
    }

    await page.screenshot({ path: './screenshots/bimmerpost-reg-4.png' });

    // Check ALL checkboxes on the form (Terms, rules, etc.)
    console.log('\n   Checking all required checkboxes...');
    const checkboxSelectors = [
      'input[name="agree"]',
      'input#cb_rules_agree',
      'input[name="coppa"]',
      'input[type="checkbox"][name*="agree"]',
      'input[type="checkbox"][name*="rules"]',
      'input[type="checkbox"][name*="terms"]',
    ];

    for (const sel of checkboxSelectors) {
      try {
        const checkboxes = await page.locator(sel).all();
        for (const cb of checkboxes) {
          if (await cb.isVisible({ timeout: 500 }).catch(() => false)) {
            const isChecked = await cb.isChecked();
            if (!isChecked) {
              await cb.check();
              const name = await cb.getAttribute('name') || 'unknown';
              console.log(`   ✓ Checked: ${name}`);
            }
          }
        }
      } catch {}
    }

    // Also scroll to bottom and check any visible checkboxes near submit button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    // Click any unchecked visible checkboxes
    const allCheckboxes = await page.locator('input[type="checkbox"]').all();
    for (const cb of allCheckboxes) {
      try {
        if (await cb.isVisible({ timeout: 200 }).catch(() => false)) {
          const isChecked = await cb.isChecked();
          if (!isChecked) {
            await cb.check();
            const name = await cb.getAttribute('name') || await cb.getAttribute('id') || 'checkbox';
            console.log(`   ✓ Checked additional: ${name}`);
          }
        }
      } catch {}
    }

    // Submit registration
    console.log('\n5. Submitting registration...');
    const submitSelectors = [
      'input[type="submit"][value*="Complete"]',
      'input[type="submit"][value*="Register"]',
      'button[type="submit"]',
      'input[name="submit"]',
    ];
    for (const sel of submitSelectors) {
      try {
        const btn = page.locator(sel).last();
        if (await btn.isVisible({ timeout: 2000 })) {
          await btn.click();
          console.log(`   ✓ Clicked submit: ${sel}`);
          break;
        }
      } catch {}
    }

    await page.waitForTimeout(5000);
    await page.screenshot({ path: './screenshots/bimmerpost-reg-result.png' });

    const resultUrl = page.url();
    const bodyText = await page.textContent('body') || '';
    console.log(`\n6. Result URL: ${resultUrl}`);

    if (bodyText.includes('Thank') || bodyText.includes('success') || bodyText.includes('email') || bodyText.includes('verify')) {
      console.log('\n✅ Registration submitted! Check email for verification.');
    } else if (bodyText.includes('error') || bodyText.includes('Error')) {
      console.log('\n❌ Registration may have failed - check screenshot');
    } else {
      console.log('\n⚠️ Check screenshot for result');
    }

    console.log('\n=== Account Info ===');
    console.log(`Username: ${username}`);
    console.log(`Password: ${password}`);
    console.log(`Email: ${email}`);

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/bimmerpost-reg-error.png' });
  } finally {
    console.log('\nBrowser stays open for 2 minutes...');
    await page.waitForTimeout(120000);
    await browser.close(false);
  }
}

main().catch(console.error);
