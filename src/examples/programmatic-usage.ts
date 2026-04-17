/**
 * Programmatic Usage Example
 *
 * Shows how to integrate the automation framework
 * into your existing codebase.
 */

import {
  loadConfig,
  AutomationOrchestrator,
  BrowserController,
  MiniMaxVisionClient,
  type AutomationTask
} from '../index.js';

// Example 1: Simple automation
async function simpleAutomation() {
  const config = loadConfig();
  const orchestrator = new AutomationOrchestrator(config);

  await orchestrator.init();

  try {
    const task = await orchestrator.execute(
      'Fill the search box with "hello world" and click search',
      'https://www.google.com'
    );

    console.log('Task completed:', task.status);
    return task;
  } finally {
    await orchestrator.close();
  }
}

// Example 2: Custom step handling
async function customStepHandling() {
  const config = loadConfig();
  const steps: string[] = [];

  const orchestrator = new AutomationOrchestrator(config, {
    maxSteps: 5,
    onStep: (step) => {
      steps.push(`${step.action.type}: ${step.success ? 'OK' : 'FAIL'}`);
    },
  });

  await orchestrator.init();

  try {
    await orchestrator.execute('Navigate to homepage', 'https://example.com');
    console.log('Steps executed:', steps);
  } finally {
    await orchestrator.close();
  }
}

// Example 3: Direct component usage (advanced)
async function directComponentUsage() {
  const config = loadConfig();

  // Use components directly for more control
  const browser = new BrowserController(config.browser);
  const vision = new MiniMaxVisionClient(config.minimax);

  await browser.init();

  try {
    // Manual control flow
    await browser.navigate('https://example.com');

    const screenshot = await browser.screenshot();
    console.log('Screenshot saved:', screenshot);

    const analysis = await vision.analyzeScreenshot(
      screenshot,
      'Find all links on the page'
    );

    console.log('Found elements:', analysis.elements.length);
    console.log('Page description:', analysis.pageDescription);

    // Execute specific action
    const linkElement = analysis.elements.find(e => e.type === 'link');
    if (linkElement) {
      await browser.executeAction({
        type: 'click',
        target: linkElement,
      });
    }

  } finally {
    await browser.close();
  }
}

// Example 4: Integration with your system
export async function runAutomation(
  url: string,
  prompt: string,
  options?: {
    headless?: boolean;
    maxSteps?: number;
    onProgress?: (step: number, total: number) => void;
  }
): Promise<AutomationTask> {
  const config = loadConfig();

  if (options?.headless !== undefined) {
    config.browser.headless = options.headless;
  }

  let currentStep = 0;
  const maxSteps = options?.maxSteps ?? 15;

  const orchestrator = new AutomationOrchestrator(config, {
    maxSteps,
    onStep: () => {
      currentStep++;
      options?.onProgress?.(currentStep, maxSteps);
    },
  });

  await orchestrator.init();

  try {
    return await orchestrator.execute(prompt, url);
  } finally {
    await orchestrator.close();
  }
}

// Run examples
async function main() {
  console.log('=== Simple Automation ===');
  await simpleAutomation();
}

main().catch(console.error);
