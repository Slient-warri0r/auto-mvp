/**
 * Direct zepodcast registration test (no AI detection)
 * Uses direct Playwright selectors + Gmail IMAP verification
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { GmailImapChecker, loadGmailConfig } from '../core/gmail-imap-checker.js';

async function main() {
  const testEmail = `test-${Date.now()}@devwp.buzz`;
  const testPassword = 'TestPass123!';
  const testUsername = `user${Date.now()}`;

  console.log('=== Zepodcast Direct Registration Test ===');
  console.log(`Email: ${testEmail}`);
  console.log(`Username: ${testUsername}`);
  console.log('');

  // Setup Gmail checker
  const gmailConfig = loadGmailConfig();
  if (!gmailConfig) {
    console.error('Gmail config not found');
    process.exit(1);
  }
  const emailChecker = new GmailImapChecker(gmailConfig);

  // Setup browser
  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Navigate
    console.log('1. Navigating to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Click Inscription
    console.log('2. Clicking Inscription...');
    await page.locator('text=Inscription').first().click();
    await page.waitForTimeout(2000);

    // Fill form
    console.log('3. Filling registration form...');

    await page.fill('#username', testUsername);
    console.log('   - Username filled');

    await page.fill('#email', testEmail);
    console.log('   - Email filled');

    await page.fill('#passw1', testPassword);
    console.log('   - Password filled');

    await page.fill('#passw2', testPassword);
    console.log('   - Confirm password filled');

    await page.screenshot({ path: './screenshots/zepodcast-filled.png' });

    // Submit
    console.log('4. Submitting form...');
    await page.click('#register');
    await page.waitForTimeout(5000);

    await page.screenshot({ path: './screenshots/zepodcast-submitted.png' });
    console.log('   Form submitted, screenshot saved');

    // Check page content
    const pageContent = await page.textContent('body');
    if (pageContent?.includes('erreur') || pageContent?.includes('error')) {
      console.log('\nRegistration may have failed. Check screenshot.');
    } else if (pageContent?.includes('succès') || pageContent?.includes('success') || pageContent?.includes('confirmation')) {
      console.log('\nRegistration appears successful!');
    }

    // Check for verification email
    console.log('\n=== Checking for Verification Email ===');
    console.log(`Waiting for email to: ${testEmail}`);
    console.log('Timeout: 2 minutes, checking every 10 seconds...\n');

    const emailResult = await emailChecker.waitForVerification(testEmail, {
      timeout: 120000,
      pollInterval: 10000,
      maxAge: 10,
    });

    if (emailResult.found) {
      console.log('Email received!');
      console.log(`  Subject: ${emailResult.subject}`);
      console.log(`  From: ${emailResult.from}`);
      console.log(`  Date: ${emailResult.date}`);

      if (emailResult.code) {
        console.log(`  Code: ${emailResult.code}`);
      }
      if (emailResult.link) {
        console.log(`  Link: ${emailResult.link}`);

        // Navigate to verification link
        console.log('\nOpening verification link...');
        await page.goto(emailResult.link, { waitUntil: 'networkidle', timeout: 30000 });
        await page.screenshot({ path: './screenshots/zepodcast-verified.png' });
        console.log('Verification complete! Screenshot saved.');
      }

      console.log('\nEmail content preview:');
      console.log(emailResult.fullText?.slice(0, 500));
    } else {
      console.log('No verification email received.');
      console.log('Checking all recent devwp.buzz emails...\n');

      // Check for any devwp.buzz emails
      const checkResult = await emailChecker.checkForEmail('devwp.buzz', {
        sinceDate: new Date(Date.now() - 30 * 60 * 1000),
      });

      if (checkResult.found) {
        console.log('Found a devwp.buzz email:');
        console.log(`  Subject: ${checkResult.subject}`);
        console.log(`  From: ${checkResult.from}`);
      } else {
        console.log('No emails to devwp.buzz domain found.');
        console.log('Please verify Cloudflare Email Routing is configured correctly.');
      }
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  } finally {
    console.log('\nDone. Browser stays open for inspection.');
    // Keep browser open
    await new Promise(() => {});
  }
}

main().catch(console.error);
