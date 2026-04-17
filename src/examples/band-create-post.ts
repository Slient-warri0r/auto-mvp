/**
 * Band.us - Create a post in a Band
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  const postContent = process.argv[2] || `Test post from automation 🚀 ${new Date().toLocaleString()}`;

  console.log('=== Band.us Create Post ===\n');
  console.log(`Post content: "${postContent}"\n`);

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    // Go to Band.us - should be logged in
    console.log('1. Going to Band.us...');
    await page.goto('https://www.band.us/home', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    console.log(`   URL: ${page.url()}`);

    // Check if we're on "My Bands" page - look for create band card
    const createBandCard = page.locator('div:has(div:has-text("สร้าง Band"))').first();
    const needsCreateBand = await createBandCard.isVisible({ timeout: 3000 }).catch(() => false);

    if (needsCreateBand || page.url().includes('band-create')) {
      console.log('\n2. Creating a new Band...');

      // Navigate directly to band creation page
      if (needsCreateBand && !page.url().includes('band-create')) {
        console.log('   Navigating to band creation page...');
        await page.goto('https://www.band.us/band-create', { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(2000);
        console.log(`   URL: ${page.url()}`);
      }

      await page.screenshot({ path: './screenshots/band-create-0.png' });

      const bandName = `TestBand${Math.random().toString(36).substring(2, 6)}`;

      // Fill band name - look for input in the form, not search bar
      // The form should have a specific input for band name
      const nameInput = page.locator('input[placeholder*="พิมพ์ชื่อ"], input[placeholder*="Band name"], input[placeholder*="ชื่อ"]').first();
      if (await nameInput.isVisible({ timeout: 3000 })) {
        await nameInput.fill(bandName);
        console.log(`   Band name: ${bandName}`);
      } else {
        // Try any visible input that's not the search bar
        const formInputs = await page.locator('form input, .modal input, [class*="create"] input').all();
        for (const inp of formInputs) {
          if (await inp.isVisible()) {
            await inp.fill(bandName);
            console.log(`   Band name (fallback): ${bandName}`);
            break;
          }
        }
      }

      await page.screenshot({ path: './screenshots/band-create-1.png' });

      // Click next/create button
      const nextBtn = page.locator('button:has-text("ถัดไป"), button:has-text("Next"), button:has-text("สร้าง")').first();
      if (await nextBtn.isVisible({ timeout: 2000 })) {
        const isDisabled = await nextBtn.isDisabled();
        console.log(`   Next button disabled: ${isDisabled}`);
        if (!isDisabled) {
          await nextBtn.click();
          console.log('   Clicked Next/Create');
          await page.waitForTimeout(2000);
        }
      }

      await page.screenshot({ path: './screenshots/band-create-2.png' });

      // Handle additional steps (privacy, etc)
      for (let step = 0; step < 5; step++) {
        // Check if we're in the Band now (URL contains /band/ with ID)
        const currentUrl = page.url();
        if (currentUrl.match(/\/band\/\d+/) && !currentUrl.includes('band-create')) {
          console.log('   ✓ Entered the Band!');
          break;
        }

        // Try "เริ่มต้น BAND" (Start BAND) button - final step
        const startBandBtn = page.locator('button:has-text("เริ่มต้น BAND"), button:has-text("Start BAND"), button:has-text("เริ่มต้น")').first();
        if (await startBandBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
          await startBandBtn.click();
          console.log('   Clicked "Start BAND"');
          await page.waitForTimeout(3000);
          continue;
        }

        // Try skip button
        const skipBtn = page.locator('button:has-text("ข้าม"), button:has-text("Skip")').first();
        if (await skipBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
          await skipBtn.click();
          console.log('   Skipped a step');
          await page.waitForTimeout(1500);
          continue;
        }

        // Try next button
        const nextBtn2 = page.locator('button:has-text("ถัดไป"), button:has-text("Next")').first();
        if (await nextBtn2.isVisible({ timeout: 1000 }).catch(() => false)) {
          await nextBtn2.click();
          console.log('   Clicked Next');
          await page.waitForTimeout(1500);
          continue;
        }

        // Try complete/done button
        const completeBtn = page.locator('button:has-text("เสร็จ"), button:has-text("Done"), button:has-text("Complete")').first();
        if (await completeBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
          await completeBtn.click();
          console.log('   Clicked Complete');
          await page.waitForTimeout(3000);
          continue;
        }

        await page.waitForTimeout(1000);
      }

      console.log(`   Current URL: ${page.url()}`);
      await page.screenshot({ path: './screenshots/band-create-done.png' });
    } else {
      // User already has bands - find user's own band (not BAND Guide 62397730)
      console.log('\n2. User has existing Bands, looking for user-created Band...');

      // Look for band cards that are NOT the BAND Guide
      const bandCards = await page.locator('a[href*="/band/"]').all();
      for (const card of bandCards) {
        const href = await card.getAttribute('href') || '';
        // Skip BAND Guide (62397730) and create button
        if (href.includes('62397730') || href.includes('band-create')) continue;

        if (await card.isVisible().catch(() => false)) {
          console.log(`   Found user Band: ${href}`);
          await card.click();
          await page.waitForTimeout(2000);
          console.log(`   Entered Band: ${page.url()}`);
          break;
        }
      }

      // If no user band found, navigate to the one we created earlier
      if (!page.url().match(/\/band\/\d+/) || page.url().includes('62397730')) {
        console.log('   No user band found, checking for TestBand...');
        const testBandLink = page.locator('a[href*="/band/"]:has-text("TestBand")').first();
        if (await testBandLink.isVisible({ timeout: 2000 }).catch(() => false)) {
          await testBandLink.click();
          await page.waitForTimeout(2000);
        }
      }
    }

    // Close any modal/layer that might be open
    console.log('   Closing any open modals...');

    // Try multiple ways to close modal
    for (let i = 0; i < 3; i++) {
      // Press Escape
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);

      // Click outside (top-left corner)
      try {
        await page.mouse.click(10, 10);
        await page.waitForTimeout(300);
      } catch {}

      // Check if layerContainerView still exists
      const layer = page.locator('.layerContainerView');
      if (!await layer.isVisible({ timeout: 500 }).catch(() => false)) {
        console.log('   ✓ Modal closed');
        break;
      }

      // Try clicking close button
      const closeBtn = page.locator('.layerContainerView button, [class*="close"], [aria-label*="close"]').first();
      if (await closeBtn.isVisible({ timeout: 500 }).catch(() => false)) {
        await closeBtn.click({ force: true }).catch(() => {});
        await page.waitForTimeout(300);
      }
    }

    await page.waitForTimeout(500);
    await page.screenshot({ path: './screenshots/band-after-modal-close.png' });

    // Now try to create a post
    console.log('\n3. Looking for post composer...');

    // Method 1: Click on "Write a post" area
    const writeAreaSelectors = [
      'div[class*="writePost"]',
      'div[class*="postWrite"]',
      'div[class*="composer"]',
      'div[class*="editor"]',
      'textarea[placeholder]',
      'div[contenteditable="true"]',
      '[class*="cPostWrite"]',
      'button:has-text("เขียนโพสต์")',
      'button:has-text("Write")',
      'a[href*="write"]',
    ];

    let editorOpened = false;
    for (const sel of writeAreaSelectors) {
      try {
        const el = page.locator(sel).first();
        if (await el.isVisible({ timeout: 1000 }).catch(() => false)) {
          console.log(`   Found: ${sel}`);
          await el.click();
          await page.waitForTimeout(1500);
          editorOpened = true;
          break;
        }
      } catch {}
    }

    // Method 2: Look for floating action button
    if (!editorOpened) {
      console.log('   Trying floating action button...');
      const fab = page.locator('[class*="fab"], [class*="float"], button[class*="write"]').first();
      if (await fab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await fab.click();
        await page.waitForTimeout(1500);
        editorOpened = true;
      }
    }

    // Method 3: Navigate directly to write URL
    if (!editorOpened) {
      console.log('   Trying direct URL...');
      // Get current band ID from URL
      const currentUrl = page.url();
      const bandMatch = currentUrl.match(/band\/(\d+)/);
      if (bandMatch) {
        const bandId = bandMatch[1];
        await page.goto(`https://www.band.us/band/${bandId}/post/create`, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(2000);
        editorOpened = true;
      }
    }

    await page.screenshot({ path: './screenshots/band-post-editor.png' });

    // Find and fill the post editor
    console.log('\n4. Writing post...');

    // Wait for modal/editor to appear
    await page.waitForTimeout(1000);

    // Try multiple approaches to find the editor
    const editorSelectors = [
      'div[contenteditable="true"]',
      '[class*="editor"][contenteditable]',
      '[class*="textArea"] [contenteditable]',
      '[class*="content"][contenteditable]',
      'div[data-placeholder]',
      '[class*="ProseMirror"]',
      'textarea',
      'div[role="textbox"]',
    ];

    let postWritten = false;

    // First, try clicking on the post area to focus it (use force to bypass any overlays)
    const postArea = page.locator('[class*="cPostWrite"], [class*="postWrite"]').first();
    if (await postArea.isVisible({ timeout: 2000 }).catch(() => false)) {
      try {
        await postArea.click({ force: true, timeout: 5000 });
        await page.waitForTimeout(1000);
        console.log('   Clicked post area');
      } catch (e) {
        console.log('   Could not click post area, trying alternate method...');
        // Navigate directly to post creation
        const currentUrl = page.url();
        const bandMatch = currentUrl.match(/band\/(\d+)/);
        if (bandMatch) {
          await page.goto(`https://www.band.us/band/${bandMatch[1]}/post/create`, { waitUntil: 'networkidle', timeout: 30000 });
          await page.waitForTimeout(2000);
          console.log('   Navigated to post create page');
        }
      }
    }

    for (const sel of editorSelectors) {
      try {
        const editors = await page.locator(sel).all();
        for (const editor of editors) {
          if (await editor.isVisible().catch(() => false)) {
            console.log(`   Found editor: ${sel}`);

            // Click to focus
            await editor.click();
            await page.waitForTimeout(300);

            // Try multiple methods to enter text
            try {
              // Method 1: fill()
              await editor.fill(postContent);
              postWritten = true;
            } catch {
              try {
                // Method 2: type with keyboard
                await page.keyboard.type(postContent);
                postWritten = true;
              } catch {
                try {
                  // Method 3: pressSequentially
                  await editor.pressSequentially(postContent);
                  postWritten = true;
                } catch {}
              }
            }

            if (postWritten) {
              console.log('   ✓ Post content written');
              break;
            }
          }
        }
        if (postWritten) break;
      } catch {}
    }

    // Fallback: try typing directly after clicking any visible text area
    if (!postWritten) {
      console.log('   Trying fallback: click and type...');
      try {
        // Click on placeholder text area
        const placeholder = page.locator('text=แบ่งปันเรื่องราว, text=Share your story').first();
        if (await placeholder.isVisible({ timeout: 1000 }).catch(() => false)) {
          await placeholder.click();
          await page.waitForTimeout(300);
          await page.keyboard.type(postContent);
          postWritten = true;
          console.log('   ✓ Post content written (fallback)');
        }
      } catch {}
    }

    if (!postWritten) {
      console.log('   ✗ Could not find editor');
      await page.screenshot({ path: './screenshots/band-post-debug.png', fullPage: true });
    }

    await page.screenshot({ path: './screenshots/band-post-written.png' });

    // Find and click post button
    console.log('\n5. Posting...');

    const postButtonSelectors = [
      'button:has-text("โพสต์")',
      'button:has-text("Post")',
      'button:has-text("게시")',
      'button:has-text("Share")',
      'button:has-text("Submit")',
      'button[type="submit"]',
      '[class*="submit"]',
      '[class*="btnPost"]',
    ];

    for (const sel of postButtonSelectors) {
      try {
        const btn = page.locator(sel).first();
        if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
          const isDisabled = await btn.isDisabled();
          console.log(`   Found: ${sel} (disabled: ${isDisabled})`);

          if (!isDisabled) {
            await btn.click();
            console.log('   ✓ Clicked post button');
            await page.waitForTimeout(3000);
            break;
          }
        }
      } catch {}
    }

    await page.screenshot({ path: './screenshots/band-post-result.png' });

    // Check result
    console.log('\n6. Checking result...');
    const finalUrl = page.url();
    console.log(`   URL: ${finalUrl}`);

    // Look for success indicators
    const bodyText = await page.textContent('body') || '';
    if (bodyText.includes(postContent.substring(0, 20)) || finalUrl.includes('post')) {
      console.log('\n✅ Post created successfully!');
    } else {
      console.log('\n⚠️ Check screenshot for result');
    }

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
