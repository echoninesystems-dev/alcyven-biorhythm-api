/**
 * ALCYVEN Biorhythm API — Durable Object Rate Limiter
 * EchoNine Systems LLC
 *
 * Token bucket: configurable limit per sliding window per API key.
 * State is persisted via DO storage — survives isolate restarts.
 */

export class RateLimiter {
  private state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const { limit, windowMs } = await request.json() as { limit: number; windowMs: number };
    const now = Date.now();

    // Load persisted state
    let requests   = (await this.state.storage.get<number>('requests'))    ?? 0;
    let windowStart = (await this.state.storage.get<number>('windowStart')) ?? now;

    // Reset window if expired
    if (now - windowStart >= windowMs) {
      requests    = 0;
      windowStart = now;
    }

    requests++;

    // Persist updated state
    await this.state.storage.put('requests',    requests);
    await this.state.storage.put('windowStart', windowStart);

    const allowed   = requests <= limit;
    const remaining = Math.max(0, limit - requests);
    const resetAt   = windowStart + windowMs;

    return new Response(
      JSON.stringify({ allowed, remaining, resetAt }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }
}
