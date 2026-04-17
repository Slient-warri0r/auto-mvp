/**
 * Zepodcast - Test creating new topic at L'atelier des podcasteurs
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const username = 'user1776409509971';
  const password = 'TestPass123!';

  console.log('=== Zepodcast - New Topic Test ===\n');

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

    // Go to the specific forum page
    console.log('\n2. Going to L\'atelier des podcasteurs...');
    await page.goto('https://zepodcast.com/forums/forum/latelier-des-podcasteurs-le-forum-dedie-aux-createurs-de-podcasts-conseils-materiel/', {
      waitUntil: 'networkidle',
      timeout: 30000
    });
    await page.waitForTimeout(2000);

    // Take full page screenshot
    console.log('3. Taking screenshot of full page...');
    await page.screenshot({ path: './screenshots/zp-atelier-full.png', fullPage: true });

    // Scroll down slowly to find form
    console.log('4. Scrolling to find new topic form...');

    for (let i = 0; i < 5; i++) {
      await page.evaluate((step) => {
        window.scrollTo(0, step * 500);
      }, i);
      await page.waitForTimeout(500);
    }

    // Look for new topic form
    console.log('5. Looking for new topic form...');

    const formSelectors = [
      '#new-topic',
      '#bbp-topic-form',
      'form.bbp-topic-form',
      '#bbp_topic_title',
      'input[name="bbp_topic_title"]',
      'form[action*="topic"]',
      '.bbp-form'
    ];

    for (const selector of formSelectors) {
      const count = await page.locator(selector).count();
      if (count > 0) {
        console.log(`   Found: ${selector} (${count} elements)`);
        const el = page.locator(selector).first();
        if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log(`   ✓ ${selector} is VISIBLE`);
        }
      }
    }

    // Check all forms on page
    console.log('\n6. All forms on page:');
    const forms = await page.locator('form').all();
    for (let i = 0; i < forms.length; i++) {
      const form = forms[i];
      const id = await form.getAttribute('id');
      const action = await form.getAttribute('action');
      const className = await form.getAttribute('class');
      console.log(`   Form ${i + 1}: id="${id}" class="${className?.slice(0, 30)}" action="${action?.slice(0, 50)}"`);

      // Check textareas in this form
      const textareas = await form.locator('textarea').count();
      const inputs = await form.locator('input[type="text"]').count();
      if (textareas > 0 || inputs > 1) {
        console.log(`      -> Has ${inputs} text inputs, ${textareas} textareas`);
      }
    }

    // Scroll to bottom
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: './screenshots/zp-atelier-bottom.png' });

    // Try to find topic title input
    console.log('\n7. Looking for topic title input...');
    const titleInput = page.locator('#bbp_topic_title, input[name="bbp_topic_title"]').first();
    if (await titleInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('   ✓ Topic title input found!');

      // Fill the form
      console.log('\n8. Filling new topic form...');
      await titleInput.fill(`Test Topic - ${Date.now()}`);

      const contentTextarea = page.locator('#bbp_topic_content, textarea[name="bbp_topic_content"]').first();
      if (await contentTextarea.isVisible({ timeout: 1000 }).catch(() => false)) {
        await contentTextarea.fill('This is a test topic created by automation. Testing the forum posting capability.');
        console.log('   Content filled');
      }

      await page.screenshot({ path: './screenshots/zp-new-topic-filled.png' });
      console.log('   Screenshot saved: zp-new-topic-filled.png');

      // Find submit button
      const submitBtn = page.locator('#bbp_topic_submit, button[name="bbp_topic_submit"], input[value="Envoyer"]').first();
      if (await submitBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
        const btnText = await submitBtn.textContent() || await submitBtn.getAttribute('value');
        console.log(`   Submit button found: "${btnText}"`);
        console.log('\n   Form is ready to submit!');
      }
    } else {
      console.log('   Topic title input not visible');

      // Maybe need to click something to show form
      console.log('\n   Looking for "New Topic" link/button...');
      const newTopicLink = page.locator('a:has-text("Nouveau sujet"), a:has-text("Créer"), button:has-text("Nouveau")').first();
      if (await newTopicLink.isVisible({ timeout: 1000 }).catch(() => false)) {
        console.log('   Found "New Topic" link, clicking...');
        await newTopicLink.click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: './screenshots/zp-after-new-topic-click.png' });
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
