/**
 * Zepodcast - Submit a new topic
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  const topicTitle = `Test Automation Post - ${new Date().toLocaleString('vi-VN')}`;
  const topicContent = `Xin chào! Đây là bài test tự động từ hệ thống browser automation.

Bài viết này được tạo để kiểm tra tính năng đăng bài trên forum Zepodcast.

Nếu bạn thấy bài này, vui lòng bỏ qua - đây chỉ là test.

---
Automated by: Browser Automation MVP
Time: ${new Date().toISOString()}`;

  console.log('=== Zepodcast - Submit New Topic ===\n');
  console.log(`Title: ${topicTitle}`);
  console.log(`Content preview: ${topicContent.slice(0, 50)}...`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Login
    console.log('\n1. Logging in...');
    await page.goto('https://zepodcast.com', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    let bodyText = await page.textContent('body') || '';
    if (!bodyText.includes('Déconnexion')) {
      await page.evaluate(() => {
        const link = document.querySelector('#login-link') as HTMLElement;
        if (link) link.click();
      });
      await page.waitForTimeout(2000);
      await page.fill('#login_email', username);
      await page.fill('#login_pass', password);
      await page.click('#login_button');
      await page.waitForTimeout(3000);
    }
    console.log('   ✓ Logged in!');

    // Go to forum
    console.log('\n2. Going to forum...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-des-podcasteurs-le-forum-dedie-aux-createurs-de-podcasts-conseils-materiel/', {
      waitUntil: 'networkidle',
      timeout: 30000
    });
    await page.waitForTimeout(2000);

    // Scroll to form
    console.log('3. Scrolling to form...');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);

    // Fill the form
    console.log('4. Filling form...');
    const titleInput = page.locator('#bbp_topic_title').first();
    const contentTextarea = page.locator('#bbp_topic_content').first();

    await titleInput.fill(topicTitle);
    console.log('   ✓ Title filled');

    await contentTextarea.fill(topicContent);
    console.log('   ✓ Content filled');

    await page.screenshot({ path: './screenshots/zp-submit-before.png' });

    // Submit
    console.log('\n5. Submitting...');
    await page.click('#bbp_topic_submit');

    // Wait for navigation or response
    await page.waitForTimeout(5000);

    // Check result
    const newUrl = page.url();
    console.log(`   New URL: ${newUrl}`);

    await page.screenshot({ path: './screenshots/zp-submit-after.png' });

    // Check if topic was created
    if (newUrl.includes('/topic/')) {
      console.log('\n✅ SUCCESS! Topic created!');
      console.log(`   Topic URL: ${newUrl}`);
    } else {
      // Check for error message
      const pageContent = await page.textContent('body') || '';
      if (pageContent.includes('erreur') || pageContent.includes('error')) {
        console.log('\n❌ Error occurred');
      } else if (pageContent.includes(topicTitle)) {
        console.log('\n✅ Topic appears to be created (title visible on page)');
      } else {
        console.log('\n⚠️ Status unclear - check screenshot');
      }
    }

    console.log('\n=== Done ===');
    console.log('Screenshots: zp-submit-before.png, zp-submit-after.png');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zp-submit-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
