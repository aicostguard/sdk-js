import {
  AICostGuardConfig,
  TrackEventParams,
  TrackResponse,
  BatchTrackResponse,
} from './types';

const DEFAULT_API_URL = 'https://api.aicostguard.com/api/v1';
const DEFAULT_BATCH_INTERVAL = 5000;
const DEFAULT_MAX_BATCH_SIZE = 50;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_MAX_EVENTS_PER_SECOND = 100;

export class AICostGuard {
  private config: Required<AICostGuardConfig>;
  private eventBuffer: TrackEventParams[] = [];
  private batchTimer: ReturnType<typeof setInterval> | null = null;
  private isShuttingDown = false;

  // Rate limiter state
  private rateLimitTokens: number;
  private rateLimitLastRefill: number;
  private readonly rateLimitMax: number;

  constructor(config: AICostGuardConfig) {
    if (!config.apiKey) {
      throw new Error('AI Cost Guard: apiKey is required');
    }

    if (!config.apiKey.startsWith('acg_live_') && !config.apiKey.startsWith('acg_test_')) {
      console.warn('AI Cost Guard: API key format may be invalid. Expected prefix: acg_live_ or acg_test_');
    }

    this.config = {
      apiKey: config.apiKey,
      apiUrl: config.apiUrl || DEFAULT_API_URL,
      debug: config.debug || false,
      batchEvents: config.batchEvents !== false,
      batchIntervalMs: config.batchIntervalMs || DEFAULT_BATCH_INTERVAL,
      maxBatchSize: config.maxBatchSize || DEFAULT_MAX_BATCH_SIZE,
      maxRetries: config.maxRetries || DEFAULT_MAX_RETRIES,
      defaultFeature: config.defaultFeature || '',
      maxEventsPerSecond: config.maxEventsPerSecond || DEFAULT_MAX_EVENTS_PER_SECOND,
    };

    // Initialize token-bucket rate limiter
    this.rateLimitMax = this.config.maxEventsPerSecond;
    this.rateLimitTokens = this.rateLimitMax;
    this.rateLimitLastRefill = Date.now();

    // Start batch timer if batching is enabled
    if (this.config.batchEvents) {
      this.startBatchTimer();
    }

    // Flush on process exit
    if (typeof process !== 'undefined') {
      process.on('beforeExit', () => this.flush());
      process.on('SIGINT', () => {
        this.flush().then(() => process.exit(0));
      });
      process.on('SIGTERM', () => {
        this.flush().then(() => process.exit(0));
      });
    }

    this.log('AI Cost Guard SDK initialized');

    // Viral loop — PRD recommendation: print brand line so it appears in developer logs/stdout
    if (this.config.debug || process.env.AI_COST_GUARD_BANNER !== '0') {
      // Only print once per process and only in non-production CI environments
      if (!(process.env.CI || process.env.NODE_ENV === 'test')) {
        console.log('\x1b[36m\x1b[2m  🛡️  AI Cost Guard SDK active · https://aicostguard.com\x1b[0m');
      }
    }
  }

  /**
   * Track an AI API usage event
   */
  async track(params: TrackEventParams): Promise<TrackResponse | void> {
    // Token-bucket rate limiting
    if (!this.consumeRateLimitToken()) {
      this.log(`Rate limit exceeded (${this.config.maxEventsPerSecond} events/sec). Event dropped.`);
      return;
    }

    const event: TrackEventParams = {
      ...params,
      provider: params.provider.toLowerCase(),
      model: params.model.toLowerCase(),
      feature: params.feature || this.config.defaultFeature || undefined,
      success: params.success !== undefined ? params.success : true,
    };

    if (this.config.batchEvents) {
      this.eventBuffer.push(event);
      this.log(`Event buffered (${this.eventBuffer.length}/${this.config.maxBatchSize})`);

      // Flush if buffer is full
      if (this.eventBuffer.length >= this.config.maxBatchSize) {
        return this.flush().then(() => undefined);
      }

      return;
    }

    // Send immediately if batching is disabled
    return this.sendEvent(event);
  }

  /**
   * Flush all buffered events
   */
  async flush(): Promise<void> {
    if (this.eventBuffer.length === 0) return;

    const events = [...this.eventBuffer];
    this.eventBuffer = [];

    this.log(`Flushing ${events.length} events`);

    try {
      await this.sendBatch(events);
    } catch (error) {
      // Re-add events to buffer on failure
      if (!this.isShuttingDown) {
        this.eventBuffer.unshift(...events);
      }
      this.log(`Flush failed: ${error}`);
    }
  }

  /**
   * Shutdown the SDK gracefully
   */
  async shutdown(): Promise<void> {
    this.isShuttingDown = true;

    if (this.batchTimer) {
      clearInterval(this.batchTimer);
      this.batchTimer = null;
    }

    await this.flush();
    this.log('SDK shut down');
  }

