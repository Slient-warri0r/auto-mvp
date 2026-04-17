/**
 * Test full registration flow with email verification
 * Uses MiniMax AI for automation + Gmail IMAP for email checking
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { PlaywrightElementDetector } from '../core/playwright-element-detector.js';
import { MiniMaxTextAnalyzer } from '../core/minimax-text-analyzer.js';
import { GmailImapChecker, loadGmailConfig } from '../core/gmail-imap-checker.js';

async function main() {
  const testEmail = `test-${Date.now()}@devwp.buzz`;
  const testPassword = 'TestPass123!';

  console.log('=== Registration Test with Email Verification ===');
  console.log(`Email: ${testEmail}`);
  console.log(`Password: ${testPassword}`);
  console.log('');

  // Setup Gmail checker
  const gmailConfig = loadGmailConfig();
  if (!gmailConfig) {
    console.error('Gmail config not found. Set GMAIL_USER and GMAIL_APP_PASSWORD');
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

  // Setup MiniMax analyzer
  const minimax = new MiniMaxTextAnalyzer(process.env.MINIMAX_API_KEY!);
  const detector = new PlaywrightElementDetector(page);

  const prompt = `Register a new account with email ${testEmail} and password ${testPassword}`;
  const actionHistory: string[] = [];
  let stepCount = 0;
  const maxSteps = 15;

  try {
    // Navigate to zepodcast.com
    console.log('1. Navigating to zepodcast.com...');
    await page.goto('https://zepodcast.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Dismiss cookie banner if present
    await browser.dismissCookieBanner();

    // Automation loop
    while (stepCount < maxSteps) {
      stepCount++;
      console.log(`\n--- Step ${stepCount}/${maxSteps} ---`);

      const currentUrl = page.url();
      console.log(`URL: ${currentUrl}`);

      // Detect elements
      const result = await detector.detectElements(prompt);
      console.log(`Found ${result.elements.length} elements`);

      if (result.elements.length === 0) {
        console.log('No elements found, waiting...');
        await page.waitForTimeout(2000);
        continue;
      }

      // Get AI decision
      const decision = await minimax.analyzeAndDecide(
        result.elements,
        prompt,
        actionHistory,
        currentUrl
      );

      console.log(`AI Decision: ${decision.reasoning}`);

      if (decision.isComplete) {
        console.log('\n=== Registration Complete ===');
        break;
      }

      if (!decision.action) {
        console.log('No action suggested, waiting...');
        await page.waitForTimeout(2000);
        continue;
      }

      // Execute action
      const action = decision.action;
      const target = action.target;
      const [x, y] = [
        target.bbox[0] + target.bbox[2] / 2,
        target.bbox[1] + target.bbox[3] / 2,
      ];

      if (action.type === 'click') {
        console.log(`Clicking: "${target.label}" at (${Math.round(x)}, ${Math.round(y)})`);
        await page.mouse.click(x, y);
        actionHistory.push(`Clicked "${target.label}"`);
      } else if (action.type === 'type' && action.value) {
        console.log(`Typing in: "${target.label}"`);
        await page.mouse.click(x, y);
        await page.waitForTimeout(300);
        await page.keyboard.type(action.value, { delay: 50 });
        actionHistory.push(`Typed "${action.value.slice(0, 20)}..." in "${target.label}"`);
      }

      await page.waitForTimeout(1500);

      // Screenshot after each step
      await page.screenshot({ path: `./screenshots/step-${stepCount}.png` });
    }

    // Wait a bit for registration to complete
    console.log('\nWaiting for registration to complete...');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/registration-result.png' });

    // Check for verification email
    console.log('\n=== Checking for Verification Email ===');
    console.log(`Looking for emails to: ${testEmail}`);

    const emailResult = await emailChecker.waitForVerification(testEmail, {
      timeout: 120000, // 2 minutes
      pollInterval: 10000, // Check every 10 seconds
      maxAge: 10, // Only check emails from last 10 minutes
    });

    if (emailResult.found) {
      console.log('\nVerification email received!');
      console.log(`  Subject: ${emailResult.subject}`);
      console.log(`  From: ${emailResult.from}`);
      if (emailResult.code) {
        console.log(`  Verification Code: ${emailResult.code}`);
      }
      if (emailResult.link) {
        console.log(`  Verification Link: ${emailResult.link}`);

        // Optionally navigate to verification link
        console.log('\nNavigating to verification link...');
        await page.goto(emailResult.link, { waitUntil: 'networkidle', timeout: 30000 });
        await page.screenshot({ path: './screenshots/verification-complete.png' });
        console.log('Verification page screenshot saved');
      }
    } else {
      console.log('\nNo verification email received within timeout');
      console.log('This might mean:');
      console.log('  1. Email forwarding not set up correctly');
      console.log('  2. Site does not send verification emails');
      console.log('  3. Email is delayed');
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/error.png' });
  } finally {
    console.log('\nClosing browser...');
    await browser.close(false);
  }
}

main().catch(console.error);
