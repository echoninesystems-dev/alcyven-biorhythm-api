/**
 * ALCYVEN Biorhythm API — Test Suite
 * EchoNine Systems LLC
 *
 * Verifies all calculations against known mathematical outputs.
 * Run with: ts-node src/tests.ts
 */

import {
  calculateDaysLived,
  calculateCycleScore,
  calculateBiorhythm,
  calculateCompatibility,
  calculateForecast,
} from './calculations';

import {
  validateBirthdate,
  validateTargetDate,
  validateForecastDays,
} from './validators';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ ${name}: ${(e as Error).message}`);
    failed++;
  }
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function assertClose(a: number, b: number, tolerance = 0.5, message = ''): void {
  if (Math.abs(a - b) > tolerance) {
    throw new Error(`Expected ${a} to be close to ${b} (tolerance ${tolerance}). ${message}`);
  }
}

// ─── Days Lived Tests ─────────────────────────────────────────────────────────

console.log('\n📅 Days Lived Calculation');

test('Same day = 0 days', () => {
  assert(calculateDaysLived('2000-01-01', '2000-01-01') === 0, 'Expected 0');
});

test('One day difference', () => {
  assert(calculateDaysLived('2000-01-01', '2000-01-02') === 1, 'Expected 1');
});

test('Leap year handling', () => {
  // 2000 was a leap year — Feb has 29 days
  assert(calculateDaysLived('2000-02-28', '2000-03-01') === 2, 'Expected 2 (leap year)');
});

test('Known value: April 27 1989 to March 1 2026 = 13,458 days', () => {
  const days = calculateDaysLived('1989-04-27', '2026-03-01');
  // Verify within 1 day (UTC edge handling)
  assert(Math.abs(days - 13458) <= 1, `Expected ~13458, got ${days}`);
});

// ─── Cycle Score Tests ────────────────────────────────────────────────────────

console.log('\n📐 Cycle Score Calculation');

test('Day 0 = score 0 for all cycles (sine starts at 0)', () => {
  assertClose(calculateCycleScore(0, 23), 0, 0.01, 'Physical day 0');
  assertClose(calculateCycleScore(0, 28), 0, 0.01, 'Emotional day 0');
  assertClose(calculateCycleScore(0, 33), 0, 0.01, 'Intellectual day 0');
  assertClose(calculateCycleScore(0, 38), 0, 0.01, 'Intuitive day 0');
});

test('Quarter period = peak score ~100', () => {
  // sin(2π × (P/4) / P) = sin(π/2) = 1 → score = 100
  assertClose(calculateCycleScore(23 / 4, 23), 100, 1, 'Physical quarter period');
  assertClose(calculateCycleScore(28 / 4, 28), 100, 1, 'Emotional quarter period');
});

test('Half period = score ~0 (back to zero crossing)', () => {
  assertClose(calculateCycleScore(23 / 2, 23), 0, 1, 'Physical half period');
  assertClose(calculateCycleScore(28 / 2, 28), 0, 1, 'Emotional half period');
});

test('Three-quarter period = trough score ~-100', () => {
  assertClose(calculateCycleScore(23 * 0.75, 23), -100, 1, 'Physical trough');
  assertClose(calculateCycleScore(28 * 0.75, 28), -100, 1, 'Emotional trough');
});

test('Full period = back to ~0 (complete cycle)', () => {
  assertClose(calculateCycleScore(23, 23), 0, 1, 'Physical full cycle');
  assertClose(calculateCycleScore(28, 28), 0, 1, 'Emotional full cycle');
  assertClose(calculateCycleScore(33, 33), 0, 1, 'Intellectual full cycle');
  assertClose(calculateCycleScore(38, 38), 0, 1, 'Intuitive full cycle');
});

test('Score always between -100 and 100', () => {
  for (let d = 0; d < 1000; d += 7) {
    const score = calculateCycleScore(d, 23);
    assert(score >= -100.01 && score <= 100.01, `Score out of range at day ${d}: ${score}`);
  }
});

// ─── Full Calculate Tests ─────────────────────────────────────────────────────

console.log('\n🔮 Full Biorhythm Calculate');

test('Returns all required fields', () => {
  const result = calculateBiorhythm('1989-04-27', '2026-03-01');
  assert(result.birthdate === '1989-04-27', 'birthdate mismatch');
  assert(result.targetDate === '2026-03-01', 'targetDate mismatch');
  assert(typeof result.daysLived === 'number', 'daysLived missing');
  assert(typeof result.physical.score === 'number', 'physical.score missing');
  assert(typeof result.emotional.score === 'number', 'emotional.score missing');
  assert(typeof result.intellectual.score === 'number', 'intellectual.score missing');
  assert(typeof result.intuitive.score === 'number', 'intuitive.score missing');
  assert(typeof result.physical.interpretation === 'string', 'interpretation missing');
  assert(result.disclaimer.length > 0, 'disclaimer missing');
});

test('Phase labels are valid values', () => {
  const result = calculateBiorhythm('1990-01-01', '2026-01-01');
  const validPhases = ['high', 'neutral_rising', 'neutral_falling', 'low', 'critical'];
  assert(validPhases.includes(result.physical.phase), `Invalid phase: ${result.physical.phase}`);
  assert(validPhases.includes(result.emotional.phase), `Invalid phase: ${result.emotional.phase}`);
});

test('isCriticalDay is boolean', () => {
  const result = calculateBiorhythm('1995-06-15', '2026-03-01');
  assert(typeof result.physical.isCriticalDay === 'boolean', 'isCriticalDay not boolean');
});

test('Percentage is absolute value of score', () => {
  const result = calculateBiorhythm('1989-04-27', '2026-03-01');
  assertClose(result.physical.percentage, Math.abs(result.physical.score), 0.01);
});

// ─── Compatibility Tests ──────────────────────────────────────────────────────

console.log('\n💑 Compatibility Calculation');

test('Same birthdate = 100% on all cycles', () => {
  const result = calculateCompatibility('1990-05-10', '1990-05-10');
  assertClose(result.physical, 100, 0.1, 'Physical same date');
  assertClose(result.emotional, 100, 0.1, 'Emotional same date');
  assertClose(result.intellectual, 100, 0.1, 'Intellectual same date');
  assertClose(result.intuitive, 100, 0.1, 'Intuitive same date');
  assertClose(result.composite, 100, 0.1, 'Composite same date');
});

test('All scores between 0 and 100', () => {
  const result = calculateCompatibility('1985-03-12', '1992-09-24');
  assert(result.physical >= 0 && result.physical <= 100, `Physical out of range: ${result.physical}`);
  assert(result.emotional >= 0 && result.emotional <= 100, `Emotional out of range: ${result.emotional}`);
  assert(result.intellectual >= 0 && result.intellectual <= 100, `Intellectual out of range: ${result.intellectual}`);
  assert(result.composite >= 0 && result.composite <= 100, `Composite out of range: ${result.composite}`);
});

test('Order of birthdates does not affect result', () => {
  const r1 = calculateCompatibility('1985-03-12', '1992-09-24');
  const r2 = calculateCompatibility('1992-09-24', '1985-03-12');
  assertClose(r1.composite, r2.composite, 0.01, 'Order should not matter');
});

test('Returns summary string', () => {
  const result = calculateCompatibility('1980-01-01', '1990-06-15');
  assert(typeof result.summary === 'string' && result.summary.length > 0, 'summary missing');
});

// ─── Forecast Tests ───────────────────────────────────────────────────────────

console.log('\n📆 Forecast Calculation');

test('Returns correct number of days', () => {
  const result = calculateForecast('1989-04-27', '2026-03-01', 30);
  assert(result.forecast.length === 30, `Expected 30 days, got ${result.forecast.length}`);
});

test('Forecast dates are sequential', () => {
  const result = calculateForecast('1989-04-27', '2026-03-01', 7);
  for (let i = 1; i < result.forecast.length; i++) {
    const prev = new Date(result.forecast[i - 1].date).getTime();
    const curr = new Date(result.forecast[i].date).getTime();
    assert(curr - prev === 86400000, `Dates not sequential at index ${i}`);
  }
});

test('Forecast day 1 matches single calculate', () => {
  const forecast = calculateForecast('1989-04-27', '2026-03-01', 1);
  const single = calculateBiorhythm('1989-04-27', '2026-03-01');
  assertClose(forecast.forecast[0].physical, single.physical.score, 0.01);
  assertClose(forecast.forecast[0].emotional, single.emotional.score, 0.01);
});

test('criticalCycles is array', () => {
  const result = calculateForecast('1989-04-27', '2026-03-01', 30);
  assert(Array.isArray(result.forecast[0].criticalCycles), 'criticalCycles not array');
});

// ─── Validator Tests ──────────────────────────────────────────────────────────

console.log('\n✅ Validators');

test('Valid birthdate passes', () => {
  const r = validateBirthdate('1989-04-27');
  assert(r.valid === true, 'Should be valid');
});

test('Future birthdate fails', () => {
  const r = validateBirthdate('2099-01-01');
  assert(r.valid === false, 'Should fail for future date');
});

test('Invalid format fails', () => {
  const r = validateBirthdate('27-04-1989');
  assert(r.valid === false, 'Should fail for wrong format');
});

test('Valid forecast days passes', () => {
  const r = validateForecastDays(30);
  assert(r.valid === true, 'Should be valid');
});

test('Zero days fails', () => {
  const r = validateForecastDays(0);
  assert(r.valid === false, 'Should fail for 0 days');
});

test('Over 365 days fails', () => {
  const r = validateForecastDays(366);
  assert(r.valid === false, 'Should fail for > 365');
});

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\n${'─'.repeat(50)}`);
console.log(`ALCYVEN Biorhythm API — Test Results`);
console.log(`✅ Passed: ${passed}`);
console.log(`❌ Failed: ${failed}`);
console.log(`Total: ${passed + failed}`);

if (failed > 0) {
  console.log('\n⚠️  Fix failing tests before deploying.');
  process.exit(1);
} else {
  console.log('\n🚀 All tests passed. Ready to deploy.');
  process.exit(0);
}
