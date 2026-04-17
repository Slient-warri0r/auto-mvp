/**
 * Research Band.us posting flow
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Band.us Post Research ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to Band.us home (should be logged in from previous session)
    console.log('1. Going to Band.us...');
    await page.goto('https://www.band.us', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    console.log(`   URL: ${page.url()}`);

    // Check if logged in
    const isLoggedIn = await page.locator('[class*="profile"], [class*="user"], [class*="avatar"]').first().isVisible({ timeout: 3000 }).catch(() => false);
    console.log(`   Logged in: ${isLoggedIn}`);

    await page.screenshot({ path: './screenshots/band-post-1-home.png' });

    // If on create band page, create a simple band first
    if (page.url().includes('band-create')) {
      console.log('\n2. Creating a test Band...');
      const bandNameInput = page.locator('input[placeholder*="Band"], input[name*="name"]').first();
      if (await bandNameInput.isVisible({ timeout: 3000 })) {
        const bandName = `TestBand${Math.random().toString(36).substring(2, 6)}`;
        await bandNameInput.fill(bandName);
        console.log(`   Band name: ${bandName}`);

        // Click next/create button
        const nextBtn = page.locator('button:has-text("ถัดไป"), button:has-text("Next"), button:has-text("Create")').first();
        if (await nextBtn.isVisible({ timeout: 2000 })) {
          await nextBtn.click();
          await page.waitForTimeout(3000);
        }
      }
      await page.screenshot({ path: './screenshots/band-post-2-create.png' });
    }

    // Navigate to home/feed
    console.log('\n3. Looking for post button...');
    await page.goto('https://www.band.us/home', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/band-post-3-feed.png' });

    // Find post/write button
    const postButtonSelectors = [
      'button:has-text("Write")',
      'button:has-text("Post")',
      'button:has-text("เขียน")',
      'button:has-text("โพสต์")',
      '[class*="write"]',
      '[class*="post"]',
      '[class*="compose"]',
      'a[href*="write"]',
      'a[href*="post"]',
    ];

    console.log('   Looking for post buttons...');
    for (const sel of postButtonSelectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
          const text = await el.textContent() || '';
          console.log(`   ✓ Found: ${sel} -> "${text.trim().substring(0, 30)}"`);
        }
      } catch {}
    }

    // Try to find any Band to post to
    console.log('\n4. Looking for Bands to post to...');
    const bandLinks = await page.locator('a[href*="/band/"]').all();
    console.log(`   Found ${bandLinks.length} band links`);

    if (bandLinks.length > 0) {
      // Click first band
      const firstBandHref = await bandLinks[0].getAttribute('href');
      console.log(`   Clicking: ${firstBandHref}`);
      await bandLinks[0].click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './screenshots/band-post-4-band.png' });

      // Look for post input/button inside band
      console.log('\n5. Inside Band - looking for post area...');

      // Common post area selectors
      const postAreaSelectors = [
        'textarea',
        '[contenteditable="true"]',
        'input[placeholder*="write"]',
        'input[placeholder*="post"]',
        '[class*="editor"]',
        '[class*="composer"]',
      ];

      for (const sel of postAreaSelectors) {
        try {
          const el = page.locator(sel).first();
          if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
            console.log(`   ✓ Found post area: ${sel}`);
          }
        } catch {}
      }

      // Try clicking on write/post area
      const writeArea = page.locator('[class*="write"], [class*="post"], [placeholder*="write"]').first();
      if (await writeArea.isVisible({ timeout: 2000 }).catch(() => false)) {
        console.log('   Clicking write area...');
        await writeArea.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: './screenshots/band-post-5-editor.png' });

        // Check for text editor
        const editor = page.locator('textarea, [contenteditable="true"], [class*="editor"]').first();
        if (await editor.isVisible({ timeout: 2000 })) {
          console.log('   ✓ Editor opened!');

          // Try typing
          await editor.fill('Test post from automation 🚀');
          console.log('   ✓ Text entered');
          await page.screenshot({ path: './screenshots/band-post-6-text.png' });

          // Look for submit/post button
          const submitBtn = page.locator('button:has-text("Post"), button:has-text("โพสต์"), button:has-text("Share"), button[type="submit"]').first();
          if (await submitBtn.isVisible({ timeout: 2000 })) {
            console.log('   ✓ Found submit button');
            // Don't actually post yet - just research
            console.log('   (Not clicking submit - research only)');
          }
        }
      }
    }

    // Analyze page structure
    console.log('\n6. Page analysis...');
    const buttons = await page.locator('button').all();
    console.log(`   Total buttons: ${buttons.length}`);

    const firstFiveButtons = buttons.slice(0, 5);
    for (const btn of firstFiveButtons) {
      const text = await btn.textContent() || '';
      const cls = await btn.getAttribute('class') || '';
      if (text.trim()) {
        console.log(`   - "${text.trim().substring(0, 30)}" class="${cls.substring(0, 40)}"`);
      }
    }

    await page.screenshot({ path: './screenshots/band-post-final.png', fullPage: true });
    console.log('\n✓ Research complete. Check screenshots.');

  } catch (error) {
    console.error('\n❌ Error:', error);
    await page.screenshot({ path: './screenshots/band-post-error.png' });
  } finally {
    console.log('\nClosing in 10s...');
    await page.waitForTimeout(10000);
    await browser.close(false);
  }
}

main().catch(console.error);
