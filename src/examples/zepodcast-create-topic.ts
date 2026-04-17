/**
 * Zepodcast - Create Topic in Forum
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Zepodcast Create Topic ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go directly to a sub-forum that allows posting
    console.log('1. Going to L\'atelier des podcasteurs...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-des-podcasteurs/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: './screenshots/zepodcast-atelier.png' });

    console.log(`   URL: ${page.url()}`);

    // Check if logged in
    const bodyText = await page.textContent('body') || '';
    if (bodyText.includes('user1776409509971') || bodyText.includes('Déconnexion')) {
      console.log('   ✓ Logged in as user1776409509971');
    } else {
      console.log('   ⚠️ Not logged in');
    }

    // Look for new topic form or button
    console.log('\n2. Looking for topic form...');

    // Check if there's a form on page
    const formExists = await page.locator('#bbp-topic-form, form.bbp-topic-form, #new-post, .bbp-form').isVisible({ timeout: 3000 }).catch(() => false);

    if (formExists) {
      console.log('   ✓ Topic form found!');
    } else {
      console.log('   Form not visible, looking for "New Topic" button...');

      // Try to find and click new topic button
      const newTopicBtn = page.locator('a:has-text("Nouveau sujet"), a:has-text("New Topic"), .bbp-topic-form-link, a.button');
      if (await newTopicBtn.first().isVisible({ timeout: 3000 })) {
        await newTopicBtn.first().click();
        console.log('   ✓ Clicked new topic button');
        await page.waitForTimeout(2000);
      }
    }

    await page.screenshot({ path: './screenshots/zepodcast-topic-form.png' });

    // Fill topic form
    console.log('\n3. Filling topic form...');

    // Title
    const titleSelectors = ['#bbp_topic_title', 'input[name="bbp_topic_title"]', '#topic-title'];
    for (const sel of titleSelectors) {
      try {
        if (await page.locator(sel).isVisible({ timeout: 1000 })) {
          await page.fill(sel, 'Test từ Browser Automation SDK');
          console.log('   ✓ Title filled');
          break;
        }
      } catch {}
    }

    // Content
    const contentSelectors = ['#bbp_topic_content', 'textarea[name="bbp_topic_content"]', '#topic-content', '.bbp-the-content'];
    for (const sel of contentSelectors) {
      try {
        if (await page.locator(sel).isVisible({ timeout: 1000 })) {
          await page.fill(sel, `Xin chào! Đây là bài test tự động từ Browser Automation SDK.

Nội dung:
- Test tạo topic tự động
- Kiểm tra đăng bài forum
- Thời gian: ${new Date().toISOString()}

Cảm ơn!`);
          console.log('   ✓ Content filled');
          break;
        }
      } catch {}
    }

    await page.screenshot({ path: './screenshots/zepodcast-topic-filled.png' });

    // Submit
    console.log('\n4. Submitting...');
    const submitSelectors = ['#bbp_topic_submit', 'button[type="submit"]:has-text("Envoyer")', 'input[type="submit"]', 'button[type="submit"]'];
    for (const sel of submitSelectors) {
      try {
        if (await page.locator(sel).isVisible({ timeout: 1000 })) {
          await page.click(sel);
          console.log('   ✓ Clicked submit');
          break;
        }
      } catch {}
    }

    await page.waitForTimeout(5000);
    await page.screenshot({ path: './screenshots/zepodcast-topic-result.png' });

    const resultUrl = page.url();
    console.log(`\n5. Result URL: ${resultUrl}`);

    if (resultUrl.includes('topic')) {
      console.log('\n✅ Topic created successfully!');
    } else {
      console.log('\n⚠️ Check screenshot for result');
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-topic-error.png' });
  } finally {
    console.log('\nBrowser stays open for 30s...');
    await page.waitForTimeout(30000);
    await browser.close(false);
  }
}

main().catch(console.error);
