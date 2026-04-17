/**
 * Test AdsPower network connectivity
 */
import { chromium } from 'playwright';

async function testNetwork() {
  const profileId = process.env.ADSPOWER_PROFILE_ID || 'k15xkcrv';
  const apiHost = process.env.ADSPOWER_API_HOST || 'http://local.adspower.net:50325';

  console.log(`Testing AdsPower profile: ${profileId}`);

  // Stop any existing profile
  try {
    await fetch(`${apiHost}/api/v1/browser/stop?user_id=${profileId}`);
    await new Promise(r => setTimeout(r, 2000));
  } catch {}

  // Start profile
  const startUrl = `${apiHost}/api/v1/browser/start?user_id=${profileId}`;
  const response = await fetch(startUrl);
  const data = await response.json();

  if (data.code !== 0) {
    console.error('Failed to start profile:', data.msg);
    return;
  }

  const wsUrl = data.data.ws.puppeteer;
  console.log(`Connecting to: ${wsUrl}`);

  const browser = await chromium.connectOverCDP(wsUrl, { timeout: 60000 });
  const context = browser.contexts()[0];
  const page = context?.pages()[0] || await context.newPage();

  try {
    // Test 1: Simple page
    console.log('\n--- Test 1: example.com ---');
    await page.goto('https://example.com', { timeout: 30000 });
    console.log('✅ example.com loaded');

    // Test 2: Google
    console.log('\n--- Test 2: google.com ---');
    await page.goto('https://google.com', { timeout: 30000 });
    console.log('✅ google.com loaded');

    // Test 3: japaneseclass.jp with longer timeout and no wait
    console.log('\n--- Test 3: japaneseclass.jp ---');
    try {
      await page.goto('https://japaneseclass.jp', {
        timeout: 90000,
        waitUntil: 'commit' // Minimal wait - just when navigation commits
      });
      console.log('✅ japaneseclass.jp navigation committed');

      // Wait a bit for content
      await page.waitForTimeout(5000);

      // Check page content
      const title = await page.title();
      console.log(`   Title: ${title}`);

      // Take screenshot
      await page.screenshot({ path: './screenshots/adspower-jclass-test.png' });
      console.log('   Screenshot saved');

    } catch (e: any) {
      console.log(`❌ japaneseclass.jp failed: ${e.message}`);
    }

  } finally {
    await browser.close();
    // Don't stop the profile - keep it open for inspection
  }
}

testNetwork().catch(console.error);
