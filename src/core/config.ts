import { config as dotenvConfig } from 'dotenv';
import type { Config } from './types.js';
import type { AdsPowerConfig } from './adspower-connector.js';

dotenvConfig();

export function loadConfig(): Config {
  const apiKey = process.env.MINIMAX_API_KEY || '';

  return {
    browser: {
      headless: process.env.HEADLESS === 'true',
      viewport: {
        width: parseInt(process.env.VIEWPORT_WIDTH || '1920', 10),
        height: parseInt(process.env.VIEWPORT_HEIGHT || '1080', 10),
      },
      screenshotDir: process.env.SCREENSHOT_DIR || './screenshots',
      timeout: 30000,
    },
    minimax: {
      apiKey,
      apiHost: process.env.MINIMAX_API_HOST || 'https://api.minimax.io',
    },
    debug: process.env.DEBUG === 'true',
  };
}

export function loadAdsPowerConfig(): AdsPowerConfig {
  const profileId = process.env.ADSPOWER_PROFILE_ID;
  if (!profileId) {
    throw new Error('ADSPOWER_PROFILE_ID is required. Set it in .env file.');
  }

  return {
    profileId,
    apiHost: process.env.ADSPOWER_API_HOST || 'http://local.adspower.net:50325',
    headless: process.env.HEADLESS === 'true',
  };
}
