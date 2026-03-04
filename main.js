/**
 * ALCYVEN Biorhythm API — Apify Actor
 * EchoNine Systems LLC
 *
 * Modes:
 *   calculate     — Single-date biorhythm scores
 *   forecast      — Multi-day cycle forecast
 *   compatibility — Two-person compatibility scores
 *
 * Privacy: DOB is never logged or stored in Actor output.
 * Live API: https://alcyven-biorhythm-api.echonine.workers.dev
 */

import { Actor } from 'apify';

const API_BASE = 'https://alcyven-biorhythm-api.echonine.workers.dev';
const API_KEY  = process.env.ALCYVEN_API_KEY ?? '';

// ─── API Helper ───────────────────────────────────────────────────────────────

async function callApi(endpoint, payload) {
    const url = `${API_BASE}/${endpoint}`;

    // Log endpoint only — never log payload (contains DOB)
    console.log(`→ POST ${url}`);

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-API-Key': API_KEY,
        },
        body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(`API error (${response.status}): ${data.error || JSON.stringify(data)}`);
    }

    return data;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

await Actor.init();

const input = await Actor.getInput();

if (!input || !input.mode) {
    throw new Error(
        'Input is required. Provide a "mode" field: calculate | forecast | compatibility'
    );
}

const { mode } = input;
let result;

// ── Mode: calculate ───────────────────────────────────────────────────────────
if (mode === 'calculate') {
    if (!input.birthdate) {
        throw new Error('"birthdate" is required for calculate mode. Format: YYYY-MM-DD');
    }

    const payload = { birthdate: input.birthdate };
    if (input.target_date) payload.target_date = input.target_date;

    result = await callApi('calculate', payload);

// ── Mode: forecast ────────────────────────────────────────────────────────────
} else if (mode === 'forecast') {
    if (!input.birthdate) {
        throw new Error('"birthdate" is required for forecast mode. Format: YYYY-MM-DD');
    }

    const payload = { birthdate: input.birthdate };
    if (input.start_date) payload.start_date = input.start_date;
    if (input.days !== undefined) payload.days = Number(input.days);

    result = await callApi('forecast', payload);

// ── Mode: compatibility ───────────────────────────────────────────────────────
} else if (mode === 'compatibility') {
    if (!input.birthdate_1) {
        throw new Error('"birthdate_1" is required for compatibility mode. Format: YYYY-MM-DD');
    }
    if (!input.birthdate_2) {
        throw new Error('"birthdate_2" is required for compatibility mode. Format: YYYY-MM-DD');
    }

    result = await callApi('compatibility', {
        birthdate_1: input.birthdate_1,
        birthdate_2: input.birthdate_2,
    });

} else {
    throw new Error(
        `Unknown mode: "${mode}". Valid modes: calculate | forecast | compatibility`
    );
}

// ─── Save Output (DOB-free) ───────────────────────────────────────────────────

// Strip any DOB fields from result before pushing to dataset
const { birthdate: _b, birthdate1: _b1, birthdate2: _b2, ...safeResult } = result ?? {};

await Actor.pushData({ mode, ...safeResult });

console.log(`✅ ALCYVEN Biorhythm API — mode: ${mode} — completed.`);

await Actor.exit();
