/**
 * ALCYVEN Biorhythm API — Core Calculations
 * EchoNine Systems LLC
 *
 * Formulas sourced from: W18 Biorhythm Formulas and Validity Research
 * Mathematical model: Standard sinusoidal sine wave periodicity
 * All calculations are deterministic given birthdate + target date.
 */

export interface CycleResult {
  score: number;          // -100 to +100
  percentage: number;     // 0 to 100 (absolute value for display)
  phase: 'high' | 'neutral_rising' | 'neutral_falling' | 'low' | 'critical';
  isCriticalDay: boolean;
  interpretation: string;
}

export interface BiorhythmResult {
  birthdate: string;
  targetDate: string;
  daysLived: number;
  physical: CycleResult;
  emotional: CycleResult;
  intellectual: CycleResult;
  intuitive: CycleResult;
  overallPhase: string;
  disclaimer: string;
}

export interface CompatibilityResult {
  birthdate1: string;
  birthdate2: string;
  daysDifference: number;
  physical: number;
  emotional: number;
  intellectual: number;
  intuitive: number;
  composite: number;
  summary: string;
  disclaimer: string;
}

export interface ForecastDay {
  date: string;
  daysLived: number;
  physical: number;
  emotional: number;
  intellectual: number;
  intuitive: number;
  criticalCycles: string[];
}

export interface ForecastResult {
  birthdate: string;
  startDate: string;
  days: number;
  forecast: ForecastDay[];
  disclaimer: string;
}

// Cycle periods in days — verified W18
const PERIODS = {
  physical: 23,
  emotional: 28,
  intellectual: 33,
  intuitive: 38,
} as const;

const DISCLAIMER =
  'This output is generated from a mathematical biorhythm model and is provided for informational and entertainment use only. It does not provide medical, psychological, legal, or financial advice and does not predict outcomes. Do not use it for diagnosis, treatment, or high-stakes decisions.';

/**
 * Calculate the number of days between two dates.
 * Uses UTC to avoid DST edge cases.
 */
export function calculateDaysLived(birthdate: string, targetDate: string): number {
  const birth = new Date(birthdate + 'T00:00:00Z');
  const target = new Date(targetDate + 'T00:00:00Z');
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((target.getTime() - birth.getTime()) / msPerDay);
}

/**
 * Core sine wave formula — W18 verified:
 * y = sin(2π × t / P) × 100
 *
 * @param daysLived - exact integer days from birth to target date
 * @param period - cycle period in days (23, 28, 33, 38)
 * @returns score between -100 and +100
 */
export function calculateCycleScore(daysLived: number, period: number): number {
  const raw = Math.sin((2 * Math.PI * daysLived) / period);
  return Math.round(raw * 100 * 100) / 100; // round to 2 decimal places
}

/**
 * Determine cycle phase from score.
 * Critical day = crossing zero (score between -10 and +10)
 */
export function determinePhase(
  score: number,
  daysLived: number,
  period: number
): 'high' | 'neutral_rising' | 'neutral_falling' | 'low' | 'critical' {
  if (Math.abs(score) <= 10) return 'critical';

  // Determine direction (rising or falling) via derivative
  // d/dt[sin(2πt/P)] = (2π/P)cos(2πt/P)
  const derivative = Math.cos((2 * Math.PI * daysLived) / period);

  if (score > 50) return 'high';
  if (score < -50) return 'low';
  if (score > 10) return derivative > 0 ? 'neutral_rising' : 'neutral_falling';
  return derivative > 0 ? 'neutral_rising' : 'neutral_falling';
}

/**
 * Biorhythm interpretations — descriptive, never prescriptive.
 * Framed as atmospheric condition reports, not advice.
 */
