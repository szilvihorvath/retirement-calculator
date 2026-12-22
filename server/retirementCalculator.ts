import { TAX_RELIEF_FACTOR } from '../shared/constants.ts';

/**
 * Pure retirement pot calculation.
 *
 * Key simplifying assumptions (see README/PLAN for full detail):
 * - 0% real investment growth: all figures are in today's money, so
 *   projecting the pot is plain addition, never compounding.
 * - Personal contributions are entered as the net amount the employee pays;
 *   they are grossed up (divided by 0.8) to apply basic-rate tax relief at
 *   source. The employer's contribution receives no additional relief.
 * - Retirement income is required from the retirement age up to age 90.
 * - Before State Pension age, the pension pot must fund the full desired
 *   income on its own. From State Pension age, the pot only needs to fund
 *   the shortfall between the desired income and the State Pension.
 */

const INCOME_REQUIRED_UNTIL_AGE = 90;
const PENCE_PER_POUND = 100;
// Tolerance for float noise (e.g. 19999.999999999996 instead of 20000) when
// rounding monetary amounts to the nearest penny.
const PENNY_ROUNDING_TOLERANCE = 1e-9;

/** Rounds a monetary amount to the nearest penny, for safe equality/comparison checks. */
function roundToNearestPenny(amount: number): number {
  return Math.round(amount * PENCE_PER_POUND) / PENCE_PER_POUND;
}

/** Rounds a monetary amount up to the nearest penny, tolerant of float noise just below a penny boundary. */
function roundUpToNearestPenny(amount: number): number {
  return Math.ceil(amount * PENCE_PER_POUND - PENNY_ROUNDING_TOLERANCE) / PENCE_PER_POUND;
}

export interface RetirementCalculationInput {
  /** Employee's current age, in whole years. */
  currentAge: number;
  /** Planned retirement age, in whole years. Must be greater than currentAge. */
  retirementAge: number;
  /** State Pension age, in whole years. */
  statePensionAge: number;
  /** Current pension pot value, in today's money. */
  currentPotValue: number;
  /** Employee's own monthly contribution, before tax relief is added. */
  monthlyPersonalContribution: number;
  /** Employer's monthly contribution; no tax relief is applied to this. */
  monthlyEmployerContribution: number;
  /** Desired gross annual retirement income, in today's money. */
  desiredAnnualIncome: number;
  /** Expected gross annual State Pension income, in today's money. */
  statePensionAnnualIncome: number;
}

export interface RetirementCalculationResult {
  /** Projected pension pot value at retirement, in today's money. */
  projectedPot: number;
  /** Pension pot required at retirement to meet the income target throughout retirement. */
  requiredPot: number;
  /**
   * Estimated gross annual income before State Pension age, funded entirely
   * by the pot. `null` when retiring at or after State Pension age, as
   * there is no pre-State-Pension phase.
   */
  estimatedIncomeBeforeStatePension: number | null;
  /** Estimated gross annual income from State Pension age onward (pot top-up + State Pension). */
  estimatedIncomeAfterStatePension: number;
  /** Whether the projected pot is sufficient to meet the income target throughout retirement. */
  onTrack: boolean;
  /**
   * Additional monthly personal contribution required to close the pot
   * shortfall, net of tax relief (i.e. the extra amount the employee
   * actually needs to pay). `0` when already on track.
   */
  additionalMonthlyPersonalContributionRequired: number;
}

/**
 * @throws {RangeError} if `retirementAge` is not greater than `currentAge`.
 */
export function calculateRetirement(
  input: RetirementCalculationInput,
): RetirementCalculationResult {
  const {
    currentAge,
    retirementAge,
    statePensionAge,
    currentPotValue,
    monthlyPersonalContribution,
    monthlyEmployerContribution,
    desiredAnnualIncome,
    statePensionAnnualIncome,
  } = input;

  if (retirementAge <= currentAge) {
    throw new RangeError('retirementAge must be greater than currentAge');
  }

  const monthsToRetirement = (retirementAge - currentAge) * 12;

  const grossMonthlyPersonalContribution = monthlyPersonalContribution / TAX_RELIEF_FACTOR;
  const totalMonthlyContribution = grossMonthlyPersonalContribution + monthlyEmployerContribution;

  const projectedPot = currentPotValue + totalMonthlyContribution * monthsToRetirement;

  // Years before/after State Pension age, supporting retirement at or after SPA too.
  const yearsBeforeStatePension = Math.max(0, statePensionAge - retirementAge);
  const yearsAfterStatePension = Math.max(
    0,
    INCOME_REQUIRED_UNTIL_AGE - Math.max(retirementAge, statePensionAge),
  );

  const annualShortfallAfterStatePension = Math.max(
    0,
    desiredAnnualIncome - statePensionAnnualIncome,
  );

  const requiredPot =
    yearsBeforeStatePension * desiredAnnualIncome +
    yearsAfterStatePension * annualShortfallAfterStatePension;

  // Spend the projected pot like a waterfall: fund the pre-SPA years in full
  // first (there is no other income then), and spread whatever is left over
  // the post-SPA years, topped up with the State Pension.
  let estimatedIncomeBeforeStatePension: number | null = null;
  let potRemainingForPostStatePension = projectedPot;

  if (yearsBeforeStatePension > 0) {
    const potNeededForPreStatePension = desiredAnnualIncome * yearsBeforeStatePension;
    const potAvailableForPreStatePension = Math.min(projectedPot, potNeededForPreStatePension);
    estimatedIncomeBeforeStatePension = potAvailableForPreStatePension / yearsBeforeStatePension;
    potRemainingForPostStatePension = Math.max(0, projectedPot - potNeededForPreStatePension);
  }

  const privateIncomeAfterStatePension =
    yearsAfterStatePension > 0 ? potRemainingForPostStatePension / yearsAfterStatePension : 0;
  const estimatedIncomeAfterStatePension =
    statePensionAnnualIncome + privateIncomeAfterStatePension;

  // Compare rounded-to-the-penny amounts so float noise (e.g. 19999.999999999996
  // instead of 20000) never produces an incorrect "not on track" result.
  const roundedProjectedPot = roundToNearestPenny(projectedPot);
  const roundedRequiredPot = roundToNearestPenny(requiredPot);
  const onTrack = roundedProjectedPot >= roundedRequiredPot;

  const potShortfall = Math.max(0, roundedRequiredPot - roundedProjectedPot);
  const additionalMonthlyGrossContributionRequired = potShortfall / monthsToRetirement;
  const additionalMonthlyPersonalContributionRequired =
    potShortfall === 0
      ? 0
      : roundUpToNearestPenny(additionalMonthlyGrossContributionRequired * TAX_RELIEF_FACTOR);

  return {
    projectedPot,
    requiredPot,
    estimatedIncomeBeforeStatePension,
    estimatedIncomeAfterStatePension,
    onTrack,
    additionalMonthlyPersonalContributionRequired,
  };
}
