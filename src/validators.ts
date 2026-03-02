/**
 * ALCYVEN Biorhythm API — Input Validators
 * EchoNine Systems LLC
 */

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate a date string in YYYY-MM-DD format.
 */
export function validateDate(date: string, fieldName: string): ValidationResult {
  if (!date || typeof date !== 'string') {
    return { valid: false, error: `${fieldName} is required and must be a string.` };
  }

  if (!DATE_REGEX.test(date)) {
    return {
      valid: false,
      error: `${fieldName} must be in YYYY-MM-DD format. Received: "${date}"`,
    };
  }

  const parsed = new Date(date + 'T00:00:00Z');
  if (isNaN(parsed.getTime())) {
    return { valid: false, error: `${fieldName} is not a valid calendar date: "${date}"` };
  }

  return { valid: true };
}

/**
 * Validate birthdate — must be in the past, and person must be alive (< 150 years old).
 */
export function validateBirthdate(birthdate: string): ValidationResult {
  const dateCheck = validateDate(birthdate, 'birthdate');
  if (!dateCheck.valid) return dateCheck;

  const birth = new Date(birthdate + 'T00:00:00Z');
  const now = new Date();

  if (birth >= now) {
    return { valid: false, error: 'birthdate must be in the past.' };
  }

  const maxAge = 150 * 365.25 * 24 * 60 * 60 * 1000;
  if (now.getTime() - birth.getTime() > maxAge) {
    return { valid: false, error: 'birthdate appears to be more than 150 years in the past. Please verify the date.' };
  }

  return { valid: true };
}

/**
 * Validate target date — must be within a reasonable window.
 * Allow up to 10 years in the future for planning, 200 years past for historical.
 */
export function validateTargetDate(targetDate: string): ValidationResult {
  const dateCheck = validateDate(targetDate, 'target_date');
  if (!dateCheck.valid) return dateCheck;

  const target = new Date(targetDate + 'T00:00:00Z');
  const now = new Date();
  const tenYearsFuture = new Date(now.getFullYear() + 10, now.getMonth(), now.getDate());

  if (target > tenYearsFuture) {
    return {
      valid: false,
      error: 'target_date cannot be more than 10 years in the future.',
    };
  }

  return { valid: true };
}

/**
 * Validate forecast days parameter — 1 to 365.
 */
export function validateForecastDays(days: unknown): ValidationResult {
  if (days === undefined || days === null) {
    return { valid: false, error: 'days is required.' };
  }

  const num = Number(days);
  if (isNaN(num) || !Number.isInteger(num)) {
    return { valid: false, error: 'days must be an integer.' };
  }

  if (num < 1) {
    return { valid: false, error: 'days must be at least 1.' };
  }

  if (num > 365) {
    return { valid: false, error: 'days cannot exceed 365. Use multiple calls for longer ranges.' };
  }

  return { valid: true };
}

/**
 * Validate that birthdate is before target date.
 */
export function validateDateOrder(birthdate: string, targetDate: string): ValidationResult {
  const birth = new Date(birthdate + 'T00:00:00Z');
  const target = new Date(targetDate + 'T00:00:00Z');

  if (birth >= target) {
    return {
      valid: false,
      error: 'target_date must be after birthdate.',
    };
  }

  return { valid: true };
}
