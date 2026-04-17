/**
 * Band.us - Register Account
 * Auto-fill signup form with CAPTCHA solving
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { CaptchaSolver, extractRecaptchaSiteKey, injectRecaptchaToken } from '../core/captcha-solver.js';
import { GmailImapChecker, loadGmailConfig } from '../core/gmail-imap-checker.js';

async function main() {
  // Generate random username
  const randomStr = Math.random().toString(36).substring(2, 8);
  const displayName = `User${randomStr}`;
  const password = 'TestPass123!';
  const email = `band${randomStr}@devwp.buzz`;

  console.log('=== Band.us Registration ===\n');
  console.log(`Display Name: ${displayName}`);
  console.log(`Password: ${password}`);
  console.log(`Email: ${email}\n`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();

  // Connect to AdsPower (headless mode - window off-screen)
  await browser.connectAdsPower({
    ...adsConfig,
    headless: true,
    launchArgs: ['--window-position=-2000,-2000'],
  });

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  console.log('[Browser] Window moved off-screen (headless mode)\n');

  try {
    // 1. Go directly to email signup page
    console.log('1. Going to email signup page...');
    await page.goto('https://auth.band.us/email_sign_up', {
      waitUntil: 'networkidle',
      timeout: 30000
    });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/band-reg-1.png' });
    console.log(`   URL: ${page.url()}`);

    // 2. Fill registration form
    console.log('\n2. Filling registration form...');

    // Email
    const emailInput = page.locator('input[name="email"], #input_email');
    if (await emailInput.isVisible({ timeout: 3000 })) {
      await emailInput.fill(email);
      console.log('   ✓ Email filled');
    }

    // Password
    const passwordInput = page.locator('input[name="password"], #pw');
    if (await passwordInput.isVisible({ timeout: 2000 })) {
      await passwordInput.fill(password);
      console.log('   ✓ Password filled');
    }

    // Display Name
    const nameInput = page.locator('input[name="name"], #input_name');
    if (await nameInput.isVisible({ timeout: 2000 })) {
      await nameInput.fill(displayName);
      console.log('   ✓ Display Name filled');
    }

    // Date of Birth (Year/Month/Day) - Simple Playwright approach
    console.log('\n   Filling date of birth...');

    // Helper to select from dropdown by index
    async function selectDateDropdown(dropdownIndex: number, value: string, name: string) {
      try {
        // Click outside first to close any open dropdowns
        await page.click('body', { position: { x: 100, y: 100 } });
        await page.waitForTimeout(200);

        // Click dropdown button
        const dropdown = page.locator('.uSelect').nth(dropdownIndex);
        const btn = dropdown.locator('button.selectedValue');
        await btn.click({ timeout: 5000 });
        await page.waitForTimeout(400);

        // Find ul inside this dropdown (not any visible ul)
        const ul = dropdown.locator('ul');
        const items = ul.locator('li');
        const count = await items.count();
        console.log(`   ${name} dropdown has ${count} options`);

        for (let i = 0; i < count; i++) {
          const text = await items.nth(i).textContent();
          if (text?.trim() === value) {
            await items.nth(i).click();
            console.log(`   ✓ ${name}: ${value}`);
            await page.waitForTimeout(300);
            return true;
          }
        }
        console.log(`   ✗ ${name}: ${value} not found`);
        return false;
      } catch (e) {
        console.log(`   ✗ ${name} error:`, (e as Error).message?.substring(0, 50));
        return false;
      }
    }

    // Select Year: 1990 (first .uSelect, index 0)
    await selectDateDropdown(0, '1990', 'Year');

    // Select Month: 6 (second .uSelect, index 1)
    await selectDateDropdown(1, '6', 'Month');

    // Select Day: 15 (third .uSelect, index 2)
    await selectDateDropdown(2, '15', 'Day');

    await page.screenshot({ path: './screenshots/band-reg-2.png' });

    // 3. Check for reCAPTCHA
    console.log('\n3. Checking for CAPTCHA...');

    // Check for invisible reCAPTCHA
    const recaptchaDiv = page.locator('.g-recaptcha, div[data-sitekey], [data-callback]').first();
    const hasRecaptcha = await recaptchaDiv.isVisible({ timeout: 2000 }).catch(() => false);

    // Also check for reCAPTCHA in iframe
    const recaptchaIframe = page.locator('iframe[src*="recaptcha"]').first();
    const hasRecaptchaIframe = await recaptchaIframe.isVisible({ timeout: 1000 }).catch(() => false);

    if (hasRecaptcha || hasRecaptchaIframe) {
      console.log('   ⚠️ reCAPTCHA detected');

      const siteKey = await extractRecaptchaSiteKey(page);
      if (siteKey) {
        console.log(`   Site key: ${siteKey.substring(0, 30)}...`);

        const solver = new CaptchaSolver();
        const balance = await solver.getBalance();

        if (balance !== null && balance > 0) {
          console.log(`   ✓ CAPTCHA service balance: $${balance.toFixed(3)}`);
          console.log('   Sending to CAPTCHA solving service...');

          const result = await solver.solveRecaptchaV2({
            siteKey,
            pageUrl: page.url(),
          });

          if (result.success && result.token) {
            console.log('   ✓ CAPTCHA solved!');
            await injectRecaptchaToken(page, result.token);
            await page.waitForTimeout(1000);
          } else {
            console.log(`   ✗ Auto-solve failed: ${result.error}`);
          }
        }
      }
    } else {
      console.log('   ✓ No visible CAPTCHA (may be invisible reCAPTCHA on submit)');
    }

    await page.screenshot({ path: './screenshots/band-reg-3.png' });

    // 4. Submit registration
    console.log('\n4. Submitting registration...');

    const submitSelectors = [
      'button:has-text("ตกลง")',
      'button:has-text("Agree")',
      'button:has-text("Sign up")',
      'button:has-text("Submit")',
      'button[type="submit"]',
      'input[type="submit"]',
    ];

    for (const sel of submitSelectors) {
      try {
        const btn = page.locator(sel).first();
        if (await btn.isVisible({ timeout: 2000 })) {
          // Check if button is enabled
          const isDisabled = await btn.isDisabled();
          console.log(`   Found: ${sel} (disabled: ${isDisabled})`);

          if (!isDisabled) {
            await btn.click();
            console.log('   ✓ Clicked submit');
            break;
          }
        }
      } catch {}
    }

    await page.waitForTimeout(5000);
    await page.screenshot({ path: './screenshots/band-reg-4-result.png' });

    // 5. Check result
    console.log('\n5. Checking result...');
    const resultUrl = page.url();
    console.log(`   URL: ${resultUrl}`);

    const bodyText = await page.textContent('body') || '';

    // Check for success indicators
    if (resultUrl.includes('verify') || resultUrl.includes('confirm')) {
      console.log('\n✅ Registration submitted! Email verification required.');

      // 6. Auto-verify email
      console.log('\n6. Auto-verifying email...');

      const gmailConfig = loadGmailConfig();
      if (gmailConfig) {
        console.log('   ✓ Gmail IMAP configured');
        const emailChecker = new GmailImapChecker(gmailConfig);

        // Wait for verification email from Band
        console.log('   Waiting for verification email from Band...');
        const verification = await emailChecker.waitForVerification(email, {
          timeout: 120000, // 2 minutes
          pollInterval: 5000,
          fromContains: 'band',
          maxAge: 5,
        });

        if (verification.found && verification.code) {
          console.log(`   ✓ Verification code found: ${verification.code}`);

          // Enter verification code
          const codeInput = page.locator('input[type="text"], input[type="number"], input[name*="code"], input[name*="verify"]').first();
          if (await codeInput.isVisible({ timeout: 3000 })) {
            await codeInput.fill(verification.code);
            console.log('   ✓ Code entered');

            // Click verify/submit button
            const verifyBtn = page.locator('button:has-text("ตกลง"), button:has-text("Verify"), button:has-text("Submit"), button[type="submit"]').first();
            if (await verifyBtn.isVisible({ timeout: 2000 })) {
              await verifyBtn.click();
              console.log('   ✓ Clicked verify');
              await page.waitForTimeout(5000);
              await page.screenshot({ path: './screenshots/band-reg-5-verified.png' });

              const finalUrl = page.url();
              console.log(`   Final URL: ${finalUrl}`);

              if (!finalUrl.includes('verify') && !finalUrl.includes('error')) {
                console.log('\n🎉 REGISTRATION COMPLETE! Account verified.');
              }
            }
          }
        } else if (verification.found && verification.link) {
          console.log(`   ✓ Verification link found`);
          console.log(`   Opening verification link...`);
          await page.goto(verification.link, { waitUntil: 'networkidle', timeout: 30000 });
          await page.waitForTimeout(3000);
          await page.screenshot({ path: './screenshots/band-reg-5-verified.png' });
          console.log('\n🎉 REGISTRATION COMPLETE! Account verified via link.');
        } else {
          console.log('   ✗ No verification code/link found in email');
          console.log(`   Email content: ${verification.fullText?.substring(0, 200) || 'empty'}`);
        }
      } else {
        console.log('   ⚠️ Gmail not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD');
        console.log('   Manual verification required.');
      }

    } else if (bodyText.includes('success') || bodyText.includes('สำเร็จ')) {
      console.log('\n✅ Registration successful!');
    } else if (bodyText.includes('error') || bodyText.includes('ผิดพลาด')) {
      console.log('\n❌ Registration error detected');
      // Try to find error message
      const errorEl = page.locator('.error, [class*="error"], [class*="warning"]').first();
      if (await errorEl.isVisible({ timeout: 1000 }).catch(() => false)) {
        const errorText = await errorEl.textContent();
        console.log(`   Error: ${errorText}`);
      }
    } else if (bodyText.includes('captcha') || bodyText.includes('CAPTCHA')) {
      console.log('\n⚠️ CAPTCHA challenge appeared');
    } else {
      console.log('\n⚠️ Unknown result - check screenshot');
    }

    console.log('\n=== Account Info ===');
    console.log(`Display Name: ${displayName}`);
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);

  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: './screenshots/band-reg-error.png' });
  } finally {
    console.log('\nBrowser stays open for 30s...');
    await page.waitForTimeout(30000);
    await browser.close(false);
  }
}

main().catch(console.error);
