/**
 * Find all clickable elements on Hatena registration
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Find All Elements ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Scroll down to make sure all elements are visible
    await page.evaluate(() => window.scrollTo(0, 300));
    await page.waitForTimeout(1000);

    // Get ALL clickable elements
    console.log('All clickable elements (a, button, [role="button"], div[onclick]):');

    const elements = await page.evaluate(() => {
      const results: string[] = [];
      const selectors = 'a, button, [role="button"], [onclick], input[type="submit"], input[type="button"]';
      const els = document.querySelectorAll(selectors);

      els.forEach((el, i) => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const tag = el.tagName;
          const text = el.textContent?.trim().slice(0, 40) || '';
          const href = (el as HTMLAnchorElement).href || '';
          const cls = el.className.toString().slice(0, 50);

          results.push(`[${i}] ${tag} (${Math.round(rect.x)},${Math.round(rect.y)}) ${Math.round(rect.width)}x${Math.round(rect.height)} "${text}" cls="${cls}" href="${href.slice(0, 60)}"`);
        }
      });
      return results;
    });

    elements.forEach(e => console.log(e));

    // Also check for elements containing specific text
    console.log('\n--- Elements containing "Sign" or "Apple" or "ลง" ---');

    const specificEls = await page.evaluate(() => {
      const results: string[] = [];
      const allEls = document.querySelectorAll('*');

      allEls.forEach((el) => {
        const text = el.textContent || '';
        const html = el.outerHTML.slice(0, 100);

        if ((text.includes('Sign') || text.includes('Apple') || text.includes('ลง') || html.includes('apple') || html.includes('google')) &&
            el.tagName !== 'BODY' && el.tagName !== 'HTML' && el.tagName !== 'DIV') {
          const rect = el.getBoundingClientRect();
          if (rect.width > 50 && rect.height > 20) {
            results.push(`${el.tagName} (${Math.round(rect.x)},${Math.round(rect.y)}) "${text.slice(0,40)}" html="${html}"`);
          }
        }
      });
      return results.slice(0, 20);
    });

    specificEls.forEach(e => console.log(e));

    // Get page HTML around OR divider
    console.log('\n--- HTML around "OR" divider ---');
    const htmlSnippet = await page.evaluate(() => {
      const body = document.body.innerHTML;
      const orIndex = body.indexOf('OR');
      if (orIndex > 0) {
        return body.slice(orIndex, orIndex + 2000);
      }
      return 'OR not found';
    });
    console.log(htmlSnippet.slice(0, 1500));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
