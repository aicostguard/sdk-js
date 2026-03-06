export { AICostGuard } from './client';
export {
  AICostGuardConfig,
  TrackEventParams,
  TrackResponse,
  BatchTrackResponse,
} from './types';

// Convenience factory function
import { AICostGuard } from './client';
import { AICostGuardConfig } from './types';

/**
 * Create a new AI Cost Guard client
 *
 * @example
 * ```typescript
 * import { createClient } from '@crediblearena/ai-costguard';
 *
 * const monitor = createClient({
 *   apiKey: 'acg_live_your_key_here',
 *   debug: true,
 * });
 *
 * // Track an event
 * await monitor.track({
 *   provider: 'openai',
 *   model: 'gpt-4o',
 *   inputTokens: 1200,
 *   outputTokens: 300,
 *   feature: 'chatbot',
 * });
 *
 * // Track OpenAI specifically
 * await monitor.trackOpenAI({
 *   model: 'gpt-4o',
 *   usage: response.usage,
 *   feature: 'summarizer',
 * });
 * ```
 */
export function createClient(config: AICostGuardConfig): AICostGuard {
  return new AICostGuard(config);
}

export default createClient;
