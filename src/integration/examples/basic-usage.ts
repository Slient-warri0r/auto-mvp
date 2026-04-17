/**
 * Basic Usage Example - Browser Automation SDK
 *
 * Run: npx tsx src/integration/examples/basic-usage.ts
 */

import {
  BrowserAutomation,
  MiniMaxAI,
  GmailChecker,
  autoFillForm,
  postToForum,
} from '../index.js';

// ============================================================================
// Example 1: Basic Browser Automation (without AdsPower)
// ============================================================================
async function example1_BasicBrowser() {
  console.log('\n=== Example 1: Basic Browser ===\n');

  const automation = new BrowserAutomation({ headless: false });

  try {
    await automation.launch();
    await automation.goto('https://example.com');

    // Detect elements
    const elements = await automation.detectElements('link');
    console.log('Found elements:', elements.length);

    // Take screenshot
    await automation.screenshot('./screenshots/example1.png');

  } finally {
    await automation.close();
  }
}

// ============================================================================
// Example 2: AdsPower Integration
// ============================================================================
async function example2_AdsPower() {
  console.log('\n=== Example 2: AdsPower Integration ===\n');

  const automation = new BrowserAutomation();

  try {
    // Connect to AdsPower profile
    const profileId = process.env.ADSPOWER_PROFILE_ID || 'your-profile-id';
    await automation.connectAdsPower(profileId);

    await automation.goto('https://example.com');
    console.log('Connected to AdsPower profile:', profileId);

    // Detect and interact with elements
    const elements = await automation.detectElements('button');
    if (elements.length > 0) {
      console.log('First button:', elements[0].label);
    }

  } finally {
    await automation.close(false); // Don't stop AdsPower profile
  }
}

// ============================================================================
// Example 3: AI-Powered Automation with MiniMax
// ============================================================================
async function example3_AIAutomation() {
  console.log('\n=== Example 3: AI-Powered Automation ===\n');

  const automation = new BrowserAutomation();
  const ai = new MiniMaxAI(process.env.MINIMAX_API_KEY || '');

  try {
    await automation.launch();
    await automation.goto('https://example.com');

    // Let AI decide what to do
    const elements = await automation.detectElements();
    const decision = await ai.decideAction(
      elements,
      'Find and click the main link',
      [],
      automation.getUrl()
    );

    console.log('AI Decision:', decision.reasoning);

    if (decision.action?.target) {
      await automation.click(decision.action.target);
      console.log('Clicked:', decision.action.target.label);
    }

  } finally {
    await automation.close();
  }
}

// ============================================================================
// Example 4: Form Auto-Fill
// ============================================================================
async function example4_FormFill() {
  console.log('\n=== Example 4: Form Auto-Fill ===\n');

  const automation = new BrowserAutomation();

  try {
    await automation.launch();
    await automation.goto('https://example.com/register');

    // Auto-fill form using selectors
    await autoFillForm(automation, {
      '#username': 'testuser123',
      '#email': 'test@example.com',
      '#password': 'SecurePass123!',
      '#confirm_password': 'SecurePass123!',
    });

    console.log('Form filled!');
    await automation.screenshot('./screenshots/form-filled.png');

  } finally {
    await automation.close();
  }
}

// ============================================================================
// Example 5: Email Verification Check
// ============================================================================
async function example5_EmailVerification() {
  console.log('\n=== Example 5: Email Verification ===\n');

  const gmail = new GmailChecker({
    user: process.env.GMAIL_USER || '',
    password: process.env.GMAIL_APP_PASSWORD || '',
  });

  // Check for verification email
  const result = await gmail.checkForEmail('test@devwp.buzz', {
    maxAge: 10, // Last 10 minutes
    subjectContains: 'verification',
  });

  if (result.found) {
    console.log('Email found!');
    console.log('Subject:', result.subject);
    console.log('Code:', result.code);
    console.log('Link:', result.link);
  } else {
    console.log('No verification email found');
  }
}

// ============================================================================
// Example 6: Forum Post (bbPress)
// ============================================================================
async function example6_ForumPost() {
  console.log('\n=== Example 6: Forum Post ===\n');

  const automation = new BrowserAutomation();

  try {
    const profileId = process.env.ADSPOWER_PROFILE_ID || '';
    await automation.connectAdsPower(profileId);

    const result = await postToForum(
      automation,
      'https://zepodcast.com/forums/forum/latelier-general-discussions-generales-sur-le-podcast/',
      {
        title: `Test Post - ${new Date().toISOString()}`,
        content: 'This is a test post from automation SDK.',
        tags: 'test, automation',
      },
      {
        username: 'your-username',
        password: 'your-password',
      }
    );

    console.log('Result:', result);

  } finally {
    await automation.close(false);
  }
}

// ============================================================================
// Example 7: Full Registration + Email Verification Flow
// ============================================================================
async function example7_FullRegistrationFlow() {
  console.log('\n=== Example 7: Full Registration Flow ===\n');

  const automation = new BrowserAutomation();
  const ai = new MiniMaxAI(process.env.MINIMAX_API_KEY || '');
  const gmail = new GmailChecker({
    user: process.env.GMAIL_USER || '',
    password: process.env.GMAIL_APP_PASSWORD || '',
  });

  const testEmail = `test-${Date.now()}@devwp.buzz`;

  try {
    await automation.launch();

    // Step 1: Register
    console.log('1. Starting registration...');
    await automation.goto('https://example.com/register');

    // AI-driven form filling
    const elements = await automation.detectElements('register email password');
    // ... automation logic

    // Step 2: Wait for verification email
    console.log('2. Waiting for verification email...');
    const emailResult = await gmail.waitForEmail(testEmail, {
      timeout: 120000,
      pollInterval: 10000,
    });

    if (emailResult.found && emailResult.link) {
      console.log('3. Verification email received!');
      console.log('   Link:', emailResult.link);

      // Click verification link
      await automation.goto(emailResult.link);
      console.log('4. Verification complete!');
    }

  } finally {
    await automation.close();
  }
}

// ============================================================================
// Run Examples
// ============================================================================
async function main() {
  const example = process.argv[2] || '1';

  switch (example) {
    case '1': await example1_BasicBrowser(); break;
    case '2': await example2_AdsPower(); break;
    case '3': await example3_AIAutomation(); break;
    case '4': await example4_FormFill(); break;
    case '5': await example5_EmailVerification(); break;
    case '6': await example6_ForumPost(); break;
    case '7': await example7_FullRegistrationFlow(); break;
    default:
      console.log('Usage: npx tsx basic-usage.ts [1-7]');
      console.log('Examples:');
      console.log('  1: Basic Browser');
      console.log('  2: AdsPower Integration');
      console.log('  3: AI-Powered Automation');
      console.log('  4: Form Auto-Fill');
      console.log('  5: Email Verification');
      console.log('  6: Forum Post');
      console.log('  7: Full Registration Flow');
  }
}

main().catch(console.error);
