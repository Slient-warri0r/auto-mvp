/**
 * Research Band.us - Investigate Playwright interaction issues
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Band.us Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // 1. Check basic page load
    console.log('1. Loading Band.us...');
    const response = await page.goto('https://band.us', {
      waitUntil: 'domcontentloaded',
      timeout: 30000
    });
    console.log(`   Status: ${response?.status()}`);
    console.log(`   URL: ${page.url()}`);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/band-1-initial.png' });

    // 2. Check for Cloudflare/bot protection
    console.log('\n2. Checking for bot protection...');
    const bodyText = await page.textContent('body') || '';
    const hasCloudflare = bodyText.includes('Cloudflare') || bodyText.includes('checking your browser');
    const hasCaptcha = bodyText.includes('captcha') || bodyText.includes('CAPTCHA');
    const hasChallenge = bodyText.includes('challenge') || bodyText.includes('verify');
    console.log(`   Cloudflare: ${hasCloudflare}`);
    console.log(`   CAPTCHA: ${hasCaptcha}`);
    console.log(`   Challenge: ${hasChallenge}`);

    // 3. Check page structure
    console.log('\n3. Analyzing page structure...');

    // Iframes
    const iframes = await page.locator('iframe').all();
    console.log(`   Iframes: ${iframes.length}`);
    for (let i = 0; i < Math.min(iframes.length, 5); i++) {
      const src = await iframes[i].getAttribute('src') || 'no src';
      console.log(`     [${i}] ${src.substring(0, 80)}`);
    }

    // Shadow DOM elements
    const shadowHosts = await page.evaluate(() => {
      const hosts: string[] = [];
      document.querySelectorAll('*').forEach(el => {
        if (el.shadowRoot) {
          hosts.push(el.tagName.toLowerCase());
        }
      });
      return hosts;
    });
    console.log(`   Shadow DOM hosts: ${shadowHosts.length > 0 ? shadowHosts.join(', ') : 'none'}`);

    // 4. Check for buttons/interactive elements
    console.log('\n4. Interactive elements...');
    const buttons = await page.locator('button').all();
    const links = await page.locator('a[href]').all();
    const inputs = await page.locator('input').all();
    console.log(`   Buttons: ${buttons.length}`);
    console.log(`   Links: ${links.length}`);
    console.log(`   Inputs: ${inputs.length}`);

    // List first few buttons
    console.log('\n   First 5 buttons:');
    for (let i = 0; i < Math.min(buttons.length, 5); i++) {
      const text = await buttons[i].textContent() || '';
      const cls = await buttons[i].getAttribute('class') || '';
      const visible = await buttons[i].isVisible().catch(() => false);
      console.log(`     [${i}] "${text.trim().substring(0, 30)}" visible=${visible} class="${cls.substring(0, 40)}"`);
    }

    // 5. Try clicking login/signup
    console.log('\n5. Attempting interactions...');

    // Common login/signup selectors
    const loginSelectors = [
      'button:has-text("Log in")',
      'button:has-text("Login")',
      'button:has-text("Sign in")',
      'a:has-text("Log in")',
      'a:has-text("Login")',
      'a:has-text("Sign in")',
      '[data-testid*="login"]',
      '.login-btn',
      '#login',
    ];

    for (const sel of loginSelectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log(`   ✓ Found: ${sel}`);
          const box = await el.boundingBox();
          console.log(`     Position: ${box ? `x=${box.x}, y=${box.y}, w=${box.width}, h=${box.height}` : 'no bounding box'}`);

          // Try to click
          console.log('     Attempting click...');
          await el.click({ timeout: 5000 });
          console.log('     ✓ Click successful!');
          await page.waitForTimeout(2000);
          await page.screenshot({ path: './screenshots/band-2-after-click.png' });
          console.log(`     URL after click: ${page.url()}`);
          break;
        }
      } catch (e) {
        const err = e as Error;
        if (!err.message.includes('Timeout')) {
          console.log(`   ✗ ${sel}: ${err.message.substring(0, 50)}`);
        }
      }
    }

    // 6. Check console errors
    console.log('\n6. Checking for JS errors...');
    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    await page.waitForTimeout(2000);
    console.log(`   Console errors: ${consoleErrors.length}`);
    consoleErrors.slice(0, 3).forEach(e => console.log(`     - ${e.substring(0, 80)}`));

    // 7. Check network requests
    console.log('\n7. Network analysis...');
    const blockedTypes = ['image', 'font', 'stylesheet'];
    let apiCalls = 0;
    page.on('request', req => {
      if (req.url().includes('/api/') || req.url().includes('/v1/')) {
        apiCalls++;
      }
    });
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
    console.log(`   API calls detected: ${apiCalls}`);

    // 8. Check cookies
    console.log('\n8. Cookies...');
    const cookies = await page.context().cookies();
    console.log(`   Total cookies: ${cookies.length}`);
    cookies.slice(0, 5).forEach(c => console.log(`     - ${c.name}: ${c.value.substring(0, 20)}...`));

    // 9. User agent check
    console.log('\n9. User agent...');
    const ua = await page.evaluate(() => navigator.userAgent);
    console.log(`   ${ua.substring(0, 100)}...`);

    // Final screenshot
    await page.screenshot({ path: './screenshots/band-3-final.png', fullPage: true });
    console.log('\n✓ Screenshots saved to ./screenshots/band-*.png');

  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: './screenshots/band-error.png' });
  } finally {
    console.log('\nClosing in 10s...');
    await page.waitForTimeout(10000);
    await browser.close(false);
  }
}

main().catch(console.error);
