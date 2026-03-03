/**
 * ALCYVEN Biorhythm API — MCP Server
 * EchoNine Systems LLC
 *
 * MCP Server exposing 3 tools:
 *   1. biorhythm_calculate  — Single date calculation with interpretations
 *   2. biorhythm_forecast   — Multi-day range for chart data
 *   3. biorhythm_compatibility — Two-person cycle compatibility
 *
 * Pricing: $9/month unlimited | $0.001/call pay-per-use
 * Deploy: Cloudflare Workers via wrangler deploy
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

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

// ─── Server Setup ────────────────────────────────────────────────────────────

const server = new Server(
  {
    name: 'alcyven-biorhythm-api',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// ─── Tool Definitions ────────────────────────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'biorhythm_calculate',
        description:
          'Calculate biorhythm cycle scores for a person on a specific date. Returns Physical (23-day), Emotional (28-day), Intellectual (33-day), and Intuitive (38-day) cycle scores from -100 to +100, phase labels, critical day detection, and plain-language interpretations. Powered by ALCYVEN API by EchoNine Systems.',
        inputSchema: {
          type: 'object',
          properties: {
            birthdate: {
              type: 'string',
              description: 'Date of birth in YYYY-MM-DD format. Example: "1989-04-27"',
            },
            target_date: {
              type: 'string',
              description:
                'The date to calculate biorhythms for, in YYYY-MM-DD format. Defaults to today if omitted. Example: "2026-03-01"',
            },
          },
          required: ['birthdate'],
        },
      },
      {
        name: 'biorhythm_forecast',
        description:
          'Generate a multi-day biorhythm forecast for chart rendering or planning dashboards. Returns daily cycle scores for Physical, Emotional, Intellectual, and Intuitive cycles across the specified date range. Ideal for building calendar views, chart data, and planning tools. Powered by ALCYVEN API by EchoNine Systems.',
        inputSchema: {
          type: 'object',
          properties: {
            birthdate: {
              type: 'string',
              description: 'Date of birth in YYYY-MM-DD format. Example: "1989-04-27"',
            },
            start_date: {
              type: 'string',
              description:
                'Start date for the forecast in YYYY-MM-DD format. Defaults to today if omitted.',
            },
            days: {
              type: 'number',
              description:
                'Number of days to forecast. Integer between 1 and 365. Default is 30.',
            },
          },
          required: ['birthdate'],
        },
      },
      {
        name: 'biorhythm_compatibility',
        description:
          'Calculate biorhythmic compatibility between two people. Uses the permanent phase difference between each cycle pair to produce compatibility percentages for Physical, Emotional, Intellectual, and Intuitive domains, plus a composite score. Useful for relationship apps, dating platforms, and team dynamics tools. Powered by ALCYVEN API by EchoNine Systems.',
        inputSchema: {
          type: 'object',
          properties: {
            birthdate_1: {
              type: 'string',
              description: 'First person\'s date of birth in YYYY-MM-DD format.',
            },
            birthdate_2: {
              type: 'string',
              description: 'Second person\'s date of birth in YYYY-MM-DD format.',
            },
          },
          required: ['birthdate_1', 'birthdate_2'],
        },
      },
    ],
  };
});

// ─── Tool Handlers ────────────────────────────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (!args) {
    throw new McpError(ErrorCode.InvalidParams, 'Arguments are required.');
  }

  // ── Tool 1: biorhythm_calculate ──────────────────────────────────────────
  if (name === 'biorhythm_calculate') {
    const birthdate = args['birthdate'] as string;
    const targetDate = (args['target_date'] as string) ?? getTodayISO();

    // Validate
    const bdCheck = validateBirthdate(birthdate);
    if (!bdCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, bdCheck.error!);
    }

    const tdCheck = validateTargetDate(targetDate);
    if (!tdCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, tdCheck.error!);
    }

    const orderCheck = validateDateOrder(birthdate, targetDate);
    if (!orderCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, orderCheck.error!);
    }

    const result = calculateBiorhythm(birthdate, targetDate);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  // ── Tool 2: biorhythm_forecast ───────────────────────────────────────────
  if (name === 'biorhythm_forecast') {
    const birthdate = args['birthdate'] as string;
    const startDate = (args['start_date'] as string) ?? getTodayISO();
    const days = args['days'] !== undefined ? args['days'] : 30;

    // Validate
    const bdCheck = validateBirthdate(birthdate);
    if (!bdCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, bdCheck.error!);
    }

    const sdCheck = validateTargetDate(startDate);
    if (!sdCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, sdCheck.error!);
    }

    const daysCheck = validateForecastDays(days);
    if (!daysCheck.valid) {
      throw new McpError(ErrorCode.InvalidParams, daysCheck.error!);
    }

    const result = calculateForecast(birthdate, startDate, Number(days));

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  // ── Tool 3: biorhythm_compatibility ─────────────────────────────────────
  if (name === 'biorhythm_compatibility') {
    const birthdate1 = args['birthdate_1'] as string;
    const birthdate2 = args['birthdate_2'] as string;

    // Validate
    const bd1Check = validateBirthdate(birthdate1);
    if (!bd1Check.valid) {
      throw new McpError(ErrorCode.InvalidParams, `birthdate_1: ${bd1Check.error}`);
    }

    const bd2Check = validateBirthdate(birthdate2);
    if (!bd2Check.valid) {
      throw new McpError(ErrorCode.InvalidParams, `birthdate_2: ${bd2Check.error}`);
    }

    const result = calculateCompatibility(birthdate1, birthdate2);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }

  throw new McpError(ErrorCode.MethodNotFound, `Unknown tool: ${name}`);
});

// ─── Utilities ────────────────────────────────────────────────────────────────

function getTodayISO(): string {
  return new Date().toISOString().split('T')[0];
}

// ─── Start Server (stdio / local MCP) ─────────────────────────────────────────

if (typeof process !== 'undefined' && process.stdin && !process.env['WORKERS_RS_VERSION']) {
  (async () => {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('ALCYVEN Biorhythm API MCP Server running — EchoNine Systems LLC');
  })().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

// ─── Cloudflare Worker Fetch Handler ─────────────────────────────────────────

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), { status, headers: CORS_HEADERS });
}

async function handleFetch(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  // Strip leading /biorhythm prefix if present
  const path = url.pathname.replace(/^\/biorhythm/, '') || '/';

  try {
    // ── GET / — health check ─────────────────────────────────────────────────
    if (request.method === 'GET' && (path === '/' || path === '')) {
      return jsonResponse({
        name: 'ALCYVEN Biorhythm API',
        version: '1.0.0',
        author: 'EchoNine Systems LLC',
        endpoints: {
          calculate:     'POST /biorhythm/calculate',
          forecast:      'POST /biorhythm/forecast',
          compatibility: 'POST /biorhythm/compatibility',
        },
      });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }

    const body = await request.json() as Record<string, unknown>;

    // ── POST /calculate ───────────────────────────────────────────────────────
    if (path === '/calculate') {
      const birthdate  = body['birthdate'] as string;
      const targetDate = (body['target_date'] as string) ?? getTodayISO();

      const bdCheck    = validateBirthdate(birthdate);
      if (!bdCheck.valid)  return jsonResponse({ error: bdCheck.error }, 400);
      const tdCheck    = validateTargetDate(targetDate);
      if (!tdCheck.valid)  return jsonResponse({ error: tdCheck.error }, 400);
      const ordCheck   = validateDateOrder(birthdate, targetDate);
      if (!ordCheck.valid) return jsonResponse({ error: ordCheck.error }, 400);

      return jsonResponse(calculateBiorhythm(birthdate, targetDate));
    }

    // ── POST /forecast ────────────────────────────────────────────────────────
    if (path === '/forecast') {
      const birthdate = body['birthdate'] as string;
      const startDate = (body['start_date'] as string) ?? getTodayISO();
      const days      = body['days'] !== undefined ? Number(body['days']) : 30;

      const bdCheck = validateBirthdate(birthdate);
      if (!bdCheck.valid)   return jsonResponse({ error: bdCheck.error }, 400);
      const sdCheck = validateTargetDate(startDate);
      if (!sdCheck.valid)   return jsonResponse({ error: sdCheck.error }, 400);
      const dCheck  = validateForecastDays(days);
      if (!dCheck.valid)    return jsonResponse({ error: dCheck.error }, 400);

      return jsonResponse(calculateForecast(birthdate, startDate, days));
    }

    // ── POST /compatibility ───────────────────────────────────────────────────
    if (path === '/compatibility') {
      const birthdate1 = body['birthdate_1'] as string;
      const birthdate2 = body['birthdate_2'] as string;

      const bd1Check = validateBirthdate(birthdate1);
      if (!bd1Check.valid) return jsonResponse({ error: `birthdate_1: ${bd1Check.error}` }, 400);
      const bd2Check = validateBirthdate(birthdate2);
      if (!bd2Check.valid) return jsonResponse({ error: `birthdate_2: ${bd2Check.error}` }, 400);

      return jsonResponse(calculateCompatibility(birthdate1, birthdate2));
    }

    return jsonResponse({ error: 'Not found' }, 404);

  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
}

// Cloudflare Worker module export
export default {
  fetch: handleFetch,
};
