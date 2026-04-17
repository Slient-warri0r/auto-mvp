/**
 * Research Bimmerpost CAPTCHA structure
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Bimmerpost CAPTCHA Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to registration page
    await page.goto('https://g05.bimmerpost.com/forums/register.php', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Agree and go to form
    const agreeCheckbox = page.locator('#cb_rules_agree, input[name="agree"]');
    if (await agreeCheckbox.isVisible({ timeout: 3000 })) {
      await agreeCheckbox.check();
      const registerBtn = page.locator('input[type="submit"][value*="Register"]');
      if (await registerBtn.isVisible({ timeout: 2000 })) {
        await registerBtn.click();
        await page.waitForTimeout(3000);
      }
    }

    console.log('Current URL:', page.url());

    // Find ALL images on page
    console.log('\n=== ALL IMAGES ===');
    const images = await page.locator('img').all();
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const src = await img.getAttribute('src') || '';
      const alt = await img.getAttribute('alt') || '';
      const id = await img.getAttribute('id') || '';
      const className = await img.getAttribute('class') || '';

      if (src.includes('captcha') || src.includes('image.php') || src.includes('verify') ||
          alt.includes('captcha') || id.includes('captcha') || className.includes('captcha') ||
          src.includes('regimage')) {
        console.log(`\n[Image ${i}]`);
        console.log(`  src: ${src}`);
        console.log(`  alt: ${alt}`);
        console.log(`  id: ${id}`);
        console.log(`  class: ${className}`);
      }
    }

    // Find ALL iframes
    console.log('\n=== ALL IFRAMES ===');
    const iframes = await page.locator('iframe').all();
    for (let i = 0; i < iframes.length; i++) {
      const iframe = iframes[i];
      const src = await iframe.getAttribute('src') || '';
      const title = await iframe.getAttribute('title') || '';
      const id = await iframe.getAttribute('id') || '';
      console.log(`\n[Iframe ${i}]`);
      console.log(`  src: ${src}`);
      console.log(`  title: ${title}`);
      console.log(`  id: ${id}`);
    }

    // Find inputs related to captcha/verify
    console.log('\n=== CAPTCHA-RELATED INPUTS ===');
    const inputs = await page.locator('input').all();
    for (const input of inputs) {
      const name = await input.getAttribute('name') || '';
      const id = await input.getAttribute('id') || '';
      const type = await input.getAttribute('type') || '';

      if (name.includes('human') || name.includes('captcha') || name.includes('verify') ||
          name.includes('imagereg') || id.includes('human') || id.includes('captcha')) {
        console.log(`  name="${name}" id="${id}" type="${type}"`);
      }
    }

    // Check specific vBulletin CAPTCHA selectors
    console.log('\n=== VBULLETIN CAPTCHA CHECK ===');
    const selectors = [
      'img[src*="image.php"]',
      'img[src*="captcha"]',
      'img[src*="regimage"]',
      '#imagereg',
      'input[name="humanverify[input]"]',
      'input[name="imagereg"]',
      '.humanverify',
      '#humanverify',
    ];

    for (const sel of selectors) {
      const count = await page.locator(sel).count();
      if (count > 0) {
        console.log(`  ✓ Found: ${sel} (${count})`);

        // Get more details
        const el = page.locator(sel).first();
        if (sel.startsWith('img')) {
          const src = await el.getAttribute('src');
          console.log(`    src: ${src}`);
        }
      } else {
        console.log(`  ✗ Not found: ${sel}`);
      }
    }

    // Get page HTML around captcha section
    console.log('\n=== CAPTCHA SECTION HTML ===');
    try {
      const captchaSection = await page.locator('fieldset:has-text("Verification"), .humanverify, #humanverify_container').first().innerHTML();
      console.log(captchaSection.substring(0, 1000));
    } catch {
      console.log('Could not find captcha section');
    }

    await page.screenshot({ path: './screenshots/bimmerpost-captcha-research.png', fullPage: true });
    console.log('\nScreenshot saved to bimmerpost-captcha-research.png');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    console.log('\nClosing in 10s...');
    await page.waitForTimeout(10000);
    await browser.close(false);
  }
}

main().catch(console.error);
