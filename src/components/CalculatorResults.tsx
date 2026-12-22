import type { RetirementCalculationInput } from '../../shared/retirementSchema.ts';
import type { RetirementCalculationResult } from '../../server/retirementCalculator.ts';
import { TAX_RELIEF_FACTOR } from '../../shared/constants.ts';

const MONTHS_PER_YEAR = 12;

const currencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
  maximumFractionDigits: 0,
});

// The suggested extra contribution is rounded to the penny server-side, so
// it's shown with full pence precision rather than rounded to whole pounds.
const preciseCurrencyFormatter = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'GBP',
});

export interface CalculatorResultsProps {
  input: RetirementCalculationInput;
  result: RetirementCalculationResult;
}

export function CalculatorResults({ input, result }: CalculatorResultsProps) {
  const potDifference = result.projectedPot - result.requiredPot;
  const hasSurplus = potDifference >= 0;
  const potDifferenceAmount = Math.abs(potDifference);

  // The suggested extra contribution, added to what's already being paid,
  // may itself breach the calculator's simplified earnings assumption.
  const totalMonthlyPersonalContribution =
    input.monthlyPersonalContribution + result.additionalMonthlyPersonalContributionRequired;
  const grossedUpAnnualPersonalContribution =
    (totalMonthlyPersonalContribution / TAX_RELIEF_FACTOR) * MONTHS_PER_YEAR;
  const exceedsEarningsAssumption = grossedUpAnnualPersonalContribution > input.annualSalary;

  return (
    <section className="results" aria-labelledby="results-heading">
      <h2 id="results-heading">Your results</h2>

      <p className={`status-banner ${result.onTrack ? 'status-on-track' : 'status-shortfall'}`}>
        {result.onTrack
          ? 'Good news — based on these figures, you’re on track to meet your retirement income target.'
          : 'You’re not yet on track to meet your retirement income target, but small changes now can help close the gap.'}
      </p>

      {!result.onTrack &&
        (exceedsEarningsAssumption ? (
          <p className="warning-banner">
            Closing this gap would mean personal contributions that, once tax relief is added,
            come to more than your annual salary — which is outside the assumptions this
            calculator supports. Rather than suggesting a specific amount, try a later retirement
            age or a lower desired income to see what becomes achievable.
          </p>
        ) : (
          <p>
            To get on track, you could aim to pay an extra{' '}
            <strong>
              {preciseCurrencyFormatter.format(
                result.additionalMonthlyPersonalContributionRequired,
              )}
            </strong>{' '}
            a month, on top of what you already contribute.
          </p>
        ))}

      <dl className="results-summary">
        <div>
          <dt>Projected pension pot at retirement</dt>
          <dd>{currencyFormatter.format(result.projectedPot)}</dd>
        </div>
        <div>
          <dt>Pension pot required to meet your target</dt>
          <dd>{currencyFormatter.format(result.requiredPot)}</dd>
        </div>
        <div>
          <dt>Pension pot {hasSurplus ? 'surplus' : 'shortfall'}</dt>
          <dd>{currencyFormatter.format(potDifferenceAmount)}</dd>
        </div>
        {result.estimatedIncomeBeforeStatePension !== null && (
          <div>
            <dt>Estimated annual income before State Pension age</dt>
            <dd>{currencyFormatter.format(result.estimatedIncomeBeforeStatePension)}</dd>
          </div>
        )}
        <div>
          <dt>Estimated annual income from State Pension age</dt>
          <dd>{currencyFormatter.format(result.estimatedIncomeAfterStatePension)}</dd>
        </div>
        <div>
          <dt>Your desired annual retirement income</dt>
          <dd>{currencyFormatter.format(input.desiredAnnualIncome)}</dd>
        </div>
      </dl>

      <p>
        You can adjust your retirement age, desired income or contributions above and recalculate to
        see how your results change.
      </p>

      <div className="assumptions">
        <h3>About these figures</h3>
        <ul>
          <li>All figures are shown in today's money and before tax.</li>
          <li>
            We assume your pension investments keep pace with inflation after fees (0% real
            growth), so they neither gain nor lose value once inflation is accounted for.
          </li>
          <li>Retirement income is projected as being needed until age 90.</li>
          <li>This calculator covers one defined contribution pension pot.</li>
          <li>
            Basic-rate tax relief is assumed on your personal contributions: for example, every
            £80 you pay in is assumed to receive £20 of tax relief, making a £100 contribution.
          </li>
          <li>These figures are illustrative only and do not constitute financial advice.</li>
        </ul>
      </div>
    </section>
  );
}
