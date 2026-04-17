import { BrowserController } from './browser-controller.js';
import { MiniMaxVisionClient } from './minimax-vision-client.js';
import { PlaywrightElementDetector } from './playwright-element-detector.js';
import { MiniMaxTextAnalyzer } from './minimax-text-analyzer.js';
import type { AdsPowerConfig } from './adspower-connector.js';
import type { Config, AutomationTask, AutomationStep, Action, VisionResult, Element } from './types.js';

export interface OrchestratorOptions {
  maxSteps?: number;
  stepDelay?: number;
  usePlaywrightDetector?: boolean; // Use Playwright instead of MiniMax Vision
  useMiniMaxAI?: boolean; // Use MiniMax for intelligent decisions (text-based)
  adsPowerConfig?: AdsPowerConfig; // Use AdsPower browser profile
  onStep?: (step: AutomationStep) => void;
  onComplete?: (task: AutomationTask) => void;
  onError?: (error: Error, task: AutomationTask) => void;
}

type ResolvedOptions = Required<Omit<OrchestratorOptions, 'adsPowerConfig' | 'useMiniMaxAI'>> & {
  adsPowerConfig?: AdsPowerConfig;
  useMiniMaxAI?: boolean;
};

export class AutomationOrchestrator {
  private browser: BrowserController;
  private vision: MiniMaxVisionClient;
  private playwrightDetector: PlaywrightElementDetector | null = null;
  private miniMaxAnalyzer: MiniMaxTextAnalyzer | null = null;
  private config: Config;
  private options: ResolvedOptions;
  private actionHistory: Set<string> = new Set();
  private actionHistoryList: string[] = [];
  private actionRepeatCount: Map<string, number> = new Map();

  constructor(config: Config, options: OrchestratorOptions = {}) {
    this.config = config;
    this.browser = new BrowserController(config.browser);
    this.vision = new MiniMaxVisionClient(config.minimax);
    this.options = {
      maxSteps: options.maxSteps ?? 20,
      stepDelay: options.stepDelay ?? 1000,
      usePlaywrightDetector: options.usePlaywrightDetector ?? false,
      useMiniMaxAI: options.useMiniMaxAI,
      adsPowerConfig: options.adsPowerConfig,
      onStep: options.onStep ?? (() => {}),
      onComplete: options.onComplete ?? (() => {}),
      onError: options.onError ?? (() => {}),
    };

    // Initialize MiniMax text analyzer if enabled
    if (options.useMiniMaxAI && config.minimax.apiKey) {
      this.miniMaxAnalyzer = new MiniMaxTextAnalyzer(config.minimax.apiKey);
    }
  }

  async init(): Promise<void> {
    // Use AdsPower if configured, otherwise launch new browser
    if (this.options.adsPowerConfig) {
      await this.browser.connectAdsPower(this.options.adsPowerConfig);
    } else {
      await this.browser.init();
    }

    if (this.options.usePlaywrightDetector) {
      const page = this.browser.getPage();
      if (page) {
        this.playwrightDetector = new PlaywrightElementDetector(page);
      }
    }
  }

