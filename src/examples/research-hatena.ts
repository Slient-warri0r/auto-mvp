/**
 * Research Hatena.ne.jp - Login, Post, Comment
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Hatena.ne.jp Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // 1. Explore main site
    console.log('1. Exploring hatena.ne.jp...');
    await page.goto('https://www.hatena.ne.jp/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/hatena-home.png' });
    console.log(`   URL: ${page.url()}`);

    // Get all navigation links
    console.log('\n2. Main navigation links:');
    const navLinks = await page.locator('nav a, header a, .global-nav a').all();
    for (const link of navLinks.slice(0, 15)) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      if (text && href) {
        console.log(`   - "${text}" -> ${href}`);
      }
    }

    // 2. Find login page
    console.log('\n3. Looking for login...');
    const loginSelectors = [
      'a:has-text("ログイン")',
      'a:has-text("Login")',
      'a:has-text("サインイン")',
      'a[href*="login"]',
      'a[href*="signin"]',
    ];

    for (const sel of loginSelectors) {
      const count = await page.locator(sel).count();
      if (count > 0) {
        const link = page.locator(sel).first();
        const href = await link.getAttribute('href');
        console.log(`   Found: ${sel} -> ${href}`);
      }
    }

    // 3. Go to Hatena Blog
    console.log('\n4. Checking Hatena Blog (hatenablog.com)...');
    await page.goto('https://hatenablog.com/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/hatena-blog-home.png' });

    // Find registration/login links
    const blogLinks = await page.locator('a').all();
    console.log('   Key links:');
    for (const link of blogLinks.slice(0, 30)) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      if (text && href && (
        text.includes('ログイン') ||
        text.includes('登録') ||
        text.includes('新規') ||
        text.includes('ブログ') ||
        href?.includes('login') ||
        href?.includes('register') ||
        href?.includes('entry')
      )) {
        console.log(`   - "${text}" -> ${href}`);
      }
    }

    // 4. Check login page
    console.log('\n5. Checking login page...');
    await page.goto('https://www.hatena.ne.jp/login', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/hatena-login.png' });
    console.log(`   Login URL: ${page.url()}`);

    // Find login form fields
    const inputs = await page.locator('input').all();
    console.log('\n   Login form fields:');
    for (const input of inputs) {
      const name = await input.getAttribute('name');
      const type = await input.getAttribute('type');
      const id = await input.getAttribute('id');
      const placeholder = await input.getAttribute('placeholder');
      if (type !== 'hidden') {
        console.log(`   - name="${name}" type="${type}" id="${id}" placeholder="${placeholder}"`);
      }
    }

    // 5. Check Hatena Bookmark (for comments)
    console.log('\n6. Checking Hatena Bookmark...');
    await page.goto('https://b.hatena.ne.jp/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/hatena-bookmark.png' });

    // 6. Research blog posting
    console.log('\n7. Checking blog entry creation...');
    await page.goto('https://blog.hatena.ne.jp/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/hatena-blog-portal.png' });

    // Summary of services
    console.log('\n=== Hatena Services Summary ===');
    console.log('Main services:');
    console.log('  - hatena.ne.jp: Main portal');
    console.log('  - hatenablog.com: Blogging platform');
    console.log('  - b.hatena.ne.jp: Social bookmarking');
    console.log('  - d.hatena.ne.jp: Hatena Diary (old)');
    console.log('  - q.hatena.ne.jp: Hatena Question');

    console.log('\nScreenshots saved in ./screenshots/hatena-*.png');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/hatena-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
