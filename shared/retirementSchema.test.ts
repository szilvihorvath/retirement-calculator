import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { retirementCalculationInputSchema } from './retirementSchema.ts';

const validInput = {
  currentAge: 40,
  retirementAge: 65,
  statePensionAge: 67,
  annualSalary: 40_000,
  currentPotValue: 50_000,
  monthlyPersonalContribution: 200,
  monthlyEmployerContribution: 100,
  desiredAnnualIncome: 20_000,
  statePensionAnnualIncome: 10_000,
};

/** Parses `input` and returns the field-specific error messages, asserting the parse failed. */
function parseErrors(input: unknown) {
  const result = retirementCalculationInputSchema.safeParse(input);
  if (result.success) {
    throw new Error('Expected validation to fail, but it succeeded.');
  }
  return z.flattenError(result.error).fieldErrors;
}

describe('retirementCalculationInputSchema', () => {
  it('accepts valid input', () => {
    const result = retirementCalculationInputSchema.safeParse(validInput);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(validInput);
  });

  describe('invalid ages', () => {
    it('rejects a retirement age that is not greater than the current age', () => {
      const errors = parseErrors({ ...validInput, currentAge: 65, retirementAge: 65 });

      expect(errors.retirementAge).toEqual([
        'Retirement age must be greater than your current age.',
      ]);
    });

    it('rejects a current age below the minimum', () => {
      const errors = parseErrors({ ...validInput, currentAge: 17 });

      expect(errors.currentAge).toEqual(['Current age must be at least 18.']);
    });

    it('rejects a retirement age above the maximum', () => {
      const errors = parseErrors({ ...validInput, retirementAge: 76 });

      expect(errors.retirementAge).toEqual(['Retirement age must be no more than 75.']);
    });

    it('rejects a State Pension age below the minimum', () => {
      const errors = parseErrors({ ...validInput, statePensionAge: 59 });

      expect(errors.statePensionAge).toEqual(['State Pension age must be at least 60.']);
    });

    it('rejects a non-integer age', () => {
      const errors = parseErrors({ ...validInput, currentAge: 40.5 });

      expect(errors.currentAge).toEqual(['Current age must be a whole number.']);
    });
  });

  describe('negative values', () => {
    it('rejects a negative current pension pot value', () => {
      const errors = parseErrors({ ...validInput, currentPotValue: -1 });

      expect(errors.currentPotValue).toEqual(['Current pension pot value cannot be negative.']);
    });

    it('rejects a negative monthly employer contribution', () => {
      const errors = parseErrors({ ...validInput, monthlyEmployerContribution: -50 });

      expect(errors.monthlyEmployerContribution).toEqual([
        'Monthly employer contribution cannot be negative.',
      ]);
    });

    it('rejects a zero or negative annual salary', () => {
      const errors = parseErrors({ ...validInput, annualSalary: 0 });

      expect(errors.annualSalary).toEqual(['Annual salary must be greater than zero.']);
    });

    it('rejects a zero or negative desired annual income', () => {
      const errors = parseErrors({ ...validInput, desiredAnnualIncome: 0 });

      expect(errors.desiredAnnualIncome).toEqual([
        'Desired annual retirement income must be greater than zero.',
      ]);
    });
  });

  describe('missing fields', () => {
    it('reports every missing required field', () => {
      const errors = parseErrors({});

      expect(errors.currentAge).toEqual(['Current age is required.']);
      expect(errors.retirementAge).toEqual(['Retirement age is required.']);
      expect(errors.statePensionAge).toEqual(['State Pension age is required.']);
      expect(errors.annualSalary).toEqual(['Annual salary is required.']);
      expect(errors.currentPotValue).toEqual(['Current pension pot value is required.']);
      expect(errors.monthlyPersonalContribution).toEqual([
        'Monthly personal contribution is required.',
      ]);
      expect(errors.monthlyEmployerContribution).toEqual([
        'Monthly employer contribution is required.',
      ]);
      expect(errors.desiredAnnualIncome).toEqual([
        'Desired annual retirement income is required.',
      ]);
      expect(errors.statePensionAnnualIncome).toEqual([
        'State Pension annual income is required.',
      ]);
    });

    it('does not run cross-field checks when a field they depend on is missing', () => {
      const incompleteInput: Partial<typeof validInput> = { ...validInput };
      delete incompleteInput.currentAge;
      const errors = parseErrors(incompleteInput);

      expect(errors.currentAge).toEqual(['Current age is required.']);
      expect(errors.retirementAge).toBeUndefined();
    });
  });

  describe('invalid personal contribution amounts', () => {
    it('rejects a negative monthly personal contribution', () => {
      const errors = parseErrors({ ...validInput, monthlyPersonalContribution: -10 });

      expect(errors.monthlyPersonalContribution).toEqual([
        'Monthly personal contribution cannot be negative.',
      ]);
    });

    it('rejects a grossed-up personal contribution that exceeds annual salary', () => {
      // Grossed up: 500 / 0.8 * 12 = 7,500/year, which exceeds the 6,000 salary.
      const errors = parseErrors({
        ...validInput,
        annualSalary: 6_000,
        monthlyPersonalContribution: 500,
      });

      expect(errors.monthlyPersonalContribution).toEqual([
        'Your contributions, including tax relief, exceed your annual salary. Please check your monthly contribution.',
      ]);
    });

    it('accepts a grossed-up personal contribution that exactly matches annual salary', () => {
      // Grossed up: 400 / 0.8 * 12 = 6,000/year, which exactly matches the salary.
      const result = retirementCalculationInputSchema.safeParse({
        ...validInput,
        annualSalary: 6_000,
        monthlyPersonalContribution: 400,
      });

      expect(result.success).toBe(true);
    });
  });
});
