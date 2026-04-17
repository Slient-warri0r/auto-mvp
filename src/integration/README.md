# Browser Automation SDK

Reusable browser automation module with AdsPower, MiniMax AI, and Gmail integration.

## Installation

```bash
# Copy the integration folder to your project
cp -r src/integration /path/to/your/project/src/

# Or install as dependency (if published)
npm install browser-automation-sdk
```

### Dependencies

```bash
npm install playwright imap-simple mailparser
npm install -D @types/node typescript
```

## Quick Start

```typescript
import { BrowserAutomation, MiniMaxAI, GmailChecker } from './integration';

// Basic usage
const automation = new BrowserAutomation();
await automation.launch();
await automation.goto('https://example.com');
await automation.close();
```

## Features

### 1. Browser Automation

```typescript
import { BrowserAutomation } from './integration';

const automation = new BrowserAutomation({
  headless: false,
  timeout: 30000,
});

// Regular browser
await automation.launch();

// Or AdsPower profile
await automation.connectAdsPower('profile-id');

// Navigate
await automation.goto('https://example.com');

// Detect elements
const elements = await automation.detectElements('login button');

// Interact
await automation.click(elements[0]);
await automation.fill('#email', 'test@example.com');
await automation.screenshot('./screenshot.png');

await automation.close();
```

### 2. AdsPower Integration

```typescript
import { AdsPowerClient, BrowserAutomation } from './integration';

// Direct client
const client = new AdsPowerClient('http://local.adspower.net:50325');
const { wsEndpoint } = await client.startProfile('profile-id');

// Or via BrowserAutomation
const automation = new BrowserAutomation();
await automation.connectAdsPower('profile-id');
```

### 3. MiniMax AI Decision Making

```typescript
import { MiniMaxAI } from './integration';

const ai = new MiniMaxAI(process.env.MINIMAX_API_KEY);

const decision = await ai.decideAction(
  elements,           // Detected elements
  'Click login',      // Goal
  ['Opened page'],    // Action history
  'https://site.com'  // Current URL
);

if (decision.action) {
  await automation.click(decision.action.target);
}
```

### 4. Gmail IMAP Verification

```typescript
import { GmailChecker } from './integration';

const gmail = new GmailChecker({
  user: 'your-email@gmail.com',
  password: 'app-password',  // Google App Password
});

// Check for email
const result = await gmail.checkForEmail('test@yourdomain.com', {
  maxAge: 10,  // minutes
  subjectContains: 'verification',
});

// Or wait with polling
const result = await gmail.waitForEmail('test@yourdomain.com', {
  timeout: 120000,
  pollInterval: 10000,
});

if (result.found) {
  console.log('Code:', result.code);
  console.log('Link:', result.link);
}
```

### 5. High-Level Functions

```typescript
import { autoFillForm, autoRegister, postToForum } from './integration';

// Auto-fill form
await autoFillForm(automation, {
  '#username': 'user123',
  '#email': 'test@example.com',
  '#password': 'SecurePass!',
});

// Post to bbPress forum
const result = await postToForum(
  automation,
  'https://forum.example.com/forum/general/',
  {
    title: 'My Post Title',
    content: 'Post content here...',
    tags: 'tag1, tag2',
  },
  {
    username: 'your-username',
    password: 'your-password',
  }
);
```

## Environment Variables

```env
# AdsPower
ADSPOWER_API_HOST=http://local.adspower.net:50325
ADSPOWER_PROFILE_ID=your-profile-id

# MiniMax AI
MINIMAX_API_KEY=your-api-key

# Gmail IMAP
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=your-app-password
```

## API Reference

### BrowserAutomation

| Method | Description |
|--------|-------------|
| `launch()` | Launch regular browser |
| `connectAdsPower(profileId)` | Connect to AdsPower profile |
| `goto(url)` | Navigate to URL |
| `detectElements(prompt?)` | Detect interactive elements |
| `click(element)` | Click element by bbox |
| `clickSelector(selector)` | Click by CSS selector |
| `type(element, text)` | Type text into element |
| `fill(selector, text)` | Fill input by selector |
| `screenshot(path)` | Take screenshot |
| `wait(ms)` | Wait for timeout |
| `getTextContent()` | Get page text |
| `getUrl()` | Get current URL |
| `getPage()` | Get Playwright Page object |
| `close(stopAdsPower?)` | Close browser |

### MiniMaxAI

| Method | Description |
|--------|-------------|
| `decideAction(elements, goal, history, url)` | AI decides next action |

### GmailChecker

| Method | Description |
|--------|-------------|
| `checkForEmail(toEmail, options)` | Check for email once |
| `waitForEmail(toEmail, options)` | Poll until email found |

## Examples

Run examples:

```bash
npx tsx src/integration/examples/basic-usage.ts 1  # Basic browser
npx tsx src/integration/examples/basic-usage.ts 2  # AdsPower
npx tsx src/integration/examples/basic-usage.ts 3  # AI automation
npx tsx src/integration/examples/basic-usage.ts 4  # Form fill
npx tsx src/integration/examples/basic-usage.ts 5  # Email check
npx tsx src/integration/examples/basic-usage.ts 6  # Forum post
npx tsx src/integration/examples/basic-usage.ts 7  # Full flow
```

## License

MIT
