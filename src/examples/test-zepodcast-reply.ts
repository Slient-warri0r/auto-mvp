/**
 * Zepodcast - Test reply to topic and create new topic
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast - Reply & Create Topic Test ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Login
    console.log('1. Logging in...');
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
    console.log('   Logged in!');

    // Go to forum and scroll to find new topic form
    console.log('\n2. Going to forum...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-general-discussions-generales-sur-le-podcast/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // Scroll to bottom to find new topic form
    console.log('3. Scrolling to find forms...');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: './screenshots/zp-forum-scrolled.png' });

    // Check for new topic form
    const newTopicForm = await page.locator('#new-topic, #bbp-topic-form, form[id*="topic"]').first();
    if (await newTopicForm.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('   Found new topic form!');

      // Get form fields
      const inputs = await newTopicForm.locator('input, textarea').all();
      for (const input of inputs) {
        const name = await input.getAttribute('name');
        const type = await input.getAttribute('type');
        const id = await input.getAttribute('id');
        if (name && type !== 'hidden') {
          console.log(`   - Field: name="${name}" type="${type}" id="${id}"`);
        }
      }
    } else {
      console.log('   No new topic form found on this page');
    }

    // Click into a topic to see reply form
    console.log('\n4. Clicking into a topic...');
    const firstTopic = page.locator('.bbp-topic-title a, .topic-title a, td.bbp-topic-title a').first();
    if (await firstTopic.isVisible({ timeout: 3000 })) {
      const topicTitle = await firstTopic.textContent();
      console.log(`   Opening: "${topicTitle?.trim()}"`);
      await firstTopic.click();
      await page.waitForTimeout(2000);
      console.log(`   URL: ${page.url()}`);
      await page.screenshot({ path: './screenshots/zp-topic-view.png' });

      // Look for reply form
      console.log('\n5. Looking for reply form...');
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1000);

      const replyForm = await page.locator('#new-post, #bbp-reply-form, form[id*="reply"]').first();
      if (await replyForm.isVisible({ timeout: 2000 }).catch(() => false)) {
        console.log('   Found reply form!');
        await page.screenshot({ path: './screenshots/zp-reply-form.png' });

        // Get form fields
        const replyInputs = await replyForm.locator('input, textarea').all();
        for (const input of replyInputs) {
          const name = await input.getAttribute('name');
          const type = await input.getAttribute('type');
          const id = await input.getAttribute('id');
          if (name && type !== 'hidden') {
            console.log(`   - Field: name="${name}" type="${type}" id="${id}"`);
          }
        }

        // Find textarea for reply content
        const replyTextarea = page.locator('#bbp_reply_content, textarea[name*="reply"], #new-post textarea').first();
        if (await replyTextarea.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log('\n6. Testing reply form...');
          const testReply = `Test reply from automation - ${new Date().toISOString()}`;
          await replyTextarea.fill(testReply);
          await page.screenshot({ path: './screenshots/zp-reply-filled.png' });
          console.log('   Reply form filled (not submitting)');
        }
      } else {
        console.log('   No reply form visible');
      }
    }

    // Summary
    console.log('\n=== Summary ===');
    console.log('Forum capabilities found:');
    console.log('- View topics: YES');
    console.log('- Reply to topics: Checking...');

    // Final check for reply button
    const replyBtn = page.locator('button[type="submit"], input[type="submit"]').first();
    if (await replyBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      const btnText = await replyBtn.textContent() || await replyBtn.getAttribute('value');
      console.log(`- Submit button: "${btnText?.trim()}"`);
    }

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zp-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
