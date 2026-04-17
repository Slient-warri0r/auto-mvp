/**
 * Research Band.us Signup Flow
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Band.us Signup Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // 1. Go to Band.us
    console.log('1. Loading Band.us...');
    await page.goto('https://band.us', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    console.log(`   URL: ${page.url()}`);

    // 2. Click Sign Up button
    console.log('\n2. Looking for Sign Up button...');
    const signupSelectors = [
      'button:has-text("Sign Up")',
      'button:has-text("Sign up")',
      'a:has-text("Sign Up")',
      'a:has-text("Sign up")',
      'button._signupBtn',
      '[class*="signup"]',
    ];

    for (const sel of signupSelectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
          console.log(`   ✓ Found: ${sel}`);
          await el.click();
          console.log('   ✓ Clicked Sign Up');
          await page.waitForTimeout(3000);
          break;
        }
      } catch {}
    }

    await page.screenshot({ path: './screenshots/band-signup-1.png' });
    console.log(`   URL: ${page.url()}`);

    // 3. Analyze signup page
    console.log('\n3. Analyzing signup page...');

    // Check for signup options
    const buttons = await page.locator('button, a').all();
    console.log(`   Total clickable elements: ${buttons.length}`);

    console.log('\n   Signup options found:');
    const signupOptions = [
      { sel: 'button:has-text("Email")', name: 'Email' },
      { sel: 'button:has-text("อีเมล")', name: 'Email (Thai)' },
      { sel: 'button:has-text("Phone")', name: 'Phone' },
      { sel: 'button:has-text("โทรศัพท์")', name: 'Phone (Thai)' },
      { sel: 'button:has-text("Facebook")', name: 'Facebook' },
      { sel: 'button:has-text("LINE")', name: 'LINE' },
      { sel: 'button:has-text("Apple")', name: 'Apple' },
      { sel: 'button:has-text("Google")', name: 'Google' },
    ];

    for (const opt of signupOptions) {
      try {
        const el = page.locator(opt.sel).first();
        if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log(`     ✓ ${opt.name}`);
        }
      } catch {}
    }

    // 4. Try Email signup
    console.log('\n4. Trying Email signup...');
    const emailSignupSelectors = [
      'button:has-text("อีเมล")',
      'button:has-text("Email")',
      'a:has-text("อีเมล")',
      'a:has-text("Email")',
      '[href*="email"]',
    ];

    for (const sel of emailSignupSelectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
          console.log(`   ✓ Found email option: ${sel}`);
          await el.click();
          console.log('   ✓ Clicked');
          await page.waitForTimeout(3000);
          break;
        }
      } catch {}
    }

    await page.screenshot({ path: './screenshots/band-signup-2-email.png' });
    console.log(`   URL: ${page.url()}`);

    // 5. Analyze email signup form
    console.log('\n5. Analyzing email signup form...');

    const inputs = await page.locator('input').all();
    console.log(`   Input fields: ${inputs.length}`);

    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      const name = await input.getAttribute('name') || '';
      const type = await input.getAttribute('type') || '';
      const placeholder = await input.getAttribute('placeholder') || '';
      const id = await input.getAttribute('id') || '';
      const visible = await input.isVisible().catch(() => false);
      if (visible) {
        console.log(`     [${i}] name="${name}" type="${type}" placeholder="${placeholder}" id="${id}"`);
      }
    }

    // Check for CAPTCHA
    console.log('\n6. Checking for CAPTCHA...');
    const hasCaptcha = await page.locator('.g-recaptcha, [data-sitekey], iframe[src*="recaptcha"], iframe[src*="captcha"]').first().isVisible({ timeout: 2000 }).catch(() => false);
    const hasHcaptcha = await page.locator('.h-captcha, iframe[src*="hcaptcha"]').first().isVisible({ timeout: 1000 }).catch(() => false);
    console.log(`   reCAPTCHA: ${hasCaptcha}`);
    console.log(`   hCaptcha: ${hasHcaptcha}`);

    // Check page content for verification requirements
    const bodyText = await page.textContent('body') || '';
    const needsPhoneVerify = bodyText.includes('phone') || bodyText.includes('SMS') || bodyText.includes('โทรศัพท์');
    const needsEmailVerify = bodyText.includes('verify') || bodyText.includes('verification') || bodyText.includes('ยืนยัน');
    console.log(`   Phone verification mentioned: ${needsPhoneVerify}`);
    console.log(`   Email verification mentioned: ${needsEmailVerify}`);

    // Get full page HTML structure for analysis
    console.log('\n7. Form structure...');
    const formHtml = await page.locator('form').first().innerHTML().catch(() => 'No form found');
    if (formHtml !== 'No form found') {
      // Extract input/button info
      const inputMatches = formHtml.match(/<input[^>]*>/gi) || [];
      const buttonMatches = formHtml.match(/<button[^>]*>.*?<\/button>/gi) || [];
      console.log(`   Form inputs: ${inputMatches.length}`);
      console.log(`   Form buttons: ${buttonMatches.length}`);
      inputMatches.slice(0, 5).forEach(m => {
        const nameMatch = m.match(/name="([^"]+)"/);
        const typeMatch = m.match(/type="([^"]+)"/);
        console.log(`     - ${typeMatch?.[1] || 'text'}: ${nameMatch?.[1] || 'unnamed'}`);
      });
    }

    await page.screenshot({ path: './screenshots/band-signup-3-form.png', fullPage: true });
    console.log('\n✓ Screenshots saved');

  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: './screenshots/band-signup-error.png' });
  } finally {
    console.log('\nKeeping browser open 30s for inspection...');
    await page.waitForTimeout(30000);
    await browser.close(false);
  }
}

main().catch(console.error);
