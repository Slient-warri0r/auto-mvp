/**
 * Browser Automation SDK
 * Reusable module for integrating browser automation into other projects
 *
 * Features:
 * - AdsPower anti-detect browser integration
 * - Playwright-based element detection
 * - MiniMax AI for intelligent decisions
 * - Gmail IMAP for email verification
 * - Forum/form automation
 */

import { chromium, Browser, Page, BrowserContext } from 'playwright';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

export interface AdsPowerConfig {
  profileId: string;
  apiHost?: string; // Default: http://local.adspower.net:50325
}

export interface GmailConfig {
  user: string;
  password: string; // Google App Password
  host?: string;
  port?: number;
}

export interface MiniMaxConfig {
  apiKey: string;
  model?: string; // Default: MiniMax-M2.7-highspeed
}

export interface AutomationConfig {
  adspower?: AdsPowerConfig;
  gmail?: GmailConfig;
  minimax?: MiniMaxConfig;
  headless?: boolean;
  timeout?: number;
}

export interface Element {
  type: string;
  label: string;
  bbox: [number, number, number, number]; // [x, y, width, height]
  attributes?: Record<string, string>;
}

export interface Action {
  type: 'click' | 'type' | 'scroll' | 'wait';
  target?: Element;
  value?: string;
}

export interface VerificationResult {
  found: boolean;
  code?: string;
  link?: string;
  subject?: string;
  from?: string;
  fullText?: string;
}

// ============================================================================
// ADSPOWER CLIENT
// ============================================================================

export class AdsPowerClient {
  private apiHost: string;

  constructor(apiHost = 'http://local.adspower.net:50325') {
    this.apiHost = apiHost;
  }

  async startProfile(profileId: string): Promise<{ wsEndpoint: string }> {
    // Check if already running
    const checkRes = await fetch(`${this.apiHost}/api/v1/browser/active?user_id=${profileId}`);
    const checkData = await checkRes.json();

    if (checkData.data?.status === 'Active') {
      // Stop and restart
      await fetch(`${this.apiHost}/api/v1/browser/stop?user_id=${profileId}`);
      await new Promise(r => setTimeout(r, 2000));
    }

    // Start profile
    const startRes = await fetch(`${this.apiHost}/api/v1/browser/start?user_id=${profileId}`);
    const startData = await startRes.json();

    if (startData.code !== 0) {
      throw new Error(`AdsPower error: ${startData.msg}`);
    }

    return {
      wsEndpoint: startData.data.ws.puppeteer,
    };
  }

  async stopProfile(profileId: string): Promise<void> {
    await fetch(`${this.apiHost}/api/v1/browser/stop?user_id=${profileId}`);
  }
}

// ============================================================================
// BROWSER AUTOMATION
// ============================================================================

export class BrowserAutomation {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private config: AutomationConfig;
  private adspowerClient: AdsPowerClient | null = null;

  constructor(config: AutomationConfig = {}) {
    this.config = {
      timeout: 30000,
      headless: false,
      ...config,
    };
  }

  /**
   * Connect to AdsPower browser profile
   */
  async connectAdsPower(profileId: string, apiHost?: string): Promise<Page> {
    this.adspowerClient = new AdsPowerClient(apiHost);
    const { wsEndpoint } = await this.adspowerClient.startProfile(profileId);

    this.browser = await chromium.connectOverCDP(wsEndpoint);
    const contexts = this.browser.contexts();
    this.context = contexts[0] || await this.browser.newContext();
    const pages = this.context.pages();
    this.page = pages[0] || await this.context.newPage();

    return this.page;
  }

  /**
   * Launch a regular browser (without AdsPower)
   */
  async launch(): Promise<Page> {
    this.browser = await chromium.launch({
      headless: this.config.headless,
    });
    this.context = await this.browser.newContext();
    this.page = await this.context.newPage();
    return this.page;
  }

  /**
   * Get current page
   */
  getPage(): Page | null {
    return this.page;
  }

  /**
   * Navigate to URL
   */
  async goto(url: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.goto(url, {
      waitUntil: 'networkidle',
      timeout: this.config.timeout,
    });
  }