  // ============================================
  // Provider-specific helpers
  // ============================================

  /**
   * Track an OpenAI API call
   */
  trackOpenAI(params: {
    model: string;
    usage: { prompt_tokens: number; completion_tokens: number };
    latencyMs?: number;
    feature?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<TrackResponse | void> {
    return this.track({
      provider: 'openai',
      model: params.model,
      inputTokens: params.usage.prompt_tokens,
      outputTokens: params.usage.completion_tokens,
      latencyMs: params.latencyMs,
      feature: params.feature,
      userId: params.userId,
      metadata: params.metadata,
    });
  }

  /**
   * Track an Anthropic API call
   */
  trackAnthropic(params: {
    model: string;
    usage: { input_tokens: number; output_tokens: number };
    latencyMs?: number;
    feature?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<TrackResponse | void> {
    return this.track({
      provider: 'anthropic',
      model: params.model,
      inputTokens: params.usage.input_tokens,
      outputTokens: params.usage.output_tokens,
      latencyMs: params.latencyMs,
      feature: params.feature,
      userId: params.userId,
      metadata: params.metadata,
    });
  }

  /**
   * Track a Google Gemini API call
   */
  trackGemini(params: {
    model: string;
    usage: { promptTokenCount: number; candidatesTokenCount: number };
    latencyMs?: number;
    feature?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<TrackResponse | void> {
    return this.track({
      provider: 'google',
      model: params.model,
      inputTokens: params.usage.promptTokenCount,
      outputTokens: params.usage.candidatesTokenCount,
      latencyMs: params.latencyMs,
      feature: params.feature,
      userId: params.userId,
      metadata: params.metadata,
    });
  }

  /**
   * Track a Cohere API call
   */
  trackCohere(params: {
    model: string;
    usage: { input_tokens?: number; output_tokens?: number; prompt_tokens?: number; response_tokens?: number };
    latencyMs?: number;
    feature?: string;
    userId?: string;
    metadata?: Record<string, any>;
  }): Promise<TrackResponse | void> {
    return this.track({
      provider: 'cohere',
      model: params.model,
      inputTokens: params.usage.input_tokens || params.usage.prompt_tokens || 0,
      outputTokens: params.usage.output_tokens || params.usage.response_tokens || 0,
      latencyMs: params.latencyMs,
      feature: params.feature,
      userId: params.userId,
      metadata: params.metadata,
    });
  }

  // ============================================
  // Internal methods
  // ============================================

  private async sendEvent(event: TrackEventParams): Promise<TrackResponse> {
    const response = await this.request<TrackResponse>('POST', '/track', event);
    return response;
  }

  private async sendBatch(events: TrackEventParams[]): Promise<BatchTrackResponse> {
    const response = await this.request<BatchTrackResponse>('POST', '/track/batch', { events });
    return response;
  }

  private async request<T>(method: string, path: string, body?: any): Promise<T> {
    const url = `${this.config.apiUrl}${path}`;

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': this.config.apiKey,
            'User-Agent': 'ai-costguard-sdk/1.0.0',
          },
          body: body ? JSON.stringify(body) : undefined,
        });

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorBody}`);
        }

        const data: any = await response.json();
        return data.data || data;
      } catch (error) {
        lastError = error as Error;
        this.log(`Request failed (attempt ${attempt}/${this.config.maxRetries}): ${error}`);

        if (attempt < this.config.maxRetries) {
          // Exponential backoff
          await this.sleep(Math.pow(2, attempt) * 1000);
        }
      }
    }

    throw lastError || new Error('Request failed after all retries');
  }

  /**
   * Token-bucket rate limiter: refills tokens based on elapsed time, consumes one per event.
   */
  private consumeRateLimitToken(): boolean {
    const now = Date.now();
    const elapsedSec = (now - this.rateLimitLastRefill) / 1000;

    // Refill tokens based on elapsed time
    this.rateLimitTokens = Math.min(
      this.rateLimitMax,
      this.rateLimitTokens + elapsedSec * this.rateLimitMax,
    );
    this.rateLimitLastRefill = now;

    if (this.rateLimitTokens >= 1) {
      this.rateLimitTokens -= 1;
      return true;
    }

    return false;
  }

  private startBatchTimer(): void {
    this.batchTimer = setInterval(() => {
      if (this.eventBuffer.length > 0) {
        this.flush().catch((err) => {
          this.log(`Auto-flush error: ${err}`);
        });
      }
    }, this.config.batchIntervalMs);

    // Don't keep the process alive just for the timer
    if (this.batchTimer && typeof this.batchTimer === 'object' && 'unref' in this.batchTimer) {
      (this.batchTimer as any).unref();
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private log(message: string): void {
    if (this.config.debug) {
      console.log(`[AI Cost Guard] ${message}`);
    }
  }
}
