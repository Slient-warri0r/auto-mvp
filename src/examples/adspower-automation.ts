/**
 * Example: Browser automation using AdsPower profile
 *
 * Prerequisites:
 * 1. AdsPower must be running
 * 2. You need a valid profile ID from AdsPower
 *
 * Usage:
 *   npx tsx src/examples/adspower-automation.ts <profile_id> "<prompt>"
 *
 * Example:
 *   npx tsx src/examples/adspower-automation.ts abc123 "Login with email test@test.com"
 */

import { loadConfig } from '../core/config.js';
import { BrowserController } from '../core/browser-controller.js';
import { PlaywrightElementDetector } from '../core/playwright-element-detector.js';
import { AutomationOrchestrator } from '../core/automation-orchestrator.js';

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log(`
AdsPower Browser Automation

Usage:
  npx tsx src/examples/adspower-automation.ts <profile_id> <url> "<prompt>"

Arguments:
  profile_id  - Your AdsPower profile/user ID
  url         - Target URL
  prompt      - Action to perform

Examples:
  npx tsx src/examples/adspower-automation.ts jxxxxx https://japaneseclass.jp "Click login button"
  npx tsx src/examples/adspower-automation.ts jxxxxx https://example.com "Fill form with email test@test.com"

Environment:
  ADSPOWER_API_HOST - AdsPower API host (default: http://local.adspower.net:50325)
`);
    process.exit(0);
  }

  const [profileId, url, prompt] = args;

  if (!prompt) {
    console.error('Error: Please provide a prompt');
    process.exit(1);
  }

  const config = loadConfig();
  config.debug = true;

  // Create browser controller
  const browser = new BrowserController(config.browser);

  try {
    // Connect to AdsPower profile
    console.log(`Connecting to AdsPower profile: ${profileId}...`);
    await browser.connectAdsPower({
      profileId,
      apiHost: process.env.ADSPOWER_API_HOST,
    });

    const page = browser.getPage();
    if (!page) throw new Error('Failed to get page');

    // Navigate to URL
    console.log(`Navigating to: ${url}`);
    await page.goto(url, { waitUntil: 'networkidle' });

    // Create element detector
    const detector = new PlaywrightElementDetector(page);

    // Detect elements
    console.log('Detecting elements...');
    const result = await detector.detectElements(prompt);
    console.log(`Found ${result.elements.length} elements`);

    // Show detected elements
    console.log('\nTop relevant elements:');
    result.elements.slice(0, 10).forEach((el, i) => {
      console.log(`  ${i + 1}. [${el.type}] "${el.label}" at [${el.bbox.join(',')}]`);
    });

    if (result.suggestedAction) {
      console.log(`\nSuggested action: ${result.suggestedAction}`);
    }

    // Take screenshot
    const screenshot = await page.screenshot({ path: `./screenshots/adspower-${Date.now()}.png` });
    console.log('\nScreenshot saved');

    // Keep browser open for inspection
    console.log('\nBrowser will stay open. Press Ctrl+C to exit.');
    await new Promise(() => {}); // Keep running

  } catch (error) {
    console.error('Error:', error);
  }
}

main().catch(console.error);
