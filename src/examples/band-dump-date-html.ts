/**
 * Dump Band.us date picker HTML structure
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Band.us Date Picker Analysis ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  await browser.connectAdsPower(loadAdsPowerConfig());

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    await page.goto('https://auth.band.us/email_sign_up', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);

    // Fill basic fields first
    await page.fill('input[name="email"]', 'test@test.com');
    await page.fill('input[name="password"]', 'TestPass123!');
    await page.fill('input[name="name"]', 'TestUser');

    // Analyze date picker area
    console.log('=== Date Picker HTML ===\n');

    // Find the date of birth section
    const dateSection = await page.evaluate(() => {
      // Find elements containing "Date of birth" or "birth"
      const allElements = document.querySelectorAll('*');
      let dateContainer = null;

      for (const el of allElements) {
        if (el.textContent?.includes('Date of birth') || el.textContent?.includes('birth')) {
          // Find parent that contains the dropdowns
          let parent = el.parentElement;
          for (let i = 0; i < 5; i++) {
            if (parent && parent.querySelectorAll('select, [class*="select"], [class*="dropdown"]').length > 0) {
              dateContainer = parent;
              break;
            }
            parent = parent?.parentElement || null;
          }
          if (!dateContainer) {
            dateContainer = el.parentElement?.parentElement;
          }
          break;
        }
      }

      if (dateContainer) {
        return {
          html: dateContainer.outerHTML.substring(0, 3000),
          classes: dateContainer.className,
        };
      }
      return null;
    });

    if (dateSection) {
      console.log('Container classes:', dateSection.classes);
      console.log('\nHTML:\n', dateSection.html);
    }

    // Find all clickable elements in date area
    console.log('\n=== Clickable Date Elements ===');
    const clickables = await page.locator('span, div, button, a').filter({ hasText: /Year|Month|Day|ปี|เดือน|วัน/i }).all();
    console.log(`Found ${clickables.length} date-related clickables`);

    for (let i = 0; i < clickables.length; i++) {
      const el = clickables[i];
      const text = await el.textContent() || '';
      const tag = await el.evaluate(e => e.tagName);
      const cls = await el.getAttribute('class') || '';
      console.log(`  [${i}] <${tag}> "${text.trim().substring(0, 30)}" class="${cls.substring(0, 50)}"`);
    }

    // Click on "Year" text to see dropdown
    console.log('\n=== Clicking Year ===');
    const yearSpan = page.locator('span:text("Year")').first();
    if (await yearSpan.isVisible({ timeout: 2000 })) {
      console.log('Found Year span, clicking...');
      await yearSpan.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: './screenshots/band-date-year-open.png' });

      // Check what dropdown appeared
      const dropdownItems = await page.locator('ul li, [class*="option"], [class*="item"]').all();
      console.log(`Dropdown items: ${dropdownItems.length}`);

      // Get first 10 items
      for (let i = 0; i < Math.min(dropdownItems.length, 10); i++) {
        const text = await dropdownItems[i].textContent() || '';
        const visible = await dropdownItems[i].isVisible().catch(() => false);
        if (visible && text.trim()) {
          console.log(`  [${i}] "${text.trim()}"`);
        }
      }

      // Click 1990
      console.log('\nClicking 1990...');
      const year1990 = page.locator('li:text("1990")').first();
      if (await year1990.isVisible({ timeout: 1000 })) {
        await year1990.click();
        console.log('✓ Clicked 1990');
        await page.waitForTimeout(500);
      }
    }

    // Click Month
    console.log('\n=== Clicking Month ===');
    const monthSpan = page.locator('span:text("Month")').first();
    if (await monthSpan.isVisible({ timeout: 2000 })) {
      console.log('Found Month span, clicking...');
      await monthSpan.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: './screenshots/band-date-month-open.png' });

      // Get dropdown items
      const monthItems = await page.locator('ul li').all();
      console.log(`Month items: ${monthItems.length}`);
      for (let i = 0; i < Math.min(monthItems.length, 12); i++) {
        const text = await monthItems[i].textContent() || '';
        const visible = await monthItems[i].isVisible().catch(() => false);
        if (visible && text.trim()) {
          console.log(`  [${i}] "${text.trim()}"`);
        }
      }

      // Click 6 (June)
      const month6 = page.locator('li:text("6")').first();
      if (await month6.isVisible({ timeout: 1000 })) {
        await month6.click();
        console.log('✓ Clicked 6');
        await page.waitForTimeout(500);
      }
    }

    // Click Days
    console.log('\n=== Clicking Days ===');
    const daySpan = page.locator('span:text("Days")').first();
    if (await daySpan.isVisible({ timeout: 2000 })) {
      console.log('Found Days span, clicking...');
      await daySpan.click();
      await page.waitForTimeout(1000);
      await page.screenshot({ path: './screenshots/band-date-day-open.png' });

      // Click 15
      const day15 = page.locator('li:text("15")').first();
      if (await day15.isVisible({ timeout: 1000 })) {
        await day15.click();
        console.log('✓ Clicked 15');
        await page.waitForTimeout(500);
      }
    }

    await page.screenshot({ path: './screenshots/band-date-filled.png' });

    // Check submit button status
    const submitBtn = page.locator('button:has-text("ตกลง")').first();
    const isDisabled = await submitBtn.isDisabled();
    console.log(`\nSubmit button disabled: ${isDisabled}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await page.waitForTimeout(5000);
    await browser.close(false);
  }
}

main();