const INTERPRETATIONS: Record<string, Record<string, string>> = {
  physical: {
    high: 'Per the model, this is a high phase for the physical cycle. Stamina, strength, and coordination indicators are elevated. Some users use this as a planning cue for energy-intensive tasks; results vary by person.',
    neutral_rising: 'Physical cycle is building toward peak. Energy levels are climbing. Progressive workloads respond well during this phase.',
    neutral_falling: 'Physical cycle is descending from peak. Output remains available but is gradually tapering. Sustainable pacing is favored.',
    low: 'Per the model, this is a low phase for the physical cycle. Energy and stamina indicators are reduced. Some users treat this as a rest cue; results vary by person.',
    critical: 'Physical cycle is at a transition point — crossing from one phase to the next. Increased variability in stamina and coordination is common on critical days. Margin for error is reduced.',
  },
  emotional: {
    high: 'Per the model, this is a high phase for the emotional cycle. Sensitivity and social receptivity indicators are elevated. Results vary by person.',
    neutral_rising: 'Emotional cycle is rising. Mood and social engagement are gradually amplifying. Connection-oriented activities gain traction.',
    neutral_falling: 'Emotional cycle is tapering. Emotional output remains accessible but is moving toward a quieter phase. Internal processing becomes more prominent.',
    low: 'Per the model, this is a low phase for the emotional cycle. Sensitivity and introspection indicators are naturally elevated per the model. Some users prefer solitary work during this phase; results vary by person.',
    critical: 'Emotional cycle is at a crossover point. Mood shifts and heightened reactivity are common on emotional critical days. High-stakes interpersonal decisions benefit from additional deliberation.',
  },
  intellectual: {
    high: 'Per the model, this is a high phase for the intellectual cycle. Focus and analytical indicators are elevated. Some users use this as a planning cue for complex tasks; results vary by person.',
    neutral_rising: 'Intellectual cycle is ascending. Mental bandwidth is expanding. Learning, planning, and problem-solving activities gain momentum.',
    neutral_falling: 'Intellectual cycle is declining from peak. Cognitive output remains functional but is transitioning toward consolidation. Reviewing and refining existing work is favorable.',
    low: 'Per the model, this is a low phase for the intellectual cycle. Some users prefer familiar or routine tasks during this phase; results vary by person.',
    critical: 'Intellectual cycle is at a transition point. Cognitive processing may show increased variability. Critical decisions and complex analysis benefit from verification and second review.',
  },
  intuitive: {
    high: 'Per the model, this is a high phase for the intuitive cycle. Pattern recognition and synthesis indicators are elevated. Results vary by person.',
    neutral_rising: 'Intuitive cycle is rising. Perceptual sensitivity is increasing. Creative and integrative thinking gain organic support.',
    neutral_falling: 'Intuitive cycle is tapering. Intuitive signal remains accessible but is moving toward a quieter register. Analytical frameworks compensate effectively during this transition.',
    low: 'Per the model, this is a low phase for the intuitive cycle. Some users prefer analytical over intuitive approaches during this phase; results vary by person.',
    critical: 'Intuitive cycle is crossing zero. Signal clarity may fluctuate. Decisions that depend heavily on intuition benefit from grounding in additional data during critical day windows.',
  },
};

/**
 * Build a complete CycleResult for a single cycle.
 */
function buildCycleResult(
  cycleName: keyof typeof PERIODS,
  daysLived: number
): CycleResult {
  const period = PERIODS[cycleName];
  const score = calculateCycleScore(daysLived, period);
  const phase = determinePhase(score, daysLived, period);
  const isCriticalDay = phase === 'critical';
  const interpretation = INTERPRETATIONS[cycleName][phase];

  return {
    score,
    percentage: Math.abs(score),
    phase,
    isCriticalDay,
    interpretation,
  };
}

/**
 * Calculate overall phase summary across all 4 cycles.
 */
function buildOverallPhase(
  physical: CycleResult,
  emotional: CycleResult,
  intellectual: CycleResult,
  intuitive: CycleResult
): string {
  const criticals = [physical, emotional, intellectual, intuitive]
    .filter((c) => c.isCriticalDay)
    .length;

  if (criticals >= 2) {
    return 'Multi-cycle critical day. Multiple simultaneous transitions create elevated variability across domains. Heightened awareness recommended.';
  }
  if (criticals === 1) {
    return 'Single-cycle critical day active. One domain is in transition while others maintain stable phase readings.';
  }

  const avgScore =
    (physical.score + emotional.score + intellectual.score + intuitive.score) / 4;

  if (avgScore > 40) return 'Overall cycle alignment is strongly positive. All domains are operating in elevated or ascending phases.';
  if (avgScore > 10) return 'Overall cycle alignment is moderately positive. A mix of active and building phases across domains.';
  if (avgScore > -10) return 'Overall cycles are in neutral alignment. Domains are balanced between ascending and descending phases.';
  if (avgScore > -40) return 'Overall cycle alignment is in moderate low phase. Recovery and consolidation are the dominant patterns.';
  return 'Overall cycles are in low alignment. All domains are in recovery phases. Restoration and preparation are favored.';
}

/**
 * PRIMARY TOOL: Calculate biorhythm for a person on a specific date.
 */