  async execute(prompt: string, startUrl?: string): Promise<AutomationTask> {
    // Reset action tracking for new task
    this.actionHistory = new Set();
    this.actionHistoryList = [];
    this.actionRepeatCount = new Map();

    const task: AutomationTask = {
      id: `task-${Date.now()}`,
      prompt,
      status: 'running',
      steps: [],
      startedAt: new Date(),
    };

    try {
      // Navigate to start URL if provided
      if (startUrl) {
        await this.browser.navigate(startUrl);
        await this.delay(1000); // Wait for page load
      }

      let stepCount = 0;
      let isComplete = false;
      let context = '';

      while (!isComplete && stepCount < this.options.maxSteps) {
        stepCount++;

        // 1. Capture screenshot
        const screenshotPath = await this.browser.screenshot();
        this.log(`Step ${stepCount}: Screenshot captured`);

        // 2. Analyze page elements
        let visionResult: VisionResult;
        if (this.options.usePlaywrightDetector && this.playwrightDetector) {
          visionResult = await this.playwrightDetector.detectElements(prompt);
          this.log(`Step ${stepCount}: Playwright detection - ${visionResult.elements.length} elements found`);
        } else {
          visionResult = await this.vision.analyzeScreenshot(screenshotPath, prompt, context);
          this.log(`Step ${stepCount}: Vision analysis complete - ${visionResult.elements.length} elements found`);
        }

        // 3. Determine next action (use MiniMax AI if enabled, otherwise rule-based)
        let action: Action | null;
        let aiReasoning = '';

        if (this.miniMaxAnalyzer && this.options.useMiniMaxAI) {
          const pageUrl = this.browser.getPage()?.url() || startUrl || '';
          const result = await this.miniMaxAnalyzer.analyzeAndDecide(
            visionResult.elements,
            prompt,
            this.actionHistoryList,
            pageUrl
          );
          action = result.action;
          aiReasoning = result.reasoning;
          if (result.isComplete) {
            this.log(`Step ${stepCount}: AI determined task complete - ${aiReasoning}`);
            isComplete = true;
            break;
          }
          this.log(`Step ${stepCount}: AI decision - ${aiReasoning}`);
        } else {
          action = this.determineAction(visionResult, prompt);
        }

        if (!action) {
          this.log(`Step ${stepCount}: No action determined, marking complete`);
          isComplete = true;
          break;
        }

        // 4. Execute action
        const targetLabel = action.target?.label || action.value || '';
        const targetBbox = action.target?.bbox || [];
        this.log(`Step ${stepCount}: Executing ${action.type} on "${targetLabel}" at [${targetBbox.join(',')}]`);
        const success = await this.browser.executeAction(action);

        // Track actions to enable sequencing (e.g., login flow)
        const actionKey = `${action.type}-${targetLabel}`;
        this.actionHistory.add(actionKey);
        this.actionHistoryList.push(`${action.type} "${targetLabel}"${action.value ? ` value="${action.value}"` : ''}`);

        // Detect repeated actions to avoid infinite loops
        const repeatCount = (this.actionRepeatCount.get(actionKey) || 0) + 1;
        this.actionRepeatCount.set(actionKey, repeatCount);

        if (repeatCount >= 3) {
          this.log(`Step ${stepCount}: Same action repeated ${repeatCount} times, marking complete`);
          isComplete = true;
          break;
        }

        // 5. Record step
        const step: AutomationStep = {
          id: stepCount,
          action,
          screenshot: screenshotPath,
          visionResult,
          success,
          timestamp: new Date(),
        };

        task.steps.push(step);
        this.options.onStep(step);

        // 6. Update context for next iteration
        context = this.buildContext(task.steps);

        // 7. Check if complete
        if (visionResult.isComplete) {
          isComplete = true;
        }

        // 8. Check for errors
        if (visionResult.errors?.length && visionResult.errors.length > 0) {
          this.log(`Step ${stepCount}: Errors detected: ${visionResult.errors.join(', ')}`);
        }

        await this.delay(this.options.stepDelay);
      }

      task.status = 'completed';
      task.completedAt = new Date();
      this.options.onComplete(task);

    } catch (error) {
      task.status = 'failed';
      task.error = error instanceof Error ? error.message : String(error);
      task.completedAt = new Date();
      this.options.onError(error instanceof Error ? error : new Error(String(error)), task);
    }

    return task;
  }

