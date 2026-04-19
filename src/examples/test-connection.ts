/**
 * Quick test - check if browser can connect to internet
 */

import { AdsPowerConnector } from '../core/adspower-connector.js';

async function main() {
  const profileId = process.env.ADSPOWER_PROFILE_ID || 'k15xkcrv';
  const connector = new AdsPowerConnector({
    profileId,
    apiHost: process.env.ADSPOWER_API_HOST || 'http://local.adspower.net:50325',
  });

  try {
    console.log('Connecting...');
    const page = await connector.connect();
    console.log('Connected!');

    // Test different sites
    const urls = [
      'https://www.google.com',
      'https://www.facebook.com',
      'https://www.tumblr.com',
    ];

    for (const url of urls) {
      console.log(`\nTrying: ${url}`);
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
        console.log(`  ✅ Success! URL: ${page.url()}`);
      } catch (e: any) {
        console.log(`  ❌ Failed: ${e.message}`);
      }
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: './screenshots/test-connection.png' });
    console.log('\nScreenshots: ./screenshots/test-connection.png');

  } catch (error) {
    console.error('Error:', error);
  } finally {
    console.log('\nBrowser stays open. Press Ctrl+C to exit.');
    await new Promise(() => {});
  }
}

main().catch(console.error);
