# ALCYVEN Biorhythm API
### By EchoNine Systems LLC | alcyvenapi.com

Biorhythm cycle intelligence for developers. Calculate Physical, Emotional, Intellectual, and Intuitive cycle scores for any person on any date. Built for MCP marketplaces, wellness apps, relationship platforms, and productivity tools.

---

## What It Does

Three tools. Pure math. Zero external dependencies.

### `biorhythm_calculate`
Input a birthdate and target date. Get back cycle scores from -100 to +100, phase labels, critical day flags, and plain-language interpretations for all four cycles.

**Example output:**
```json
{
  "birthdate": "1990-06-15",
  "targetDate": "2026-03-01",
  "daysLived": 13458,
  "physical": {
    "score": 87.24,
    "percentage": 87.24,
    "phase": "high",
    "isCriticalDay": false,
    "interpretation": "Physical cycle is in peak phase. Stamina, strength, and coordination are operating at elevated output."
  },
  "emotional": {
    "score": -43.11,
    "percentage": 43.11,
    "phase": "low",
    "isCriticalDay": false,
    "interpretation": "Emotional cycle is in low phase. Sensitivity and introspection are naturally elevated."
  },
  "intellectual": {
    "score": 8.34,
    "percentage": 8.34,
    "phase": "critical",
    "isCriticalDay": true,
    "interpretation": "Intellectual cycle is at a transition point. Critical decisions benefit from verification and second review."
  },
  "intuitive": {
    "score": 62.18,
    "percentage": 62.18,
    "phase": "high",
    "isCriticalDay": false,
    "interpretation": "Intuitive cycle is at peak resonance. Pattern recognition and creative leaps are heightened."
  },
  "overallPhase": "Single-cycle critical day active. One domain is in transition while others maintain stable phase readings.",
  "disclaimer": "Biorhythm data is provided for informational and entertainment purposes only and does not constitute medical, psychological, or professional advice."
}
```

### `biorhythm_forecast`
Returns daily cycle scores for a date range (1-365 days). Designed for chart rendering, calendar views, and planning dashboards.

### `biorhythm_compatibility`
Input two birthdates. Returns compatibility percentages per cycle and a composite score. Built for relationship apps, dating platforms, and team analytics tools.

---

## The Math

All calculations use the verified sinusoidal biorhythm model:

| Cycle | Formula | Period |
|-------|---------|--------|
| Physical | `sin(2π × t / 23) × 100` | 23 days |
| Emotional | `sin(2π × t / 28) × 100` | 28 days |
| Intellectual | `sin(2π × t / 33) × 100` | 33 days |
| Intuitive | `sin(2π × t / 38) × 100` | 38 days |

Compatibility: `100 × |cos(π × d / P)|`

Where `t` = days lived, `d` = days between birthdates, `P` = cycle period.

Zero external API calls. Zero runtime dependencies. Deterministic output — same input always produces same output.

---

## Setup

### Prerequisites
- Node.js 18+
- npm or yarn

### Install
```bash
git clone https://github.com/echoninesystems/alcyven-biorhythm-api
cd alcyven-biorhythm-api
npm install
```

### Build
```bash
npm run build
```

### Run Tests
```bash
npm test
```

Expected output: all tests pass.

### Run Locally (MCP Inspector)
```bash
npx @modelcontextprotocol/inspector ts-node src/server.ts
```

Open the MCP Inspector UI and test all three tools before deploying.

---

## Deploy

### Cloudflare Workers (Primary)
```bash
# Authenticate
npx wrangler login

# Deploy
npm run deploy
```

Your server runs at `alcyven.dev/biorhythm/*` globally on Cloudflare's edge network. Free tier: 100,000 requests/day.

### Vercel (Alternative)
```bash
npm install -g vercel
vercel --prod
```

Free tier: 150,000 requests/month.

---

## Marketplace Listings

### Apify Store Listing Copy
**Name:** ALCYVEN Biorhythm API — Personal Cycle Intelligence

**Short Description:**
Calculate Physical, Emotional, Intellectual, and Intuitive biorhythm scores for any person on any date. Includes interpretations, critical day detection, multi-day forecasts, and compatibility scoring.

**Full Description:**
The ALCYVEN Biorhythm API delivers deterministic cycle intelligence for wellness apps, astrology platforms, relationship tools, and productivity dashboards. Three endpoints handle every use case: single-date scoring with interpretations, multi-day forecasting for chart rendering, and two-person compatibility analysis. Pure math — no external dependencies, no rate limits on data sources, 100% uptime guarantee on calculations.

Built by EchoNine Systems. Part of the ALCYVEN cosmic intelligence suite.

**Tags:** biorhythm, wellness, cycles, compatibility, astrology, health, productivity

---

### MCPize Listing Copy
**Name:** ALCYVEN Biorhythm API

**Description:**
Three MCP tools for biorhythm cycle intelligence:
- `biorhythm_calculate` — Score + phase + interpretation for any date
- `biorhythm_forecast` — Daily scores for chart rendering (1-365 days)
- `biorhythm_compatibility` — Two-person cycle compatibility scoring

Deterministic math. Zero external calls. Sub-5ms response time. Informational and entertainment use. By EchoNine Systems LLC.

---

## Pricing
- **$9/month** — Unlimited calls
- **$0.001/call** — Pay-per-use

---

## Legal
Biorhythm data is provided for informational and entertainment purposes only and does not constitute medical, psychological, or professional advice. This API reports mathematical calculations based on sinusoidal biorhythm theory. Results are not scientifically validated as predictive of human performance.

© 2026 EchoNine Systems LLC. All rights reserved.
alcyvenapi.com | alcyven.io | alcyven.dev