  private determineAction(visionResult: VisionResult, prompt: string): Action | null {
    const { elements, suggestedAction } = visionResult;

    if (!elements.length && !suggestedAction) {
      return null;
    }

    // Parse suggested action if available
    if (suggestedAction) {
      const parsedAction = this.parseSuggestedAction(suggestedAction, elements);
      if (parsedAction) return parsedAction;
    }

    // Auto-determine based on prompt keywords and elements
    const promptLower = prompt.toLowerCase();

    // Login/Register flow detection
    if (promptLower.includes('login') || promptLower.includes('đăng nhập') ||
        promptLower.includes('register') || promptLower.includes('đăng ký') ||
        promptLower.includes('sign up') || promptLower.includes('sign in')) {
      return this.handleLoginFlow(elements, prompt);
    }

    // Click flow detection
    if (promptLower.includes('click') || promptLower.includes('bấm') || promptLower.includes('nhấn')) {
      const targetElement = this.findRelevantElement(elements, prompt);
      if (targetElement) {
        return { type: 'click', target: targetElement };
      }
    }

    // Type/input flow detection
    if (promptLower.includes('type') || promptLower.includes('nhập') || promptLower.includes('điền')) {
      const inputElement = elements.find(e => e.type === 'input' || e.type === 'textarea');
      if (inputElement) {
        const valueMatch = prompt.match(/["']([^"']+)["']/);
        return {
          type: 'type',
          target: inputElement,
          value: valueMatch?.[1] || '',
        };
      }
    }

    // Default: click first interactive element
    const interactiveElement = elements.find(e =>
      ['button', 'link', 'input', 'select'].includes(e.type)
    );

    if (interactiveElement) {
      return { type: 'click', target: interactiveElement };
    }

    return null;
  }

