/**
 * Zepodcast - Test creating a forum topic
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast - Create Forum Topic Test ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Login first
    console.log('1. Logging in...');
    await page.goto('https://zepodcast.com', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Check if already logged in
    let bodyText = await page.textContent('body') || '';
    if (!bodyText.includes('Déconnexion')) {
      await page.evaluate(() => {
        const link = document.querySelector('#login-link, a[id*="login"]') as HTMLElement;
        if (link) link.click();
      });
      await page.waitForTimeout(2000);

      await page.fill('#login_email', username);
      await page.fill('#login_pass', password);
      await page.click('#login_button');
      await page.waitForTimeout(3000);
    }
    console.log('   Logged in!');

    // Go to forum section - L'atelier des podcasteurs
    console.log('\n2. Going to L\'atelier des podcasteurs...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-des-podcasteurs/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zp-atelier-forum.png' });
    console.log(`   URL: ${page.url()}`);

    // Look for "New Topic" button
    console.log('\n3. Looking for "New Topic" button...');
    const newTopicSelectors = [
      'a:has-text("Nouveau sujet")',
      'a:has-text("New Topic")',
      'a:has-text("Créer un sujet")',
      'button:has-text("Nouveau")',
      'a[href*="new-topic"]',
      'a[href*="topic-new"]',
      '#bbp-new-topic-link',
      '.bbp-topic-form-link',
    ];

    let newTopicFound = false;
    for (const selector of newTopicSelectors) {
      try {
        const el = page.locator(selector).first();
        if (await el.isVisible({ timeout: 1000 })) {
          const text = await el.textContent();
          const href = await el.getAttribute('href');
          console.log(`   Found: "${text?.trim()}" -> ${href || 'button'}`);
          newTopicFound = true;
        }
      } catch {
        continue;
      }
    }

    if (!newTopicFound) {
      console.log('   No "New Topic" button found in this section');
    }

    // Check page for any topic creation form
    console.log('\n4. Checking for inline topic form...');
    const forms = await page.locator('form').all();
    console.log(`   Forms found: ${forms.length}`);

    for (let i = 0; i < forms.length; i++) {
      const form = forms[i];
      const action = await form.getAttribute('action');
      const id = await form.getAttribute('id');
      const hasTextarea = await form.locator('textarea').count();
      if (hasTextarea > 0 || action?.includes('topic')) {
        console.log(`   Form ${i + 1}: id="${id}" action="${action}" textareas=${hasTextarea}`);
      }
    }

    // Check for bbPress topic form (common WordPress forum plugin)
    const bbpForm = page.locator('#new-topic, #bbpress-forums form, .bbp-topic-form');
    if (await bbpForm.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('\n5. Found bbPress topic form!');

      // Fill the form
      const titleInput = page.locator('#bbp_topic_title, input[name="bbp_topic_title"]').first();
      const contentTextarea = page.locator('#bbp_topic_content, textarea[name="bbp_topic_content"]').first();
      const submitBtn = page.locator('#bbp_topic_submit, button[name="bbp_topic_submit"]').first();

      if (await titleInput.isVisible({ timeout: 1000 }).catch(() => false)) {
        console.log('   Title input found');
        // Test post
        const testTitle = `Test Post ${Date.now()}`;
        const testContent = 'This is a test post created by automation. Please delete.';

        await titleInput.fill(testTitle);
        await contentTextarea.fill(testContent);
        await page.screenshot({ path: './screenshots/zp-topic-filled.png' });
        console.log('   Form filled, screenshot saved');

        // Don't submit - just show it's possible
        console.log('   (Not submitting - just demonstrating capability)');
      }
    }

    // Also check L'atelier général
    console.log('\n6. Checking L\'atelier général...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-general/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: './screenshots/zp-general-forum.png' });

    // List all links on the page
    console.log('\n7. All forum actions available:');
    const allLinks = await page.locator('a').all();
    const actionKeywords = ['créer', 'nouveau', 'new', 'post', 'reply', 'répondre', 'topic', 'sujet'];

    for (const link of allLinks) {
      const text = (await link.textContent())?.trim().toLowerCase() || '';
      const href = (await link.getAttribute('href')) || '';

      if (actionKeywords.some(kw => text.includes(kw) || href.includes(kw))) {
        if (!href.includes('voguerre') && !href.includes('1xbet') && text.length < 50) {
          const fullText = (await link.textContent())?.trim();
          console.log(`   - "${fullText}" -> ${href.slice(0, 60)}`);
        }
      }
    }

    console.log('\n=== Done ===');

  } catch (error) {
    console.error('Error:', error);
    await page.screenshot({ path: './screenshots/zp-error.png' });
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
