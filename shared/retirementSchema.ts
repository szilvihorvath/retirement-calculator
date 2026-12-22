import { z } from 'zod';
import { TAX_RELIEF_FACTOR } from './constants.ts';

/**
 * Shared validation schema for retirement calculator inputs, used by both
 * the frontend (inline form validation) and the backend (the `/api/calculate`
 * request body). Field names match `RetirementCalculationInput` in
 * `server/retirementCalculator.ts`, with one addition: `annualSalary`, which
 * is only used here to check personal contributions against earnings and is
 * not needed by the calculation itself.
 *
 * All fields are required, finite numbers. The frontend is responsible for
 * converting form input strings to numbers and leaving empty required
 * fields as `undefined` (not `NaN`), so a blank field produces a clear
 * "required" message rather than an "invalid number" message.
 */

const MONTHS_PER_YEAR = 12;

/** A required `number` field with friendly "required"/"must be a number" messages. */
function requiredNumber(label: string) {
  return z.number({
    error: (issue) =>
      issue.input === undefined ? `${label} is required.` : `${label} must be a number.`,
  });
}

export const retirementCalculationInputSchema = z
  .object({
    currentAge: requiredNumber('Current age')
      .int('Current age must be a whole number.')
      .min(18, 'Current age must be at least 18.')
      .max(74, 'Current age must be no more than 74.'),
    retirementAge: requiredNumber('Retirement age')
      .int('Retirement age must be a whole number.')
      .min(57, 'Retirement age must be at least 57.')
      .max(75, 'Retirement age must be no more than 75.'),
    statePensionAge: requiredNumber('State Pension age')
      .int('State Pension age must be a whole number.')
      .min(60, 'State Pension age must be at least 60.')
      .max(75, 'State Pension age must be no more than 75.'),
    annualSalary: requiredNumber('Annual salary').positive(
      'Annual salary must be greater than zero.',
    ),
    currentPotValue: requiredNumber('Current pension pot value').min(
      0,
      'Current pension pot value cannot be negative.',
    ),
    monthlyPersonalContribution: requiredNumber('Monthly personal contribution').min(
      0,
      'Monthly personal contribution cannot be negative.',
    ),
    monthlyEmployerContribution: requiredNumber('Monthly employer contribution').min(
      0,
      'Monthly employer contribution cannot be negative.',
    ),
    desiredAnnualIncome: requiredNumber('Desired annual retirement income').positive(
      'Desired annual retirement income must be greater than zero.',
    ),
    statePensionAnnualIncome: requiredNumber('State Pension annual income').min(
      0,
      'State Pension annual income cannot be negative.',
    ),
  })
  .superRefine((data, ctx) => {
    if (data.retirementAge <= data.currentAge) {
      ctx.addIssue({
        code: 'custom',
        path: ['retirementAge'],
        message: 'Retirement age must be greater than your current age.',
      });
    }

    // Simplified earnings assumption: tax relief only applies up to the
    // employee's annual salary, so the grossed-up personal contribution
    // must not exceed it.
    const grossedUpAnnualPersonalContribution =
      (data.monthlyPersonalContribution / TAX_RELIEF_FACTOR) * MONTHS_PER_YEAR;

    if (grossedUpAnnualPersonalContribution > data.annualSalary) {
      ctx.addIssue({
        code: 'custom',
        path: ['monthlyPersonalContribution'],
        message:
          'Your contributions, including tax relief, exceed your annual salary. Please check your monthly contribution.',
      });
    }
  });

export type RetirementCalculationInput = z.infer<typeof retirementCalculationInputSchema>;
