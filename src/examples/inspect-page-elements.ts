/**
 * Inspect page elements - useful for debugging
 */
import { loadConfig, loadAdsPowerConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { PlaywrightElementDetector } from '../core/playwright-element-detector.js';

async function inspectPage() {
  const url = process.argv[2] || 'https://teletype.in';

  const config = loadConfig();
  const browser = new BrowserController(config.browser);

  try {
    // Connect to AdsPower
    const adsConfig = loadAdsPowerConfig();
    console.log(`Connecting to AdsPower profile: ${adsConfig.profileId}...`);
    await browser.connectAdsPower(adsConfig);

    const page = browser.getPage();
    if (!page) throw new Error('No page');

    console.log(`Navigating to: ${url}\n`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);

    // Use detector
    const detector = new PlaywrightElementDetector(page);
    const result = await detector.detectElements();

    console.log(`Page: ${await page.title()}`);
    console.log(`URL: ${page.url()}`);
    console.log(`Total elements: ${result.elements.length}\n`);

    // Group by type
    const byType: Record<string, typeof result.elements> = {};
    for (const el of result.elements) {
      if (!byType[el.type]) byType[el.type] = [];
      byType[el.type].push(el);
    }

    // Show by type
    for (const [type, elements] of Object.entries(byType)) {
      console.log(`\n=== ${type.toUpperCase()} (${elements.length}) ===`);
      elements.slice(0, 10).forEach((el, i) => {
        console.log(`  ${i + 1}. "${el.label.slice(0, 50)}" [${el.bbox.map(b => Math.round(b)).join(',')}]`);
      });
      if (elements.length > 10) {
        console.log(`  ... và ${elements.length - 10} elements khác`);
      }
    }

    // Screenshot
    await page.screenshot({ path: './screenshots/inspect-teletype.png' });
    console.log('\nScreenshot saved: ./screenshots/inspect-teletype.png');

  } finally {
    await browser.close(false);
  }
}

inspectPage().catch(console.error);
