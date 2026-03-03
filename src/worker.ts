/**
 * ALCYVEN Biorhythm API — Cloudflare Worker Entry Point
 * EchoNine Systems LLC
 *
 * HTTP endpoints:
 *   GET  /biorhythm/           — health check
 *   POST /biorhythm/calculate  — single-date calculation
 *   POST /biorhythm/forecast   — multi-day forecast
 *   POST /biorhythm/compatibility — two-person compatibility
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), { status, headers: CORS });
}

function err(message: string, status = 400): Response {
  return json({ error: message }, status);
}

function getTodayISO(): string {
  return new Date().toISOString().split('T')[0];
}

// ─── Fetch Handler ────────────────────────────────────────────────────────────

async function handleFetch(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  const url  = new URL(request.url);
  const path = url.pathname.replace(/^\/biorhythm/, '') || '/';

  try {
    // ── Health check ─────────────────────────────────────────────────────────
    if (request.method === 'GET' && (path === '/' || path === '')) {
      return json({
        name:    'ALCYVEN Biorhythm API',
        version: '1.0.0',
        author:  'EchoNine Systems LLC',
        endpoints: {
          calculate:     'POST /biorhythm/calculate',
          forecast:      'POST /biorhythm/forecast',
          compatibility: 'POST /biorhythm/compatibility',
        },
      });
    }

    if (request.method !== 'POST') return err('Method not allowed', 405);

    const body = await request.json() as Record<string, unknown>;

    // ── POST /calculate ───────────────────────────────────────────────────────
    if (path === '/calculate') {
      const birthdate  = body['birthdate']   as string;
      const targetDate = (body['target_date'] as string) ?? getTodayISO();

      const bdCheck  = validateBirthdate(birthdate);
      if (!bdCheck.valid)  return err(bdCheck.error!);
      const tdCheck  = validateTargetDate(targetDate);
      if (!tdCheck.valid)  return err(tdCheck.error!);
      const ordCheck = validateDateOrder(birthdate, targetDate);
      if (!ordCheck.valid) return err(ordCheck.error!);

      return json(calculateBiorhythm(birthdate, targetDate));
    }

    // ── POST /forecast ────────────────────────────────────────────────────────
    if (path === '/forecast') {
      const birthdate = body['birthdate']   as string;
      const startDate = (body['start_date'] as string) ?? getTodayISO();
      const days      = body['days'] !== undefined ? Number(body['days']) : 30;

      const bdCheck = validateBirthdate(birthdate);
      if (!bdCheck.valid)  return err(bdCheck.error!);
      const sdCheck = validateTargetDate(startDate);
      if (!sdCheck.valid)  return err(sdCheck.error!);
      const dCheck  = validateForecastDays(days);
      if (!dCheck.valid)   return err(dCheck.error!);

      return json(calculateForecast(birthdate, startDate, days));
    }

    // ── POST /compatibility ───────────────────────────────────────────────────
    if (path === '/compatibility') {
      const birthdate1 = body['birthdate_1'] as string;
      const birthdate2 = body['birthdate_2'] as string;

      const bd1Check = validateBirthdate(birthdate1);
      if (!bd1Check.valid) return err(`birthdate_1: ${bd1Check.error}`);
      const bd2Check = validateBirthdate(birthdate2);
      if (!bd2Check.valid) return err(`birthdate_2: ${bd2Check.error}`);

      return json(calculateCompatibility(birthdate1, birthdate2));
    }

    return err('Not found', 404);

  } catch {
    return err('Internal server error', 500);
  }
}

// ─── Cloudflare Worker Export ─────────────────────────────────────────────────

export default {
  fetch: handleFetch,
};
