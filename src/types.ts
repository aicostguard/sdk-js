export interface AICostGuardConfig {
  /** Your AI Cost Guard API key (starts with acg_live_) */
  apiKey: string;

  /** API endpoint (defaults to production) */
  apiUrl?: string;

  /** Enable debug logging */
  debug?: boolean;

  /** Batch events before sending (default: true) */
  batchEvents?: boolean;

  /** Batch interval in milliseconds (default: 5000) */
  batchIntervalMs?: number;

  /** Maximum batch size (default: 50) */
  maxBatchSize?: number;

  /** Retry failed requests (default: 3) */
  maxRetries?: number;

  /** Default feature label */
  defaultFeature?: string;

  /** Max events per second (client-side rate limit, default: 100) */
  maxEventsPerSecond?: number;
}

export interface TrackEventParams {
  /** AI provider: 'openai', 'anthropic', 'google', 'cohere' */
  provider: string;

  /** Model name: 'gpt-4o', 'claude-3-5-sonnet', etc. */
  model: string;

  /** Number of input/prompt tokens */
  inputTokens: number;

  /** Number of output/completion tokens */
  outputTokens: number;

  /** Response latency in milliseconds */
  latencyMs?: number;

  /** Feature label for cost breakdown (e.g., 'chatbot', 'summarizer') */
  feature?: string;

  /** End user identifier for per-user cost tracking */
  userId?: string;

  /** Whether the API call was successful */
  success?: boolean;

  /** Error message if the call failed */
  errorMessage?: string;

  /** Additional metadata */
  metadata?: Record<string, any>;
}

export interface TrackResponse {
  id: string;
  cost: number;
  totalTokens: number;
  timestamp: string;
}

export interface BatchTrackResponse {
  processed: number;
  events: TrackResponse[];
}
