/**
 * CAPTCHA Solver - 2captcha/anticaptcha integration
 *
 * Environment variables:
 * - CAPTCHA_SERVICE: "2captcha" | "anticaptcha" (default: 2captcha)
 * - CAPTCHA_API_KEY: API key for the service
 */

export interface CaptchaSolveResult {
  success: boolean;
  token?: string;
  error?: string;
  cost?: number;
}

export interface RecaptchaV2Options {
  siteKey: string;
  pageUrl: string;
  invisible?: boolean;
}

export class CaptchaSolver {
  private service: '2captcha' | 'anticaptcha';
  private apiKey: string;

  constructor(apiKey?: string, service?: '2captcha' | 'anticaptcha') {
    this.service = service || (process.env.CAPTCHA_SERVICE as any) || '2captcha';

    // Support multiple env var names
    this.apiKey = apiKey ||
      process.env.CAPTCHA_API_KEY ||
      (this.service === '2captcha' ? process.env.TWOCAPTCHA_API_KEY : process.env.ANTICAPTCHA_API_KEY) ||
      '';

    if (!this.apiKey) {
      console.warn('[CaptchaSolver] No API key provided. Set CAPTCHA_API_KEY env var.');
    }
  }

  /**
   * Solve reCAPTCHA v2
   */
  async solveRecaptchaV2(options: RecaptchaV2Options): Promise<CaptchaSolveResult> {
    if (!this.apiKey) {
      return { success: false, error: 'No API key configured' };
    }

    console.log(`[CaptchaSolver] Solving reCAPTCHA v2 via ${this.service}...`);
    console.log(`  Site key: ${options.siteKey.substring(0, 20)}...`);
    console.log(`  Page URL: ${options.pageUrl}`);

    try {
      if (this.service === '2captcha') {
        return await this.solve2Captcha(options);
      } else {
        return await this.solveAntiCaptcha(options);
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * 2captcha.com API
   */
  private async solve2Captcha(options: RecaptchaV2Options): Promise<CaptchaSolveResult> {
    // Step 1: Submit CAPTCHA task
    const submitUrl = new URL('https://2captcha.com/in.php');
    submitUrl.searchParams.set('key', this.apiKey);
    submitUrl.searchParams.set('method', 'userrecaptcha');
    submitUrl.searchParams.set('googlekey', options.siteKey);
    submitUrl.searchParams.set('pageurl', options.pageUrl);
    submitUrl.searchParams.set('json', '1');
    if (options.invisible) {
      submitUrl.searchParams.set('invisible', '1');
    }

    console.log('[2captcha] Submitting task...');
    const submitRes = await fetch(submitUrl.toString());
    const submitData = await submitRes.json();

    if (submitData.status !== 1) {
      return { success: false, error: submitData.request || 'Submit failed' };
    }

    const taskId = submitData.request;
    console.log(`[2captcha] Task ID: ${taskId}`);

    // Step 2: Poll for result (max 120s)
    const resultUrl = new URL('https://2captcha.com/res.php');
    resultUrl.searchParams.set('key', this.apiKey);
    resultUrl.searchParams.set('action', 'get');
    resultUrl.searchParams.set('id', taskId);
    resultUrl.searchParams.set('json', '1');

    for (let i = 0; i < 24; i++) {
      await this.sleep(5000);
      console.log(`[2captcha] Checking result... (${(i + 1) * 5}s)`);

      const resultRes = await fetch(resultUrl.toString());
      const resultData = await resultRes.json();

      if (resultData.status === 1) {
        console.log('[2captcha] CAPTCHA solved!');
        return {
          success: true,
          token: resultData.request,
          cost: 0.003, // ~$0.003 per reCAPTCHA v2
        };
      }

      if (resultData.request !== 'CAPCHA_NOT_READY') {
        return { success: false, error: resultData.request };
      }
    }

    return { success: false, error: 'Timeout waiting for solution' };
  }

  /**
   * anti-captcha.com API
   */
  private async solveAntiCaptcha(options: RecaptchaV2Options): Promise<CaptchaSolveResult> {
    // Step 1: Create task
    console.log('[anticaptcha] Creating task...');
    const createRes = await fetch('https://api.anti-captcha.com/createTask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientKey: this.apiKey,
        task: {
          type: options.invisible ? 'RecaptchaV2TaskProxyless' : 'RecaptchaV2TaskProxyless',
          websiteURL: options.pageUrl,
          websiteKey: options.siteKey,
          isInvisible: options.invisible || false,
        },
      }),
    });

    const createData = await createRes.json();
    if (createData.errorId !== 0) {
      return { success: false, error: createData.errorDescription || 'Create task failed' };
    }

    const taskId = createData.taskId;
    console.log(`[anticaptcha] Task ID: ${taskId}`);

    // Step 2: Poll for result
    for (let i = 0; i < 24; i++) {
      await this.sleep(5000);
      console.log(`[anticaptcha] Checking result... (${(i + 1) * 5}s)`);

      const resultRes = await fetch('https://api.anti-captcha.com/getTaskResult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientKey: this.apiKey,
          taskId: taskId,
        }),
      });

      const resultData = await resultRes.json();

      if (resultData.status === 'ready') {
        console.log('[anticaptcha] CAPTCHA solved!');
        return {
          success: true,
          token: resultData.solution.gRecaptchaResponse,
          cost: resultData.cost,
        };
      }

      if (resultData.errorId !== 0) {
        return { success: false, error: resultData.errorDescription };
      }
    }

    return { success: false, error: 'Timeout waiting for solution' };
  }

  /**
   * Get account balance
   */
  async getBalance(): Promise<number | null> {
    try {
      if (this.service === '2captcha') {
        const url = `https://2captcha.com/res.php?key=${this.apiKey}&action=getbalance&json=1`;
        const res = await fetch(url);
        const data = await res.json();
        return data.status === 1 ? parseFloat(data.request) : null;
      } else {
        const res = await fetch('https://api.anti-captcha.com/getBalance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientKey: this.apiKey }),
        });
        const data = await res.json();
        return data.errorId === 0 ? data.balance : null;
      }
    } catch {
      return null;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Helper: Extract reCAPTCHA siteKey from page
 */
export async function extractRecaptchaSiteKey(page: any): Promise<string | null> {
  try {
    // Try data-sitekey attribute
    const siteKey = await page.locator('[data-sitekey]').first().getAttribute('data-sitekey');
    if (siteKey) return siteKey;

    // Try to extract from iframe src
    const iframeSrc = await page.locator('iframe[src*="recaptcha"]').first().getAttribute('src');
    if (iframeSrc) {
      const match = iframeSrc.match(/[?&]k=([^&]+)/);
      if (match) return match[1];
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Helper: Inject reCAPTCHA token into page
 */
export async function injectRecaptchaToken(page: any, token: string): Promise<boolean> {
  try {
    // Set the response in textarea
    await page.evaluate((t: string) => {
      const textarea = document.querySelector('textarea[name="g-recaptcha-response"]') as HTMLTextAreaElement;
      if (textarea) {
        textarea.value = t;
        textarea.style.display = 'block'; // Make visible for debugging
      }

      // Also try to call callback if exists
      const callback = (window as any).___grecaptcha_cfg?.clients?.[0]?.o?.callback;
      if (typeof callback === 'function') {
        callback(t);
      }
    }, token);

    return true;
  } catch {
    return false;
  }
}

// Export singleton for convenience
let defaultSolver: CaptchaSolver | null = null;

export function getCaptchaSolver(): CaptchaSolver {
  if (!defaultSolver) {
    defaultSolver = new CaptchaSolver();
  }
  return defaultSolver;
}
