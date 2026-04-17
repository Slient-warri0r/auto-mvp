import { chromium, Browser, Page, BrowserContext } from 'playwright';
import { mkdir } from 'fs/promises';
import { join } from 'path';
import type { BrowserConfig, Action, Element } from './types.js';
import { AdsPowerConnector, type AdsPowerConfig } from './adspower-connector.js';

export class BrowserController {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: BrowserConfig;
  private screenshotCount = 0;
  private adsPowerConnector: AdsPowerConnector | null = null;

  constructor(config: BrowserConfig) {
    this.config = config;
  }

  /**
   * Initialize with a new browser instance
   */
  async init(): Promise<void> {
    await mkdir(this.config.screenshotDir, { recursive: true });

    this.browser = await chromium.launch({
      headless: this.config.headless,
    });

    this.context = await this.browser.newContext({
      viewport: this.config.viewport,
    });

    this.page = await this.context.newPage();
  }

  /**
   * Connect to an AdsPower browser profile instead of launching new browser
   */
  async connectAdsPower(adsPowerConfig: AdsPowerConfig): Promise<void> {
    await mkdir(this.config.screenshotDir, { recursive: true });

    this.adsPowerConnector = new AdsPowerConnector({
      ...adsPowerConfig,
      headless: this.config.headless,
    });

    this.page = await this.adsPowerConnector.connect();
    this.browser = this.adsPowerConnector.getBrowser();
    this.context = this.adsPowerConnector.getContext();

    // Set viewport if needed
    if (this.config.viewport) {
      await this.page?.setViewportSize(this.config.viewport);
    }
  }

  async navigate(url: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    // Auto-dismiss cookie banners
    await this.dismissCookieBanner();
  }

  /**
   * Attempt to dismiss cookie consent banners
   */
  async dismissCookieBanner(): Promise<void> {
    if (!this.page) return;

    const cookieButtonSelectors = [
      // Common accept button texts
      'button:has-text("Accept")',
      'button:has-text("Accept all")',
      'button:has-text("Accept All")',
      'button:has-text("Allow")',
      'button:has-text("Allow all")',
      'button:has-text("Got it")',
      'button:has-text("I agree")',
      'button:has-text("OK")',
      'button:has-text("Agree")',
      'button:has-text("Continue")',
      // Common class/id patterns
      '[data-testid="cookie-accept"]',
      '[data-testid="accept-cookies"]',
      '#accept-cookies',
      '.accept-cookies',
      '#cookie-accept',
      '.cookie-accept',
      // Specific to Evernote
      '[data-sentry-component="CookieBanner"] button',
    ];

    for (const selector of cookieButtonSelectors) {
      try {
        const btn = this.page.locator(selector).first();
        if (await btn.isVisible({ timeout: 500 })) {
          await btn.click({ timeout: 2000 });
          await this.page.waitForTimeout(500);
          console.log(`[Browser] Dismissed cookie banner with: ${selector}`);
          return;
        }
      } catch {
        // Continue to next selector
      }
    }
  }

  async screenshot(): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');

    this.screenshotCount++;
    const filename = `screenshot-${Date.now()}-${this.screenshotCount}.png`;
    const filepath = join(this.config.screenshotDir, filename);

    await this.page.screenshot({ path: filepath, fullPage: false });
    return filepath;
  }

  async executeAction(action: Action): Promise<boolean> {
    if (!this.page) throw new Error('Browser not initialized');

    try {
      switch (action.type) {
        case 'click':
          if (action.coordinates) {
            await this.page.mouse.click(action.coordinates[0], action.coordinates[1]);
          } else if (action.target) {
            const [x, y] = this.getCenterFromBbox(action.target.bbox);
            await this.page.mouse.click(x, y);
          }
          break;

        case 'type':
          if (action.value) {
            // Click first if target exists
            if (action.target) {
              const [x, y] = this.getCenterFromBbox(action.target.bbox);
              await this.page.mouse.click(x, y);
              await this.page.waitForTimeout(100);
            }
            await this.page.keyboard.type(action.value, { delay: 50 });
          }
          break;

        case 'scroll':
          const scrollAmount = parseInt(action.value || '300', 10);
          await this.page.mouse.wheel(0, scrollAmount);
          break;

        case 'hover':
          if (action.coordinates) {
            await this.page.mouse.move(action.coordinates[0], action.coordinates[1]);
          } else if (action.target) {
            const [x, y] = this.getCenterFromBbox(action.target.bbox);
            await this.page.mouse.move(x, y);
          }
          break;

        case 'wait':
          const waitTime = parseInt(action.value || '1000', 10);
          await this.page.waitForTimeout(waitTime);
          break;

        case 'navigate':
          if (action.value) {
            await this.navigate(action.value);
          }
          break;

        default:
          console.warn(`Unknown action type: ${action.type}`);
          return false;
      }

      // Wait for page to update after action
      await this.page.waitForTimeout(800);
      return true;
    } catch (error) {
      console.error(`Action failed:`, error);
      return false;
    }
  }

  private getCenterFromBbox(bbox: [number, number, number, number]): [number, number] {
    const [x1, y1, x2, y2] = bbox;
    return [(x1 + x2) / 2, (y1 + y2) / 2];
  }

  async close(stopAdsPowerProfile: boolean = false): Promise<void> {
    if (this.adsPowerConnector) {
      await this.adsPowerConnector.close(stopAdsPowerProfile);
      this.adsPowerConnector = null;
    } else if (this.browser) {
      await this.browser.close();
    }
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  getPage(): Page | null {
    return this.page;
  }
}
