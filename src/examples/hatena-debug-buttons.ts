/**
 * Debug Hatena OAuth buttons
 */
import { config } from 'dotenv';
config();

import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';

async function main() {
  console.log('=== Debug Hatena Buttons ===\n');

  const browserConfig = loadConfig();
  const browser = new BrowserController(browserConfig.browser);
  const adsConfig = loadAdsPowerConfig();
  await browser.connectAdsPower(adsConfig);

  const page = browser.getPage();
  if (!page) throw new Error('No page');

  try {
    await page.goto('https://www.hatena.ne.jp/register', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Get all buttons/links HTML
    console.log('Finding OAuth buttons...\n');

    const buttons = await page.evaluate(() => {
      const results: string[] = [];
      const els = document.querySelectorAll('a, button');
      els.forEach((el, i) => {
        const tag = el.tagName;
        const href = (el as HTMLAnchorElement).href || '';
        const text = el.textContent?.trim().slice(0, 50) || '';
        const classes = el.className;
        const rect = el.getBoundingClientRect();

        if (rect.y > 500 && rect.y < 800) { // OAuth buttons area
          results.push(`[${i}] ${tag} y=${Math.round(rect.y)} h=${Math.round(rect.height)} text="${text}" class="${classes}" href="${href}"`);
        }
      });
      return results;
    });

    console.log('OAuth area buttons:');
    buttons.forEach(b => console.log(b));

    // Find Google button specifically
    console.log('\n--- Finding Google button ---');
    const googleInfo = await page.evaluate(() => {
      const els = document.querySelectorAll('a, button');
      for (const el of els) {
        const html = el.outerHTML;
        if (html.includes('google') || html.includes('Google') || el.textContent?.includes('Google')) {
          const rect = el.getBoundingClientRect();
          return {
            tag: el.tagName,
            x: rect.x + rect.width/2,
            y: rect.y + rect.height/2,
            width: rect.width,
            height: rect.height,
            href: (el as HTMLAnchorElement).href,
            text: el.textContent?.slice(0, 100),
            html: html.slice(0, 500)
          };
        }
      }
      return null;
    });

    if (googleInfo) {
      console.log('Google button found:');
      console.log(JSON.stringify(googleInfo, null, 2));

      console.log('\nClicking Google button at:', googleInfo.x, googleInfo.y);
      await page.mouse.click(googleInfo.x, googleInfo.y);
      await page.waitForTimeout(5000);

      console.log('\nAfter click URL:', page.url());
      await page.screenshot({ path: './screenshots/hatena-debug-after.png' });
    } else {
      console.log('Google button NOT found');

      // List all links with svg
      const svgLinks = await page.evaluate(() => {
        const results: string[] = [];
        document.querySelectorAll('a').forEach((a, i) => {
          if (a.querySelector('svg') || a.innerHTML.includes('<svg')) {
            const rect = a.getBoundingClientRect();
            results.push(`Link ${i}: y=${Math.round(rect.y)} href=${a.href} html=${a.outerHTML.slice(0, 200)}`);
          }
        });
        return results;
      });
      console.log('\nLinks with SVG:');
      svgLinks.forEach(l => console.log(l));
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await browser.close(false);
  }
}

main().catch(console.error);
