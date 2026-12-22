import type { RetirementCalculationInput } from '../../shared/retirementSchema.ts';
import type { RetirementCalculationResult } from '../../server/retirementCalculator.ts';

/**
 * Outcome of calling the retirement calculation API. Modelled as a
 * discriminated union so callers must handle each case explicitly, rather
 * than inferring meaning from a mix of nullable fields.
 */
export type RetirementApiResult =
  | { status: 'success'; data: RetirementCalculationResult }
  | { status: 'validationError'; errors: Record<string, string[]> }
  | { status: 'error'; message: string };

const GENERIC_ERROR_MESSAGE = 'Something went wrong while calculating your results. Please try again.';
const NETWORK_ERROR_MESSAGE =
  'We could not reach the server. Please check your connection and try again.';

/** Calls `POST /api/calculate` and normalises the response into a `RetirementApiResult`. */
export async function fetchRetirementCalculation(
  input: RetirementCalculationInput,
): Promise<RetirementApiResult> {
  let response: Response;

  try {
    response = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  } catch {
    return { status: 'error', message: NETWORK_ERROR_MESSAGE };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { status: 'error', message: GENERIC_ERROR_MESSAGE };
  }

  if (response.ok) {
    return { status: 'success', data: body as RetirementCalculationResult };
  }

  if (response.status === 400 && hasFieldErrors(body)) {
    return { status: 'validationError', errors: body.errors };
  }

  return { status: 'error', message: GENERIC_ERROR_MESSAGE };
}

function hasFieldErrors(body: unknown): body is { errors: Record<string, string[]> } {
  return typeof body === 'object' && body !== null && 'errors' in body;
}