export function calculateBiorhythm(
  birthdate: string,
  targetDate: string
): BiorhythmResult {
  const daysLived = calculateDaysLived(birthdate, targetDate);

  const physical = buildCycleResult('physical', daysLived);
  const emotional = buildCycleResult('emotional', daysLived);
  const intellectual = buildCycleResult('intellectual', daysLived);
  const intuitive = buildCycleResult('intuitive', daysLived);
  const overallPhase = buildOverallPhase(physical, emotional, intellectual, intuitive);

  return {
    birthdate,
    targetDate,
    daysLived,
    physical,
    emotional,
    intellectual,
    intuitive,
    overallPhase,
    disclaimer: DISCLAIMER,
  };
}

/**
 * FORECAST TOOL: Calculate biorhythm scores for a date range.
 * Returns daily scores for chart rendering — no interpretations (keep payload lean).
 */
export function calculateForecast(
  birthdate: string,
  startDate: string,
  days: number
): ForecastResult {
  const forecast: ForecastDay[] = [];

  const startMs = new Date(startDate + 'T00:00:00Z').getTime();
  const msPerDay = 24 * 60 * 60 * 1000;

  for (let i = 0; i < days; i++) {
    const currentMs = startMs + i * msPerDay;
    const currentDate = new Date(currentMs).toISOString().split('T')[0];
    const daysLived = calculateDaysLived(birthdate, currentDate);

    const physScore = calculateCycleScore(daysLived, PERIODS.physical);
    const emoScore = calculateCycleScore(daysLived, PERIODS.emotional);
    const intScore = calculateCycleScore(daysLived, PERIODS.intellectual);
    const intuScore = calculateCycleScore(daysLived, PERIODS.intuitive);

    const criticalCycles: string[] = [];
    if (Math.abs(physScore) <= 10) criticalCycles.push('physical');
    if (Math.abs(emoScore) <= 10) criticalCycles.push('emotional');
    if (Math.abs(intScore) <= 10) criticalCycles.push('intellectual');
    if (Math.abs(intuScore) <= 10) criticalCycles.push('intuitive');

    forecast.push({
      date: currentDate,
      daysLived,
      physical: physScore,
      emotional: emoScore,
      intellectual: intScore,
      intuitive: intuScore,
      criticalCycles,
    });
  }

  return {
    birthdate,
    startDate,
    days,
    forecast,
    disclaimer: DISCLAIMER,
  };
}

/**
 * COMPATIBILITY TOOL: Calculate biorhythmic compatibility between two people.
 *
 * Formula — W18 verified:
 * Compatibility% = 100 × |cos(π × d / P)|
 * where d = absolute days between birthdates, P = cycle period
 */
export function calculateCompatibility(
  birthdate1: string,
  birthdate2: string
): CompatibilityResult {
  const d = Math.abs(calculateDaysLived(birthdate1, birthdate2));

  const physical = Math.round(
    100 * Math.abs(Math.cos((Math.PI * d) / PERIODS.physical)) * 100
  ) / 100;
  const emotional = Math.round(
    100 * Math.abs(Math.cos((Math.PI * d) / PERIODS.emotional)) * 100
  ) / 100;
  const intellectual = Math.round(
    100 * Math.abs(Math.cos((Math.PI * d) / PERIODS.intellectual)) * 100
  ) / 100;
  const intuitive = Math.round(
    100 * Math.abs(Math.cos((Math.PI * d) / PERIODS.intuitive)) * 100
  ) / 100;

  const composite = Math.round(
    ((physical + emotional + intellectual + intuitive) / 4) * 100
  ) / 100;

  let summary: string;
  if (composite >= 80) {
    summary = 'High cycle alignment. All four rhythms show strong constructive interference — natural synchrony across physical, emotional, intellectual, and intuitive domains.';
  } else if (composite >= 60) {
    summary = 'Moderate-high alignment. Strong resonance across most cycles with minor phase offset in one or two domains.';
  } else if (composite >= 40) {
    summary = 'Moderate alignment. Cycles show a balance of resonance and contrast — complementary differences can provide balance where full synchrony is absent.';
  } else if (composite >= 20) {
    summary = 'Low-moderate alignment. Significant phase offsets create friction in most domains. Conscious effort bridges the gap where natural synchrony is reduced.';
  } else {
    summary = 'Low alignment. Cycles are in near-opposite phases — maximum contrast across all domains. High differentiation can create dynamic tension or complementary opposition depending on context.';
  }

  return {
    birthdate1,
    birthdate2,
    daysDifference: d,
    physical,
    emotional,
    intellectual,
    intuitive,
    composite,
    summary,
    disclaimer: DISCLAIMER,
  };
}
