import { chromium, Browser, BrowserContext, Page } from 'playwright';

export interface AdsPowerConfig {
  apiHost?: string; // Default: http://local.adspower.net:50325
  profileId: string; // AdsPower profile/user ID
  headless?: boolean;
  launchArgs?: string[];
}

interface AdsPowerStartResponse {
  code: number;
  msg: string;
  data?: {
    ws: {
      puppeteer: string;
      selenium: string;
    };
    debug_port: string;
    webdriver: string;
  };
}

interface AdsPowerStatusResponse {
  code: number;
  msg: string;
  data?: {
    status: 'Active' | 'Inactive';
  };
}

export class AdsPowerConnector {
  private config: AdsPowerConfig;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;

  constructor(config: AdsPowerConfig) {
    this.config = {
      apiHost: config.apiHost || 'http://local.adspower.net:50325',
      ...config,
    };
  }

  /**
   * Check if AdsPower is running
   */
  async isAdsPowerRunning(): Promise<boolean> {
    try {
      const response = await fetch(`${this.config.apiHost}/status`);
      const data = await response.json();
      return data.code === 0;
    } catch {
      return false;
    }
  }

  /**
   * Check if profile browser is already open
   */
  async isProfileActive(): Promise<boolean> {
    try {
      const url = `${this.config.apiHost}/api/v1/browser/active?user_id=${this.config.profileId}`;
      const response = await fetch(url);
      const data = (await response.json()) as AdsPowerStatusResponse;
      return data.code === 0 && data.data?.status === 'Active';
    } catch {
      return false;
    }
  }

  /**
   * Start AdsPower browser profile and connect Playwright
   */
  async connect(): Promise<Page> {
    // Check if AdsPower is running
    const isRunning = await this.isAdsPowerRunning();
    if (!isRunning) {
      throw new Error('AdsPower is not running. Please start AdsPower first.');
    }

    // If profile is already active, stop it first to get fresh WebSocket URL
    const isActive = await this.isProfileActive();
    if (isActive) {
      console.log(`[AdsPower] Profile ${this.config.profileId} is already active, restarting...`);
      await this.stopProfile();
      await new Promise(resolve => setTimeout(resolve, 2000)); // Wait for profile to fully stop
    }

    // Build start URL with options
    const params = new URLSearchParams({
      user_id: this.config.profileId,
    });

    if (this.config.headless) {
      params.append('headless', '1');
    }

    if (this.config.launchArgs?.length) {
      params.append('launch_args', JSON.stringify(this.config.launchArgs));
    }

    // Start browser profile
    const startUrl = `${this.config.apiHost}/api/v1/browser/start?${params.toString()}`;
    console.log(`[AdsPower] Starting profile ${this.config.profileId}...`);

    const response = await fetch(startUrl);
    const data = (await response.json()) as AdsPowerStartResponse;

    if (data.code !== 0) {
      throw new Error(`AdsPower API error: ${data.msg}`);
    }

    if (!data.data?.ws?.puppeteer) {
      throw new Error('AdsPower did not return WebSocket URL');
    }

    // Connect Playwright via CDP
    const wsUrl = data.data.ws.puppeteer;
    console.log(`[AdsPower] Connecting to ${wsUrl}...`);

    this.browser = await chromium.connectOverCDP(wsUrl, {
      timeout: 60000,
    });

    // Get existing context or create new one
    const contexts = this.browser.contexts();
    this.context = contexts[0] || await this.browser.newContext();

    // Get existing page or create new one
    const pages = this.context.pages();
    this.page = pages[0] || await this.context.newPage();

    console.log(`[AdsPower] Connected to profile ${this.config.profileId}`);
    return this.page;
  }

  /**
   * Stop the browser profile in AdsPower
   */
  async stopProfile(): Promise<void> {
    try {
      const stopUrl = `${this.config.apiHost}/api/v1/browser/stop?user_id=${this.config.profileId}`;
      await fetch(stopUrl);
      console.log(`[AdsPower] Profile ${this.config.profileId} stopped`);
    } catch (e) {
      console.warn(`[AdsPower] Failed to stop profile: ${e}`);
    }
  }

  /**
   * Close the Playwright connection and optionally stop the profile
   */
  async close(shouldStopProfile: boolean = false): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.context = null;
      this.page = null;
    }

    if (shouldStopProfile) {
      await this.stopProfile();
    }
  }

  getPage(): Page | null {
    return this.page;
  }

  getBrowser(): Browser | null {
    return this.browser;
  }

  getContext(): BrowserContext | null {
    return this.context;
  }
}
