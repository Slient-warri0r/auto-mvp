/**
 * Zepodcast - Login and Post to Forum
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Zepodcast Login & Post ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to login page
    console.log('1. Going to login page...');
    await page.goto('https://zepodcast.com/forum/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-forum.png' });

    // Check if already logged in
    const bodyText = await page.textContent('body') || '';
    console.log(`   URL: ${page.url()}`);

    if (bodyText.includes('Déconnexion') || bodyText.includes('Logout') || bodyText.includes('Mon compte')) {
      console.log('   ✓ Already logged in!');
    } else {
      // Try to login
      console.log('\n2. Logging in...');
      await page.goto('https://zepodcast.com/se-connecter/', { waitUntil: 'networkidle', timeout: 60000 });
      await page.waitForTimeout(2000);

      // Fill login form - account created earlier
      const username = 'user1776409509971';
      const password = 'TestPass123!';

      console.log(`   Username: ${username}`);

      // Try different login form selectors
      const usernameSelectors = ['#user_login', 'input[name="log"]', 'input[name="username"]', '#username'];
      const passwordSelectors = ['#user_pass', 'input[name="pwd"]', 'input[name="password"]', '#password'];

      for (const sel of usernameSelectors) {
        try {
          if (await page.locator(sel).isVisible({ timeout: 1000 })) {
            await page.fill(sel, username);
            console.log(`   ✓ Username filled (${sel})`);
            break;
          }
        } catch {}
      }

      for (const sel of passwordSelectors) {
        try {
          if (await page.locator(sel).isVisible({ timeout: 1000 })) {
            await page.fill(sel, password);
            console.log(`   ✓ Password filled`);
            break;
          }
        } catch {}
      }

      await page.screenshot({ path: './screenshots/zepodcast-login-filled.png' });

      // Click login button
      const loginBtnSelectors = ['#wp-submit', 'input[type="submit"]', 'button[type="submit"]', 'button:has-text("Connexion")'];
      for (const sel of loginBtnSelectors) {
        try {
          if (await page.locator(sel).isVisible({ timeout: 1000 })) {
            await page.click(sel);
            console.log(`   ✓ Clicked login button`);
            break;
          }
        } catch {}
      }

      await page.waitForTimeout(5000);
      await page.screenshot({ path: './screenshots/zepodcast-after-login.png' });

      const afterLoginUrl = page.url();
      const afterLoginText = await page.textContent('body') || '';

      if (afterLoginText.includes('Déconnexion') || afterLoginText.includes('Mon compte') || !afterLoginUrl.includes('connecter')) {
        console.log('   ✅ Login successful!');
      } else {
        console.log('   ❌ Login may have failed');
        console.log(`   URL: ${afterLoginUrl}`);
      }
    }

    // Go to forum and create topic
    console.log('\n3. Going to forum...');
    await page.goto('https://zepodcast.com/forum/', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zepodcast-forum-main.png' });

    // Look for "New Topic" button
    console.log('\n4. Looking for new topic button...');
    const newTopicSelectors = [
      'a:has-text("Nouveau sujet")',
      'a:has-text("New Topic")',
      'a:has-text("Créer")',
      '.bbp-topic-form-link',
      'a[href*="topic"]'
    ];

    let topicLinkFound = false;
    for (const sel of newTopicSelectors) {
      try {
        const btn = page.locator(sel).first();
        if (await btn.isVisible({ timeout: 2000 })) {
          const href = await btn.getAttribute('href');
          console.log(`   Found: ${sel} -> ${href}`);
          topicLinkFound = true;
        }
      } catch {}
    }

    // Try to find a sub-forum to post in
    console.log('\n5. Finding sub-forum...');
    const forumLinks = await page.locator('a[href*="/forum/"]').all();
    for (const link of forumLinks.slice(0, 5)) {
      const text = (await link.textContent())?.trim();
      const href = await link.getAttribute('href');
      if (text && href && !href.includes('page')) {
        console.log(`   - "${text}" -> ${href}`);
      }
    }

    // Go to first sub-forum
    const subForumLink = page.locator('.bbp-forum-title, a[href*="/forum/"]:not([href*="page"])').first();
    if (await subForumLink.isVisible({ timeout: 3000 })) {
      await subForumLink.click();
      await page.waitForTimeout(3000);
      await page.screenshot({ path: './screenshots/zepodcast-subforum.png' });
      console.log(`   Entered sub-forum: ${page.url()}`);

      // Look for new topic form
      const topicForm = page.locator('#bbp-topic-form, form.bbp-topic-form, #new-post');
      if (await topicForm.isVisible({ timeout: 3000 })) {
        console.log('\n6. Found topic form! Filling...');

        // Fill title
        const titleInput = page.locator('#bbp_topic_title, input[name="bbp_topic_title"]');
        if (await titleInput.isVisible({ timeout: 2000 })) {
          await titleInput.fill('Test Post from Automation');
          console.log('   ✓ Title filled');
        }

        // Fill content
        const contentInput = page.locator('#bbp_topic_content, textarea[name="bbp_topic_content"]');
        if (await contentInput.isVisible({ timeout: 2000 })) {
          await contentInput.fill('This is a test post created by browser automation. Testing forum functionality.');
          console.log('   ✓ Content filled');
        }

        await page.screenshot({ path: './screenshots/zepodcast-topic-filled.png' });

        // Submit
        const submitBtn = page.locator('#bbp_topic_submit, button[type="submit"]');
        if (await submitBtn.isVisible({ timeout: 2000 })) {
          await submitBtn.click();
          console.log('   ✓ Submitted!');
          await page.waitForTimeout(5000);
          await page.screenshot({ path: './screenshots/zepodcast-topic-result.png' });
          console.log(`   Result URL: ${page.url()}`);
        }
      } else {
        console.log('   Topic form not found on this page');
      }
    }

    console.log('\n=== Done ===');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zepodcast-error.png' });
  } finally {
    console.log('\nBrowser stays open for 60s...');
    await page.waitForTimeout(60000);
    await browser.close(false);
  }
}

main().catch(console.error);
