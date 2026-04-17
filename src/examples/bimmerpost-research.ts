/**
 * Research Bimmerpost Forum - Registration & Posting
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Bimmerpost Forum Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to forum
    console.log('1. Going to forum...');
    await page.goto('https://g05.bimmerpost.com/forums/forumdisplay.php?f=704', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/bimmerpost-forum.png' });
    console.log(`   URL: ${page.url()}`);

    // Find registration link
    console.log('\n2. Looking for registration/login links...');
    const links = await page.locator('a').all();
    for (const link of links.slice(0, 50)) {
      const text = (await link.textContent())?.trim().toLowerCase() || '';
      const href = await link.getAttribute('href') || '';
      if (text.includes('register') || text.includes('sign up') || text.includes('login') ||
          text.includes('log in') || href.includes('register') || href.includes('login')) {
        console.log(`   - "${text}" -> ${href}`);
      }
    }

    // Go to registration page
    console.log('\n3. Going to registration page...');
    const registerLink = page.locator('a:has-text("Register"), a[href*="register"]').first();
    if (await registerLink.isVisible({ timeout: 3000 })) {
      const href = await registerLink.getAttribute('href');
      console.log(`   Found register link: ${href}`);
      await registerLink.click();
      await page.waitForTimeout(3000);
    } else {
      // Try direct URL
      await page.goto('https://g05.bimmerpost.com/forums/register.php', { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: './screenshots/bimmerpost-register.png' });
    console.log(`   URL: ${page.url()}`);

    // Analyze registration form
    console.log('\n4. Registration form fields:');
    const inputs = await page.locator('input, select, textarea').all();
    for (const input of inputs) {
      const name = await input.getAttribute('name');
      const type = await input.getAttribute('type');
      const id = await input.getAttribute('id');
      const placeholder = await input.getAttribute('placeholder');
      if (type !== 'hidden' && name) {
        console.log(`   - name="${name}" type="${type}" id="${id}" placeholder="${placeholder}"`);
      }
    }

    // Check for CAPTCHA
    console.log('\n5. Checking for CAPTCHA...');
    const captchaSelectors = [
      'iframe[src*="recaptcha"]',
      'iframe[src*="hcaptcha"]',
      '.g-recaptcha',
      '.h-captcha',
      'img[src*="captcha"]',
      '#captcha',
    ];
    for (const sel of captchaSelectors) {
      const count = await page.locator(sel).count();
      if (count > 0) {
        console.log(`   Found: ${sel} (${count})`);
      }
    }

    // Check buttons
    console.log('\n6. Form buttons:');
    const buttons = await page.locator('button, input[type="submit"]').all();
    for (const btn of buttons) {
      const text = (await btn.textContent())?.trim() || await btn.getAttribute('value') || '';
      const name = await btn.getAttribute('name');
      console.log(`   - "${text}" name="${name}"`);
    }

    // Check page content for terms/agreement
    console.log('\n7. Page sections:');
    const headings = await page.locator('h1, h2, h3, .panel-title, legend').all();
    for (const h of headings.slice(0, 10)) {
      const text = (await h.textContent())?.trim();
      if (text) console.log(`   - ${text}`);
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/bimmerpost-error.png' });
  } finally {
    console.log('\nBrowser stays open for 60s...');
    await page.waitForTimeout(60000);
    await browser.close(false);
  }
}

main().catch(console.error);