  /**
   * Detect interactive elements on page
   */
  async detectElements(prompt?: string): Promise<Element[]> {
    if (!this.page) throw new Error('Browser not initialized');

    const elements = await this.page.evaluate(() => {
      const results: any[] = [];
      const selectors = 'a, button, input, textarea, select, [role="button"], [onclick]';

      document.querySelectorAll(selectors).forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        if (rect.top < 0 || rect.top > window.innerHeight) return;

        const htmlEl = el as HTMLElement;
        const type = el.tagName.toLowerCase();
        const label =
          htmlEl.innerText?.slice(0, 50) ||
          el.getAttribute('placeholder') ||
          el.getAttribute('aria-label') ||
          el.getAttribute('title') ||
          el.getAttribute('name') ||
          '';

        results.push({
          type,
          label: label.trim(),
          bbox: [rect.x, rect.y, rect.width, rect.height],
          attributes: {
            id: el.id,
            name: el.getAttribute('name'),
            type: el.getAttribute('type'),
            href: el.getAttribute('href'),
          },
        });
      });

      return results.slice(0, 50);
    });

    // Score elements based on prompt if provided
    if (prompt) {
      const keywords = prompt.toLowerCase().split(/\s+/);
      elements.forEach((el: any) => {
        const text = `${el.label} ${el.attributes?.name || ''} ${el.attributes?.id || ''}`.toLowerCase();
        el.score = keywords.filter(kw => text.includes(kw)).length;
      });
      elements.sort((a: any, b: any) => b.score - a.score);
    }

    return elements;
  }

  /**
   * Click on element
   */
  async click(element: Element): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    const [x, y] = [
      element.bbox[0] + element.bbox[2] / 2,
      element.bbox[1] + element.bbox[3] / 2,
    ];
    await this.page.mouse.click(x, y);
  }

  /**
   * Click by selector
   */
  async clickSelector(selector: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.click(selector, { timeout: this.config.timeout });
  }

  /**
   * Type text into element
   */
  async type(element: Element, text: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.click(element);
    await this.page.waitForTimeout(300);
    await this.page.keyboard.type(text, { delay: 50 });
  }

  /**
   * Fill input by selector
   */
  async fill(selector: string, text: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.fill(selector, text);
  }

  /**
   * Take screenshot
   */
  async screenshot(path: string): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.screenshot({ path });
  }

  /**
   * Wait for timeout
   */
  async wait(ms: number): Promise<void> {
    if (!this.page) throw new Error('Browser not initialized');
    await this.page.waitForTimeout(ms);
  }

  /**
   * Get page text content
   */
  async getTextContent(): Promise<string> {
    if (!this.page) throw new Error('Browser not initialized');
    return await this.page.textContent('body') || '';
  }

  /**
   * Get current URL
   */
  getUrl(): string {
    if (!this.page) throw new Error('Browser not initialized');
    return this.page.url();
  }

  /**
   * Close browser
   */
  async close(stopAdsPower = false): Promise<void> {
    if (this.browser) {
      if (!stopAdsPower) {
        // Just disconnect, don't close AdsPower profile
        await this.browser.close();
      }
    }
    this.browser = null;
    this.context = null;
    this.page = null;
  }
}

// ============================================================================
// MINIMAX AI CLIENT
// ============================================================================

export class MiniMaxAI {
  private apiKey: string;
  private model: string;
  private baseUrl = 'https://api.minimax.io/anthropic/v1/messages';

  constructor(apiKey: string, model = 'MiniMax-M2.7-highspeed') {
    this.apiKey = apiKey;
    this.model = model;
  }

  /**
   * Analyze elements and decide next action
   */
  async decideAction(
    elements: Element[],
    goal: string,
    actionHistory: string[] = [],
    currentUrl = ''
  ): Promise<{ action: Action | null; reasoning: string; isComplete: boolean }> {
    const elementsList = elements
      .slice(0, 30)
      .map((e, i) => `${i + 1}. [${e.type}] "${e.label}" ${e.attributes?.type ? `type="${e.attributes.type}"` : ''}`)
      .join('\n');

    const historyText = actionHistory.length > 0
      ? `\nActions taken:\n${actionHistory.map((a, i) => `${i + 1}. ${a}`).join('\n')}`
      : '';

    const prompt = `Browser automation. Output JSON only.
Format: {"action": {"type": "click|type", "elementIndex": N, "value": "text"}, "reasoning": "why", "isComplete": false}
- elementIndex is 1-based
- If task done: {"action": null, "reasoning": "done", "isComplete": true}

Page: ${currentUrl}
Goal: ${goal}
${historyText}

Elements:
${elementsList}

Next action? JSON only.`;

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 1024,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      const data = await response.json();
      const text = data.content?.find((c: any) => c.type === 'text')?.text || '';

      // Parse JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return { action: null, reasoning: 'Failed to parse response', isComplete: false };
      }

