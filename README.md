# Browser Automation MVP

Intelligent browser automation powered by MiniMax Vision AI for accurate element detection.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Automation Orchestrator                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────┐    ┌─────────────────┐    ┌──────────────┐ │
│  │   Playwright    │───▶│   Screenshot    │───▶│  MiniMax VL  │ │
│  │   (Browser)     │    │   Capture       │    │  (Vision AI) │ │
│  └────────┬────────┘    └─────────────────┘    └──────┬───────┘ │
│           │                                           │         │
│           │         ┌─────────────────┐               │         │
│           └─────────│  Execute Action │◀──────────────┘         │
│                     │  (click/type)   │                         │
│                     └─────────────────┘                         │
│                             │                                   │
│                             ▼                                   │
│                     ┌─────────────────┐                         │
│                     │  Verify Result  │───▶ Loop until done     │
│                     └─────────────────┘                         │
└─────────────────────────────────────────────────────────────────┘
```

## Setup

### 1. Install dependencies

```bash
cd ~/projects/browser-automation-mvp
npm install
npx playwright install chromium
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env and add your MINIMAX_API_KEY
```

### 3. Run demo

```bash
# CLI mode
npx tsx src/index.ts https://example.com "Click the More information link"

# Demo login flow
npx tsx src/examples/demo-login-flow.ts
```

## Usage

### CLI

```bash
npx tsx src/index.ts <url> "<prompt>"

# Examples:
npx tsx src/index.ts https://google.com "Search for 'hello world'"
npx tsx src/index.ts https://github.com "Click Sign in button"
```

### Programmatic

```typescript
import { loadConfig, AutomationOrchestrator } from './src/index.js';

const config = loadConfig();
const orchestrator = new AutomationOrchestrator(config, {
  maxSteps: 10,
  onStep: (step) => console.log(`Step ${step.id}: ${step.action.type}`),
});

await orchestrator.init();

const task = await orchestrator.execute(
  'Login with email user@example.com',
  'https://your-app.com/login'
);

console.log('Completed:', task.status);
await orchestrator.close();
```

### Integration API

```typescript
import { runAutomation } from './src/examples/programmatic-usage.js';

const result = await runAutomation(
  'https://your-app.com',
  'Fill form and submit',
  {
    headless: true,
    maxSteps: 20,
    onProgress: (step, total) => console.log(`${step}/${total}`),
  }
);
```

## Project Structure

```
browser-automation-mvp/
├── src/
│   ├── core/
│   │   ├── types.ts                 # TypeScript types & schemas
│   │   ├── config.ts                # Configuration loader
│   │   ├── browser-controller.ts    # Playwright wrapper
│   │   ├── minimax-vision-client.ts # MiniMax VL API client
│   │   └── automation-orchestrator.ts # Main automation loop
│   ├── examples/
│   │   ├── demo-login-flow.ts       # Login automation demo
│   │   └── programmatic-usage.ts    # Integration examples
│   └── index.ts                     # Entry point & exports
├── screenshots/                     # Captured screenshots
├── .env                             # Environment config
└── package.json
```

## How It Works

1. **Capture**: Take screenshot of current page state
2. **Analyze**: Send to MiniMax VL to detect UI elements with bounding boxes
3. **Decide**: Determine next action based on prompt and detected elements
4. **Execute**: Perform action (click, type, scroll, etc.)
5. **Verify**: Capture new screenshot and verify result
6. **Loop**: Repeat until task complete or max steps reached

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `MINIMAX_API_KEY` | Yes | MiniMax API key |
| `MINIMAX_API_HOST` | No | API host (default: https://api.minimax.chat) |
| `HEADLESS` | No | Run browser headless (default: false) |
| `VIEWPORT_WIDTH` | No | Browser width (default: 1920) |
| `VIEWPORT_HEIGHT` | No | Browser height (default: 1080) |
| `DEBUG` | No | Enable debug logging (default: false) |

## MCP Integration

This project also configures MiniMax MCP server for Claude Code integration.
After setup, Claude Code can use `understand_image` tool directly.

Config location: `~/.claude/.mcp.json`
