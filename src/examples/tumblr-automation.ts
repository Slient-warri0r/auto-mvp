/**
 * Tumblr Automation - Login, Register, and Post using Playwright + AdsPower
 *
 * Usage:
 *   npx tsx src/examples/tumblr-automation.ts [action]
 *
 * Actions:
 *   login    - Login to Tumblr
 *   register - Register new account
 *   post     - Create a new post
 *   all      - Full flow: register -> login -> post
 */

import { AdsPowerConnector } from '../core/adspower-connector.js';

const EMAIL = 'lpt.isocial@gmail.com';
const EMAIL_APP_PASSWORD = 'kuygfwmnkmjcwycj';

async function getVerificationCodeFromEmail(): Promise<string | null> {
  console.log('📧 Email verification required - please check your email manually');
  console.log('Waiting 30 seconds for you to check...');
  await new Promise(resolve => setTimeout(resolve, 30000));
  return null;
}

async function login(page: any): Promise<boolean> {
  console.log('\n--- LOGIN ---');
  await page.goto('https://www.tumblr.com/login', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: './screenshots/tumblr-login.png' });

  // Fill email
  const emailInput = page.locator('input[name="email"], input[type="email"]').first();
  if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await emailInput.fill(EMAIL);
    console.log('Filled email');
  }

  // Click next
  const nextBtn = page.locator('button[type="submit"], button:has-text("Next"), button:has-text("Log in")').first();
  if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await nextBtn.click();
    await page.waitForTimeout(2000);
  }

  await page.screenshot({ path: './screenshots/tumblr-login-pw.png' });

  // Fill password
  const pwInput = page.locator('input[name="password"], input[type="password"]').first();
  if (await pwInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await pwInput.fill(EMAIL_APP_PASSWORD);
    console.log('Filled password');
  }

  // Submit
  const submitBtn = page.locator('button[type="submit"], button:has-text("Log in")').first();
  if (await submitBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await submitBtn.click();
    await page.waitForTimeout(3000);
  }

  await page.screenshot({ path: './screenshots/tumblr-login-after.png' });
  console.log('Login completed');

  return page.url().includes('tumblr.com') && !page.url().includes('login');
}

async function register(page: any): Promise<boolean> {
  console.log('\n--- REGISTER ---');
  await page.goto('https://www.tumblr.com/register', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: './screenshots/tumblr-register.png' });

  // Generate unique email/nickname
  const timestamp = Date.now();
  const nickname = `user${timestamp % 1000000}`;
  const registerEmail = EMAIL;

  console.log(`Registering: ${registerEmail}, nick: ${nickname}`);

  // Fill form
  const emailInput = page.locator('input[name="email"], input[type="email"]').first();
  const nickInput = page.locator('input[name="nickname"], input[name="username"]').first();

  if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await emailInput.fill(registerEmail);
    console.log('Filled email');
  }

  if (await nickInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await nickInput.fill(nickname);
    console.log('Filled nickname');
  }

  // Click next/submit
  const nextBtn = page.locator('button[type="submit"], button:has-text("Sign up"), button:has-text("Next")').first();
  if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await nextBtn.click();
    await page.waitForTimeout(3000);
  }

  await page.screenshot({ path: './screenshots/tumblr-register-after.png' });

  // Check if verification needed
  const url = page.url();
  if (url.includes('verify') || url.includes('confirm')) {
    console.log('\n📧 Email verification required!');
    const code = await getVerificationCodeFromEmail();
    if (code) {
      console.log(`Found code: ${code}`);

      const codeInput = page.locator('input[name*="code"], input[name*="verification"]').first();
      if (await codeInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await codeInput.fill(code);
        console.log('Filled verification code');

        const verifyBtn = page.locator('button[type="submit"]').first();
        if (await verifyBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
          await verifyBtn.click();
          await page.waitForTimeout(2000);
        }
      }
    }
  }

  await page.screenshot({ path: './screenshots/tumblr-register-final.png' });
  return true;
}

async function post(page: any): Promise<boolean> {
  console.log('\n--- POST ---');
  await page.goto('https://www.tumblr.com/new/text', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: './screenshots/tumblr-post.png' });

  // Find post content area
  const contentArea = page.locator('.editor, .post-content, textarea[name="content"], [contenteditable="true"]').first();
  if (await contentArea.isVisible({ timeout: 3000 }).catch(() => false)) {
    await contentArea.click();

    // Try different ways to fill
    try {
      await contentArea.fill('Xin chào! Đây là bài viết tự động từ browser automation SDK 🚀 #automation #playwright');
    } catch {
      await page.keyboard.type('Xin chào! Đây là bài viết tự động từ browser automation SDK 🚀 #automation #playwright');
    }
    console.log('Filled post content');
  } else {
    console.log('Could not find post content area');
    // Try clicking body as fallback
    await page.locator('body').click();
    await page.keyboard.type('Xin chào! Đây là bài viết tự động từ browser automation SDK 🚀');
    console.log('Typed post content via keyboard');
  }

  await page.waitForTimeout(1000);
  await page.screenshot({ path: './screenshots/tumblr-post-filled.png' });

  // Submit post
  const postBtn = page.locator('button:has-text("Post"), button:has-text("Publish"), [data-testid="post-button"]').first();
  if (await postBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await postBtn.click();
    console.log('✅ Clicked Post button!');
    await page.waitForTimeout(2000);
  } else {
    console.log('Post button not found, trying keyboard...');
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(2000);
  }

  await page.screenshot({ path: './screenshots/tumblr-post-done.png' });
  return true;
}

async function main() {
  const action = process.argv[2] || 'all';
  const profileId = process.env.ADSPOWER_PROFILE_ID || 'k15xkcrv';

  const connector = new AdsPowerConnector({
    profileId,
    apiHost: process.env.ADSPOWER_API_HOST || 'http://local.adspower.net:50325',
  });

  try {
    console.log(`🚀 Tumblr Automation - Action: ${action}`);
    console.log('Connecting to AdsPower...');
    const page = await connector.connect();
    console.log('Connected!');

    // Clear cookies for fresh start
    await page.context().clearCookies();

    switch (action) {
      case 'login':
        await login(page);
        break;
      case 'register':
        await register(page);
        break;
      case 'post':
        await post(page);
        break;
      case 'all':
      default:
        await register(page);
        await page.waitForTimeout(2000);
        await login(page);
        await page.waitForTimeout(2000);
        await post(page);
        break;
    }

    console.log('\n✅ Automation completed!');
    console.log('Screenshots: ./screenshots/tumblr-*.png');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    console.log('\nBrowser stays open. Press Ctrl+C to exit.');
    await new Promise(() => {});
  }
}

main().catch(console.error);