      const parsed = JSON.parse(jsonMatch[0]);

      let action: Action | null = null;
      if (parsed.action?.elementIndex) {
        const element = elements[parsed.action.elementIndex - 1];
        if (element) {
          action = {
            type: parsed.action.type || 'click',
            target: element,
            value: parsed.action.value,
          };
        }
      }

      return {
        action,
        reasoning: parsed.reasoning || '',
        isComplete: parsed.isComplete || false,
      };
    } catch (error) {
      console.error('MiniMax AI error:', error);
      return { action: null, reasoning: 'AI error', isComplete: false };
    }
  }
}

// ============================================================================
// GMAIL IMAP CHECKER
// ============================================================================

export class GmailChecker {
  private config: GmailConfig;

  constructor(config: GmailConfig) {
    this.config = {
      host: 'imap.gmail.com',
      port: 993,
      ...config,
    };
  }

  /**
   * Check for verification email
   * Note: Requires 'imap-simple' and 'mailparser' packages
   */
  async checkForEmail(
    toEmail: string,
    options: { maxAge?: number; subjectContains?: string } = {}
  ): Promise<VerificationResult> {
    // Dynamic import to avoid requiring imap-simple in all projects
    const ImapModule = await import('imap-simple') as any;
    const Imap = ImapModule.default ?? ImapModule;
    const mailparser = await import('mailparser');
    const simpleParser = mailparser.simpleParser;

    const connection = await Imap.connect({
      imap: {
        user: this.config.user,
        password: this.config.password,
        host: this.config.host!,
        port: this.config.port!,
        tls: true,
        authTimeout: 30000,
        tlsOptions: { rejectUnauthorized: false },
      },
    });

    try {
      await connection.openBox('INBOX');

      const sinceDate = new Date(Date.now() - (options.maxAge || 10) * 60 * 1000);
      const messages = await connection.search(
        ['UNSEEN', ['SINCE', sinceDate]],
        { bodies: [''], markSeen: false }
      );

      for (const msg of messages) {
        const raw = msg.parts.find((p: any) => p.which === '')?.body;
        if (!raw) continue;

        const parsed = await simpleParser(raw);
        const toAddr = parsed.to;
        const emailTo = Array.isArray(toAddr) ? toAddr[0]?.text || '' : toAddr?.text || '';

        if (!emailTo.toLowerCase().includes(toEmail.toLowerCase().split('@')[0])) {
          continue;
        }

        if (options.subjectContains) {
          if (!parsed.subject?.toLowerCase().includes(options.subjectContains.toLowerCase())) {
            continue;
          }
        }

        const text = parsed.text || parsed.html || '';

        // Extract verification code
        const codeMatch = text.match(/(?:code|OTP)[:\s]+(\d{4,8})/i) || text.match(/\b(\d{6})\b/);
        const code = codeMatch?.[1];

        // Extract verification link
        const linkMatch = text.match(/https?:\/\/[^\s<>"]+(?:verify|confirm|activate|token=|code=)[^\s<>"]*/i);
        const link = linkMatch?.[0]?.replace(/[<>"']$/, '');

        const fromAddr = parsed.from;
        const emailFrom = Array.isArray(fromAddr) ? fromAddr[0]?.text || '' : fromAddr?.text || '';

        return {
          found: true,
          code,
          link,
          subject: parsed.subject,
          from: emailFrom,
          fullText: text.slice(0, 1000),
        };
      }

      return { found: false };
    } finally {
      connection.end();
    }
  }

  /**
   * Wait for verification email with polling
   */
  async waitForEmail(
    toEmail: string,
    options: { timeout?: number; pollInterval?: number; maxAge?: number; subjectContains?: string } = {}
  ): Promise<VerificationResult> {
    const { timeout = 120000, pollInterval = 10000, ...checkOptions } = options;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const result = await this.checkForEmail(toEmail, checkOptions);
      if (result.found) return result;
      await new Promise(r => setTimeout(r, pollInterval));
    }

    return { found: false };
  }
}

// ============================================================================
// HIGH-LEVEL AUTOMATION FUNCTIONS
// ============================================================================

/**
 * Auto-fill a form based on field mapping
 */
export async function autoFillForm(
  automation: BrowserAutomation,
  fields: Record<string, string>
): Promise<void> {
  for (const [selector, value] of Object.entries(fields)) {
    try {
      await automation.fill(selector, value);
    } catch (error) {
      console.warn(`Failed to fill ${selector}:`, error);
    }
  }
}

/**
 * Automated registration flow
 */
export async function autoRegister(
  automation: BrowserAutomation,
  url: string,
  credentials: { email: string; password: string; username?: string },
  ai?: MiniMaxAI
): Promise<{ success: boolean; message: string }> {
  await automation.goto(url);
  await automation.wait(2000);

  if (ai) {
    // AI-driven registration
    const actionHistory: string[] = [];
    const prompt = `Register account with email ${credentials.email}, password ${credentials.password}${credentials.username ? `, username ${credentials.username}` : ''}`;

    for (let i = 0; i < 15; i++) {
      const elements = await automation.detectElements(prompt);
      const decision = await ai.decideAction(elements, prompt, actionHistory, automation.getUrl());

      if (decision.isComplete) {
        return { success: true, message: 'Registration completed' };
      }

      if (decision.action?.target) {
        if (decision.action.type === 'click') {
          await automation.click(decision.action.target);
          actionHistory.push(`Clicked "${decision.action.target.label}"`);
        } else if (decision.action.type === 'type' && decision.action.value) {
          await automation.type(decision.action.target, decision.action.value);
          actionHistory.push(`Typed in "${decision.action.target.label}"`);
        }
      }

      await automation.wait(1500);
    }
  }

  return { success: false, message: 'Registration flow not completed' };
}

/**
 * Post to forum (bbPress compatible)
 */
export async function postToForum(
  automation: BrowserAutomation,
  forumUrl: string,
  post: { title: string; content: string; tags?: string },
  login?: { username: string; password: string; loginUrl?: string }
): Promise<{ success: boolean; postUrl?: string; message: string }> {
  const page = automation.getPage();
  if (!page) throw new Error('Browser not initialized');

  // Login if credentials provided
  if (login) {
    await automation.goto(login.loginUrl || forumUrl);
    await automation.wait(2000);

    const bodyText = await automation.getTextContent();
    if (!bodyText.includes('Déconnexion') && !bodyText.includes('Logout')) {
      // Try to find and fill login form
      try {
        await automation.fill('#login_email, #user_login, input[name="log"]', login.username);
        await automation.fill('#login_pass, #user_pass, input[name="pwd"]', login.password);
        await automation.clickSelector('#login_button, #wp-submit, button[type="submit"]');
        await automation.wait(3000);
      } catch (error) {
        console.warn('Login form not found or failed');
      }
    }
  }

  // Go to forum
  await automation.goto(forumUrl);
  await automation.wait(2000);

  // Scroll to find form
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await automation.wait(1000);

  // Fill topic form
  try {
    await automation.fill('#bbp_topic_title', post.title);
    await automation.fill('#bbp_topic_content', post.content);

    if (post.tags) {
      await automation.fill('#bbp_topic_tags', post.tags);
    }

    // Submit
    await automation.clickSelector('#bbp_topic_submit');
    await automation.wait(5000);

    const newUrl = automation.getUrl();
    if (newUrl.includes('/topic/')) {
      return { success: true, postUrl: newUrl, message: 'Topic created successfully' };
    }

    return { success: false, message: 'Topic creation unclear - check manually' };
  } catch (error) {
    return { success: false, message: `Error: ${error}` };
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  BrowserAutomation,
  AdsPowerClient,
  MiniMaxAI,
  GmailChecker,
  autoFillForm,
  autoRegister,
  postToForum,
};
