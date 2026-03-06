# AI Cost Guard — TypeScript/Node.js SDK

> Track, monitor, and optimize your AI/LLM API costs across **50+ models** from OpenAI, Anthropic, Google Gemini, Cohere, Mistral, and more.

[![npm version](https://img.shields.io/npm/v/@crediblearena/ai-costguard?color=blue)](https://www.npmjs.com/package/@crediblearena/ai-costguard)
[![npm downloads](https://img.shields.io/npm/dm/@crediblearena/ai-costguard)](https://www.npmjs.com/package/@crediblearena/ai-costguard)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/@crediblearena/ai-costguard)](https://bundlephobia.com/package/@crediblearena/ai-costguard)

## Why AI Cost Guard?

| Problem | Solution |
|---------|----------|
| 💸 Surprise AI bills | Real-time cost tracking with budget alerts |
| 🔍 Can't see which features cost most | Per-feature & per-user cost breakdowns |
| 📊 No visibility into token usage | Automatic token counting & analytics |
| 🚨 No alerts before overspending | Budget thresholds with auto-stop capabilities |

## Installation

```bash
npm install @crediblearena/ai-costguard
# or
yarn add @crediblearena/ai-costguard
# or
pnpm add @crediblearena/ai-costguard
```

## Quick Start

```typescript
import { createClient } from '@crediblearena/ai-costguard';

const monitor = createClient({
  apiKey: 'acg_live_your_key_here',
});

// Track any AI API call
await monitor.track({
  provider: 'openai',
  model: 'gpt-4o',
  inputTokens: 1200,
  outputTokens: 300,
  feature: 'chatbot',
  userId: 'user_123',
});
```

## OpenAI Integration

```typescript
import OpenAI from 'openai';
import { createClient } from '@crediblearena/ai-costguard';

const openai = new OpenAI();
const monitor = createClient({ apiKey: 'acg_live_...' });

const startTime = Date.now();
const response = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Hello!' }],
});
const latencyMs = Date.now() - startTime;

// Track the usage
await monitor.trackOpenAI({
  model: response.model,
  usage: response.usage!,
  latencyMs,
  feature: 'chatbot',
});
```

## Anthropic Integration

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@crediblearena/ai-costguard';

const anthropic = new Anthropic();
const monitor = createClient({ apiKey: 'acg_live_...' });

const response = await anthropic.messages.create({
  model: 'claude-3-5-sonnet-20241022',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'Hello!' }],
});

await monitor.trackAnthropic({
  model: response.model,
  usage: response.usage,
  feature: 'assistant',
});
```

## Configuration

```typescript
const monitor = createClient({
  apiKey: 'acg_live_...',        // Required
  apiUrl: 'https://...',         // Custom API endpoint
  debug: true,                    // Enable debug logging
  batchEvents: true,              // Batch events (default: true)
  batchIntervalMs: 5000,          // Batch interval (default: 5000ms)
  maxBatchSize: 50,               // Max batch size (default: 50)
  maxRetries: 3,                  // Retry count (default: 3)
  defaultFeature: 'my-app',       // Default feature label
});
```

## Shutdown

Always shutdown gracefully to flush pending events:

```typescript
process.on('SIGTERM', async () => {
  await monitor.shutdown();
  process.exit(0);
});
```

## Multi-Provider Example

Track costs across multiple providers in one project:

```typescript
import { createClient } from '@crediblearena/ai-costguard';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';

const monitor = createClient({ apiKey: 'acg_live_...' });

// Track OpenAI
const openai = new OpenAI();
const gptResponse = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Summarize this article...' }],
});
await monitor.trackOpenAI({ model: gptResponse.model, usage: gptResponse.usage!, feature: 'summarizer' });

// Track Anthropic
const anthropic = new Anthropic();
const claudeResponse = await anthropic.messages.create({
  model: 'claude-3-5-sonnet-20241022',
  max_tokens: 1024,
  messages: [{ role: 'user', content: 'Translate this to French...' }],
});
await monitor.trackAnthropic({ model: claudeResponse.model, usage: claudeResponse.usage, feature: 'translator' });

// Flush on shutdown
await monitor.shutdown();
```

## Express.js Middleware

```typescript
import express from 'express';
import { createClient } from '@crediblearena/ai-costguard';

const app = express();
const monitor = createClient({ apiKey: 'acg_live_...' });

app.post('/api/chat', async (req, res) => {
  const start = Date.now();
  const response = await openai.chat.completions.create({ /* ... */ });

  // Track every request
  await monitor.track({
    provider: 'openai',
    model: response.model,
    inputTokens: response.usage!.prompt_tokens,
    outputTokens: response.usage!.completion_tokens,
    latencyMs: Date.now() - start,
    feature: 'chat-api',
    userId: req.user?.id,
    metadata: { endpoint: '/api/chat' },
  });

  res.json(response.choices[0].message);
});
```

## Supported Models (50+)

| Provider | Models |
|----------|--------|
| **OpenAI** | GPT-4o, GPT-4o mini, GPT-4 Turbo, GPT-4, GPT-3.5, o3, o3-mini, o1, o1-mini |
| **Anthropic** | Claude 3.5 Sonnet, Claude 3 Opus, Claude 3 Haiku, Claude 3 Sonnet |
| **Google** | Gemini 1.5 Pro, Gemini 1.5 Flash, Gemini 1.0 Pro |
| **Cohere** | Command R+, Command R, Command, Embed |
| **Mistral** | Large, Medium, Small, Tiny |

## Ecosystem

- 📦 **[Python SDK](https://pypi.org/project/ai-costguard/)** — `pip install ai-costguard`
- 🖥️ **[CLI Tool](https://www.npmjs.com/package/ai-cost-cli)** — `npx ai-cost-cli`
- 🧩 **[VS Code Extension](https://marketplace.visualstudio.com/)** — IDE integration
- 🌐 **[Chrome Extension](https://chromewebstore.google.com/)** — OpenAI cost overlay
- 📊 **[Dashboard](https://aicostguard.com)** — Full web analytics

## Links

- 🌐 [Website](https://aicostguard.com)
- 📖 [Documentation](https://aicostguard.com/docs)
- 💰 [Cost Calculator](https://aicostguard.com/ai-cost-calculator)
- 🐛 [Issues](https://github.com/crediblearena/ai-cost-guard/issues)

## License

MIT
