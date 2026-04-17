/**
 * Demo: Automated Login Flow
 *
 * This example shows how to use the automation framework
 * to perform a login flow on a website.
 */

import { loadConfig } from '../core/config.js';
import { AutomationOrchestrator } from '../core/automation-orchestrator.js';

async function demoLoginFlow() {
  const config = loadConfig();
  config.debug = true;
  config.browser.headless = false; // Watch the automation

  const orchestrator = new AutomationOrchestrator(config, {
    maxSteps: 10,
    stepDelay: 1000, // Slower for demo visibility
    onStep: (step) => {
      console.log(`\n📍 Step ${step.id}`);
      console.log(`   Action: ${step.action.type}`);
      if (step.action.target) {
        console.log(`   Target: ${step.action.target.label} (${step.action.target.type})`);
      }
      if (step.action.value) {
        console.log(`   Value: ${step.action.value}`);
      }
      console.log(`   Result: ${step.success ? '✅' : '❌'}`);
    },
    onComplete: (task) => {
      console.log(`\n🎉 Automation Complete!`);
      console.log(`   Steps: ${task.steps.length}`);
      console.log(`   Duration: ${((task.completedAt?.getTime() ?? 0) - (task.startedAt?.getTime() ?? 0)) / 1000}s`);
    },
    onError: (error) => {
      console.error(`\n❌ Error: ${error.message}`);
    },
  });

  try {
    await orchestrator.init();

    // Example: Login to a demo site
    // Replace with your actual target URL and credentials
    const result = await orchestrator.execute(
      'Login with email demo@example.com and password demo123',
      'https://the-internet.herokuapp.com/login' // Demo login page
    );

    console.log('\n📊 Task Summary:');
    console.log(JSON.stringify(result, null, 2));

  } finally {
    // Keep browser open for 5 seconds to see result
    await new Promise(resolve => setTimeout(resolve, 5000));
    await orchestrator.close();
  }
}

demoLoginFlow().catch(console.error);
