export { BrowserController } from './core/browser-controller.js';
export { MiniMaxVisionClient } from './core/minimax-vision-client.js';
export { PlaywrightElementDetector } from './core/playwright-element-detector.js';
export { AutomationOrchestrator } from './core/automation-orchestrator.js';
export { AdsPowerConnector, type AdsPowerConfig } from './core/adspower-connector.js';
export { loadConfig, loadAdsPowerConfig } from './core/config.js';
export type {
  Config,
  BrowserConfig,
  MiniMaxConfig,
  Element,
  Action,
  VisionResult,
  AutomationTask,
  AutomationStep,
} from './core/types.js';

import { loadConfig, loadAdsPowerConfig } from './core/config.js';
import { AutomationOrchestrator } from './core/automation-orchestrator.js';
import { generateSeleniumCode } from './generators/selenium-code-generator.js';
import { writeFile, mkdir } from 'fs/promises';

// CLI entry point
async function main() {
  const args = process.argv.slice(2);

  // Check for flags
  const usePlaywright = args.includes('--playwright');
  const useAdsPower = args.includes('--adspower');
  const generateCode = args.includes('--generate');
  const useAI = args.includes('--ai');
  const filteredArgs = args.filter(a => !a.startsWith('--'));

  if (filteredArgs.length < 1) {
    console.log(`
Browser Automation MVP

Usage:
  npx tsx src/index.ts <url> "<prompt>" [options]

Options:
  --playwright     Use Playwright element detection (no AI required)
  --ai             Use MiniMax AI for intelligent decisions (requires --playwright)
  --adspower       Use AdsPower browser profile (requires ADSPOWER_PROFILE_ID in .env)
  --generate       Generate Selenium code (Python/JS/Java) after automation

Examples:
  npx tsx src/index.ts https://example.com "Click login" --playwright
  npx tsx src/index.ts https://teletype.in "Login with email test@test.com" --playwright --adspower
  npx tsx src/index.ts https://zepodcast.com "register username=test email=test@test.com password=Test123" --playwright --ai --adspower

Environment:
  ADSPOWER_PROFILE_ID  - AdsPower profile ID (default: k15xkcrv)
  HEADLESS             - Run in headless mode (default: false)
  DEBUG                - Enable debug logging (default: false)
`);
    process.exit(0);
  }

  const [url, prompt] = filteredArgs;

  if (!prompt) {
    console.error('Error: Please provide a prompt');
    process.exit(1);
  }

  const config = loadConfig();
  config.debug = true;

  if (usePlaywright) {
    console.log('Using Playwright element detection');
  }
  if (useAI) {
    console.log('Using MiniMax AI for intelligent decisions');
  }

  let adsPowerConfig;
  if (useAdsPower) {
    adsPowerConfig = loadAdsPowerConfig();
    console.log(`Using AdsPower profile: ${adsPowerConfig.profileId}`);
  }
  console.log();

  const orchestrator = new AutomationOrchestrator(config, {
    maxSteps: 15,
    usePlaywrightDetector: usePlaywright,
    useMiniMaxAI: useAI,
    adsPowerConfig,
    onStep: (step) => {
      console.log(`\n--- Step ${step.id} ---`);
      console.log(`Action: ${step.action.type}`);
      if (step.action.value) console.log(`Value: ${step.action.value}`);
      console.log(`Success: ${step.success}`);
      if (step.visionResult?.suggestedAction) {
        console.log(`Next: ${step.visionResult.suggestedAction}`);
      }
    },
    onComplete: (task) => {
      console.log(`\n=== Task Complete ===`);
      console.log(`Total steps: ${task.steps.length}`);
      console.log(`Duration: ${(task.completedAt!.getTime() - task.startedAt!.getTime()) / 1000}s`);
    },
    onError: (error) => {
      console.error(`\n=== Error ===`);
      console.error(error.message);
    },
  });

  try {
    await orchestrator.init();
    console.log(`Starting automation: "${prompt}"`);
    console.log(`URL: ${url}\n`);

    const task = await orchestrator.execute(prompt, url);

    // Generate Selenium code if requested
    if (generateCode && task.steps.length > 0) {
      console.log('\n=== Generating Selenium Code ===');

      const code = generateSeleniumCode(task, url);
      const outputDir = './generated';
      await mkdir(outputDir, { recursive: true });

      const timestamp = Date.now();
      await writeFile(`${outputDir}/automation_${timestamp}.py`, code.python);
      await writeFile(`${outputDir}/automation_${timestamp}.js`, code.javascript);
      await writeFile(`${outputDir}/AutomationScript_${timestamp}.java`, code.java);

      console.log(`\nGenerated code saved to:`);
      console.log(`  - ${outputDir}/automation_${timestamp}.py`);
      console.log(`  - ${outputDir}/automation_${timestamp}.js`);
      console.log(`  - ${outputDir}/AutomationScript_${timestamp}.java`);

      // Also print Python code to console
      console.log('\n=== Python Selenium Code ===\n');
      console.log(code.python);
    }
  } finally {
    await orchestrator.close();
  }
}

main().catch(console.error);
