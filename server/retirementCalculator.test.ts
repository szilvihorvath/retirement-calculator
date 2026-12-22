import { describe, expect, it } from 'vitest';
import { calculateRetirement } from './retirementCalculator.ts';

describe('calculateRetirement', () => {
  it('is on track when retiring before State Pension age with a sufficient pot', () => {
    const result = calculateRetirement({
      currentAge: 50,
      retirementAge: 60,
      statePensionAge: 67,
      currentPotValue: 200_000,
      monthlyPersonalContribution: 800, // grosses up to £1,000
      monthlyEmployerContribution: 200,
      desiredAnnualIncome: 20_000,
      statePensionAnnualIncome: 12_000,
    });

    // projectedPot = 200,000 + (1,000 + 200) * 120 = 344,000
    expect(result.projectedPot).toBeCloseTo(344_000, 5);
    // requiredPot = 7 years * 20,000 (pre-SPA) + 23 years * 8,000 shortfall (post-SPA)
    expect(result.requiredPot).toBeCloseTo(324_000, 5);
    expect(result.onTrack).toBe(true);
    expect(result.estimatedIncomeBeforeStatePension).toBeCloseTo(20_000, 5);
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(20_869.565217, 4);
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(0);
  });

  it('reports a shortfall and the extra personal contribution needed to close it', () => {
    const result = calculateRetirement({
      currentAge: 50,
      retirementAge: 60,
      statePensionAge: 67,
      currentPotValue: 50_000,
      monthlyPersonalContribution: 200, // grosses up to £250
      monthlyEmployerContribution: 100,
      desiredAnnualIncome: 20_000,
      statePensionAnnualIncome: 12_000,
    });

    // projectedPot = 50,000 + (250 + 100) * 120 = 92,000
    expect(result.projectedPot).toBeCloseTo(92_000, 5);
    expect(result.requiredPot).toBeCloseTo(324_000, 5);
    expect(result.onTrack).toBe(false);
    // Pot runs out before State Pension age, so income before SPA is reduced...
    expect(result.estimatedIncomeBeforeStatePension).toBeCloseTo(13_142.857143, 4);
    // ...and nothing is left to top up State Pension afterwards.
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(12_000, 5);
    // potShortfall (232,000) / 120 months, then *0.8 for the employee's net cost, rounded up a penny
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(1_546.67);
  });

  it('has no pre-State-Pension phase when retiring exactly at State Pension age', () => {
    const result = calculateRetirement({
      currentAge: 60,
      retirementAge: 67,
      statePensionAge: 67,
      currentPotValue: 0,
      monthlyPersonalContribution: 800, // grosses up to £1,000
      monthlyEmployerContribution: 200,
      desiredAnnualIncome: 15_000,
      statePensionAnnualIncome: 10_000,
    });

    expect(result.estimatedIncomeBeforeStatePension).toBeNull();
    // projectedPot = (1,000 + 200) * 84 = 100,800; requiredPot = 23 * 5,000 = 115,000
    expect(result.projectedPot).toBeCloseTo(100_800, 5);
    expect(result.requiredPot).toBeCloseTo(115_000, 5);
    expect(result.onTrack).toBe(false);
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(14_382.608696, 4);
    // rounded up a penny from 135.238095...
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(135.24);
  });

  it('has no pre-State-Pension phase when retiring after State Pension age', () => {
    const result = calculateRetirement({
      currentAge: 55,
      retirementAge: 70,
      statePensionAge: 66,
      currentPotValue: 100_000,
      monthlyPersonalContribution: 0,
      monthlyEmployerContribution: 500,
      desiredAnnualIncome: 18_000,
      statePensionAnnualIncome: 11_000,
    });

    expect(result.estimatedIncomeBeforeStatePension).toBeNull();
    // projectedPot = 100,000 + 500 * 180 = 190,000; requiredPot = 20 * 7,000 = 140,000
    expect(result.projectedPot).toBeCloseTo(190_000, 5);
    expect(result.requiredPot).toBeCloseTo(140_000, 5);
    expect(result.onTrack).toBe(true);
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(20_500, 5);
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(0);
  });

  it('rejects a retirement age equal to the current age', () => {
    expect(() =>
      calculateRetirement({
        currentAge: 65,
        retirementAge: 65,
        statePensionAge: 67,
        currentPotValue: 200_000,
        monthlyPersonalContribution: 500,
        monthlyEmployerContribution: 100,
        desiredAnnualIncome: 10_000,
        statePensionAnnualIncome: 6_000,
      }),
    ).toThrow(RangeError);
  });

  it('rejects a retirement age earlier than the current age', () => {
    expect(() =>
      calculateRetirement({
        currentAge: 65,
        retirementAge: 60,
        statePensionAge: 67,
        currentPotValue: 200_000,
        monthlyPersonalContribution: 500,
        monthlyEmployerContribution: 100,
        desiredAnnualIncome: 10_000,
        statePensionAnnualIncome: 6_000,
      }),
    ).toThrow(RangeError);
  });

  it('does not require the pot to cover any shortfall once State Pension already meets the target', () => {
    const result = calculateRetirement({
      currentAge: 60,
      retirementAge: 65,
      statePensionAge: 67,
      currentPotValue: 50_000,
      monthlyPersonalContribution: 0,
      monthlyEmployerContribution: 0,
      desiredAnnualIncome: 10_000,
      statePensionAnnualIncome: 12_000, // already above the target
    });

    // requiredPot only needs to cover the 2 pre-SPA years, since the post-SPA shortfall is 0.
    expect(result.requiredPot).toBeCloseTo(20_000, 5);
    expect(result.onTrack).toBe(true);
    expect(result.estimatedIncomeBeforeStatePension).toBeCloseTo(10_000, 5);
    // Leftover pot (30,000) is still spread over the 23 post-SPA years, on top of State Pension.
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(13_304.347826, 4);
  });

  it('is on track when the projected pot exactly matches the required pot, despite float noise', () => {
    // 4,622 + (102.52 / 0.8) * 120 is mathematically exactly 20,000, but
    // JavaScript evaluates it as 19999.999999999996.
    expect(4_622 + (102.52 / 0.8) * 120).not.toBe(20_000);

    const result = calculateRetirement({
      currentAge: 79,
      retirementAge: 89,
      statePensionAge: 90,
      currentPotValue: 4_622,
      monthlyPersonalContribution: 102.52,
      monthlyEmployerContribution: 0,
      desiredAnnualIncome: 20_000,
      statePensionAnnualIncome: 0,
    });

    expect(result.requiredPot).toBe(20_000);
    expect(result.onTrack).toBe(true);
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(0);
  });

  it('requires saving the full target pot from scratch with zero savings and zero contributions', () => {
    const result = calculateRetirement({
      currentAge: 40,
      retirementAge: 65,
      statePensionAge: 67,
      currentPotValue: 0,
      monthlyPersonalContribution: 0,
      monthlyEmployerContribution: 0,
      desiredAnnualIncome: 15_000,
      statePensionAnnualIncome: 9_000,
    });

    expect(result.projectedPot).toBe(0);
    // requiredPot = 2 years * 15,000 (pre-SPA) + 23 years * 6,000 shortfall (post-SPA)
    expect(result.requiredPot).toBe(168_000);
    expect(result.onTrack).toBe(false);
    expect(result.estimatedIncomeBeforeStatePension).toBe(0);
    expect(result.estimatedIncomeAfterStatePension).toBe(9_000);
    // potShortfall (168,000) / 300 months = 560 gross, * 0.8 for the employee's net cost
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(448);
  });

  it('fully funds the pre-State-Pension years but not the post-State-Pension years', () => {
    const result = calculateRetirement({
      currentAge: 50,
      retirementAge: 60,
      statePensionAge: 63,
      currentPotValue: 200_000,
      monthlyPersonalContribution: 0,
      monthlyEmployerContribution: 0,
      desiredAnnualIncome: 20_000,
      statePensionAnnualIncome: 8_000,
    });

    // requiredPot = 3 years * 20,000 (pre-SPA) + 27 years * 12,000 shortfall (post-SPA) = 384,000
    expect(result.requiredPot).toBe(384_000);
    expect(result.onTrack).toBe(false);
    // Pre-SPA years are fully funded at the full target...
    expect(result.estimatedIncomeBeforeStatePension).toBe(20_000);
    // ...but the pot left over (140,000 / 27 years) can't fully cover the post-SPA shortfall.
    expect(result.estimatedIncomeAfterStatePension).toBeCloseTo(13_185.185185, 4);
    // potShortfall (184,000) / 120 months, then *0.8 for the employee's net cost, rounded up a penny
    expect(result.additionalMonthlyPersonalContributionRequired).toBe(1_226.67);
  });
});
