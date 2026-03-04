/**
 * ALCYVEN Biorhythm API — Cloudflare Worker
 * EchoNine Systems LLC
 *
 * Auth modes:
 *   Mode A — RapidAPI: validate X-RapidAPI-Proxy-Secret (RapidAPI manages subscriber keys)
 *   Mode B — Direct:   validate X-API-Key against KV + Durable Object rate limit
 *
 * Security:
 *   - Birthdate is never echoed back in responses
 *   - Stateless compute only — no storage of request data
 *   - Rate limit: 60 req/min per direct API key (Durable Object token bucket)
 */

import {
  calculateBiorhythm,
  calculateForecast,
  calculateCompatibility,
} from './calculations';

import {
  validateBirthdate,
  validateTargetDate,
  validateForecastDays,
  validateDateOrder,
} from './validators';

export { RateLimiter } from './RateLimiter';

// ─── Env Bindings ─────────────────────────────────────────────────────────────

export interface Env {
  API_KEYS: KVNamespace;
  RATE_LIMITER: DurableObjectNamespace;
  RAPIDAPI_PROXY_SECRET: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const RATE_LIMIT     = 60;      // requests per window
const RATE_WINDOW_MS = 60_000;  // 1 minute

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, X-RapidAPI-Proxy-Secret',
  'Content-Type': 'application/json',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), { status, headers: CORS });
}

function err(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function getTodayISO(): string {
  return new Date().toISOString().split('T')[0];
}

// ─── Authentication ───────────────────────────────────────────────────────────

async function authenticate(
  request: Request,
  env: Env
): Promise<{ mode: 'rapidapi' | 'direct'; key: string }> {

  // Mode A — RapidAPI gateway
  const rapidSecret = request.headers.get('X-RapidAPI-Proxy-Secret');
  if (rapidSecret !== null) {
    if (!env.RAPIDAPI_PROXY_SECRET || rapidSecret !== env.RAPIDAPI_PROXY_SECRET) {
      throw err('Invalid RapidAPI proxy secret.', 403);
    }
    const user = request.headers.get('X-RapidAPI-User') ?? 'rapidapi-anonymous';
    return { mode: 'rapidapi', key: user };
  }

  // Mode B — Direct API key
  const apiKey = request.headers.get('X-API-Key');
  if (!apiKey) {
    throw err(
      'Unauthorized. Provide X-API-Key header or route through RapidAPI gateway.',
      401
    );
  }

  const keyData = await env.API_KEYS.get(`apikey:${apiKey}`);
  if (!keyData) {
    throw err('Invalid API key.', 401);
  }

  return { mode: 'direct', key: apiKey };
}

// ─── Rate Limiting ────────────────────────────────────────────────────────────

async function checkRateLimit(key: string, env: Env): Promise<void> {
  const id   = env.RATE_LIMITER.idFromName(key);
  const stub = env.RATE_LIMITER.get(id);

  const resp = await stub.fetch('https://rate-limiter/check', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS }),
  });

  const { allowed, remaining, resetAt } = await resp.json() as {
    allowed: boolean;
    remaining: number;
    resetAt: number;
  };

  if (!allowed) {
    throw new Response(
      JSON.stringify({
        error:     'Rate limit exceeded. Maximum 60 requests per minute.',
        remaining: 0,
        resetAt,
      }),
      { status: 429, headers: { ...CORS, 'Retry-After': '60' } }
    );
  }
}

// ─── Request Handler ──────────────────────────────────────────────────────────

async function handleFetch(request: Request, env: Env): Promise<Response> {

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const url  = new URL(request.url);
  const path = url.pathname.replace(/^\/biorhythm/, '') || '/';

  // ── Health check — no auth required ─────────────────────────────────────────
  if (request.method === 'GET' && (path === '/' || path === '')) {
    return json({
      name:    'ALCYVEN Biorhythm API',
      version: '1.0.0',
      author:  'EchoNine Systems LLC',
      endpoints: {
        calculate:     'POST /calculate',
        forecast:      'POST /forecast',
        compatibility: 'POST /compatibility',
      },
    });
  }

  // ── Auth gate ────────────────────────────────────────────────────────────────
  let auth: { mode: 'rapidapi' | 'direct'; key: string };
  try {
    auth = await authenticate(request, env);
  } catch (e) {
    return e instanceof Response ? e : err('Authentication error.', 401);
  }

  // ── Rate limit (direct clients only) ─────────────────────────────────────────
  if (auth.mode === 'direct') {
    try {
      await checkRateLimit(auth.key, env);
    } catch (e) {
      return e instanceof Response ? e : err('Rate limit error.', 429);
    }
  }

  if (request.method !== 'POST') return err('Method not allowed.', 405);

  try {
    const body = await request.json() as Record<string, unknown>;

    // ── POST /calculate ────────────────────────────────────────────────────────
    if (path === '/calculate') {
      const birthdate  = body['birthdate']    as string;
      const targetDate = (body['target_date'] as string) ?? getTodayISO();

      const bdCheck  = validateBirthdate(birthdate);
      if (!bdCheck.valid)  return err(bdCheck.error!);
      const tdCheck  = validateTargetDate(targetDate);
      if (!tdCheck.valid)  return err(tdCheck.error!);
      const ordCheck = validateDateOrder(birthdate, targetDate);
      if (!ordCheck.valid) return err(ordCheck.error!);

      const result = calculateBiorhythm(birthdate, targetDate);
      const { birthdate: _b, ...response } = result; // never echo DOB
      return json(response);
    }

    // ── POST /forecast ─────────────────────────────────────────────────────────
    if (path === '/forecast') {
      const birthdate = body['birthdate']    as string;
      const startDate = (body['start_date'] as string) ?? getTodayISO();
      const days      = body['days'] !== undefined ? Number(body['days']) : 30;

      const bdCheck = validateBirthdate(birthdate);
      if (!bdCheck.valid)  return err(bdCheck.error!);
      const sdCheck = validateTargetDate(startDate);
      if (!sdCheck.valid)  return err(sdCheck.error!);
      const dCheck  = validateForecastDays(days);
      if (!dCheck.valid)   return err(dCheck.error!);

      const result = calculateForecast(birthdate, startDate, days);
      const { birthdate: _b, ...response } = result; // never echo DOB
      return json(response);
    }

    // ── POST /compatibility ────────────────────────────────────────────────────
    if (path === '/compatibility') {
      const birthdate1 = body['birthdate_1'] as string;
      const birthdate2 = body['birthdate_2'] as string;

      const bd1Check = validateBirthdate(birthdate1);
      if (!bd1Check.valid) return err(`birthdate_1: ${bd1Check.error}`);
      const bd2Check = validateBirthdate(birthdate2);
      if (!bd2Check.valid) return err(`birthdate_2: ${bd2Check.error}`);

      const result = calculateCompatibility(birthdate1, birthdate2);
      const { birthdate1: _b1, birthdate2: _b2, ...response } = result; // never echo DOBs
      return json(response);
    }

    return err('Not found.', 404);

  } catch {
    return err('Internal server error.', 500);
  }
}

// ─── Cloudflare Worker Export ─────────────────────────────────────────────────

export default {
  fetch: handleFetch,
};