  private handleLoginFlow(elements: Element[], prompt: string): Action | null {
    const emailMatch = prompt.match(/[\w.-]+@[\w.-]+\.\w+/);
    const passMatch = prompt.match(/password[:\s]+["']?([^"'\s]+)/i);

    // Handle intermediate selection steps (e.g., "For my productivity" / "For work")
    const productivityOption = elements.find(e =>
      (e.type === 'link' || e.type === 'button') &&
      (e.label.toLowerCase().includes('for my productivity') ||
        e.label.toLowerCase().includes('personal') ||
        e.label.toLowerCase().includes('for me'))
    );

    if (productivityOption && !this.actionHistory.has(`click-${productivityOption.label}`)) {
      return { type: 'click', target: productivityOption };
    }

    // Find email/username input
    const emailInput = elements.find(e =>
      e.type === 'input' &&
      (e.label.toLowerCase().includes('email') ||
        e.label.toLowerCase().includes('username') ||
        e.label.toLowerCase().includes('user'))
    );

    // Find password input
    const passwordInput = elements.find(e =>
      e.type === 'input' &&
      (e.label.toLowerCase().includes('password') ||
        e.label.toLowerCase().includes('mật khẩu') ||
        e.attributes?.type === 'password')
    );

    // Find login/signin/join/register button or link
    const isRegisterFlow = prompt.toLowerCase().includes('register') ||
      prompt.toLowerCase().includes('đăng ký') ||
      prompt.toLowerCase().includes('sign up') ||
      prompt.toLowerCase().includes('inscription');

    const loginButton = elements.find(e => {
      if (e.type !== 'button' && e.type !== 'link') return false;
      const label = e.label.toLowerCase();

      // Prioritize registration buttons for register flows
      if (isRegisterFlow) {
        if (label.includes('start for free') ||
            label.includes('get started') ||
            label.includes('sign up') ||
            label.includes('register') ||
            label.includes('create account') ||
            label.includes('get evernote') ||
            label.includes('inscription') ||  // French
            label.includes('đăng ký')) {
          return true;
        }
      }

      return label.includes('login') ||
        label.includes('sign in') ||
        label.includes('sign up') ||
        label.includes('join') ||
        label.includes('inscription') ||  // French register
        label.includes('se connecter') ||  // French login
        label.includes('đăng nhập') ||
        label.includes('đăng ký');
    });

    // Check what we've already done based on action history (case-insensitive)
    const hasTypedEmail = Array.from(this.actionHistory).some(k =>
      k.toLowerCase().startsWith('type-') &&
      (k.toLowerCase().includes('email') || k.toLowerCase().includes('user') || k.toLowerCase().includes('login'))
    );
    const hasTypedPassword = Array.from(this.actionHistory).some(k =>
      k.toLowerCase().startsWith('type-') &&
      (k.toLowerCase().includes('password') || k.toLowerCase().includes('passw') || k.toLowerCase().includes('mot de passe'))
    );

    this.log(`Login flow: hasTypedEmail=${hasTypedEmail}, hasTypedPassword=${hasTypedPassword}, history=[${Array.from(this.actionHistory).join(', ')}]`);

    // If no email input visible but login button exists, click it first to open login form
    if (!emailInput && loginButton && !this.actionHistory.has(`click-${loginButton.label}`)) {
      return { type: 'click', target: loginButton };
    }

    // Sequence: email -> password -> submit
    if (emailInput && emailMatch && !hasTypedEmail) {
      return { type: 'type', target: emailInput, value: emailMatch[0] };
    }

    if (passwordInput && passMatch && !hasTypedPassword) {
      return { type: 'type', target: passwordInput, value: passMatch[1] };
    }

    // Find submit button (Sign In, Login, Submit, Continue)
    // Exclude social login buttons (Continue with Apple/Google/Facebook)
    const submitButton = elements.find(e => {
      if (e.type !== 'button') return false;
      const label = e.label.toLowerCase();
      // Exclude social login buttons
      if (label.includes('apple') || label.includes('google') ||
          label.includes('facebook') || label.includes('microsoft')) {
        return false;
      }
      return label.includes('sign in') ||
        label.includes('sign up') ||
        label.includes('login') ||
        label.includes('submit') ||
        label.includes('continue') ||
        label.includes('register') ||
        label.includes('create account');
    });

    if (submitButton && (hasTypedEmail || hasTypedPassword)) {
      return { type: 'click', target: submitButton };
    }

    // If no password in prompt but we have email, just click submit after email
    if (submitButton && hasTypedEmail && !passMatch) {
      return { type: 'click', target: submitButton };
    }

    return null;
  }

  private parseSuggestedAction(suggestion: string, elements: Element[]): Action | null {
    const suggestionLower = suggestion.toLowerCase();

    if (suggestionLower.includes('click')) {
      const targetElement = this.findRelevantElement(elements, suggestion);
      if (targetElement) {
        return { type: 'click', target: targetElement };
      }
    }

    if (suggestionLower.includes('type') || suggestionLower.includes('enter') || suggestionLower.includes('input')) {
      const inputElement = elements.find(e => e.type === 'input' || e.type === 'textarea');
      const valueMatch = suggestion.match(/["']([^"']+)["']/);
      if (inputElement && valueMatch) {
        return { type: 'type', target: inputElement, value: valueMatch[1] };
      }
    }

    if (suggestionLower.includes('scroll')) {
      return { type: 'scroll', value: '300' };
    }

    if (suggestionLower.includes('wait')) {
      return { type: 'wait', value: '1000' };
    }

    return null;
  }

  private findRelevantElement(elements: Element[], text: string): Element | null {
    const textLower = text.toLowerCase();
    const words = textLower.split(/\s+/);

    // Score elements based on label match
    let bestMatch: Element | null = null;
    let bestScore = 0;

    for (const element of elements) {
      const labelLower = element.label.toLowerCase();
      let score = 0;

      for (const word of words) {
        if (labelLower.includes(word)) {
          score += word.length;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = element;
      }
    }

    return bestMatch;
  }

  private buildContext(steps: AutomationStep[]): string {
    const recentSteps = steps.slice(-3);
    return recentSteps
      .map(s => `Step ${s.id}: ${s.action.type}${s.action.value ? ` "${s.action.value}"` : ''} - ${s.success ? 'success' : 'failed'}`)
      .join('\n');
  }

  private log(message: string): void {
    if (this.config.debug) {
      console.log(`[Orchestrator] ${message}`);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async close(): Promise<void> {
    await this.browser.close();
  }
}
