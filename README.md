# Retirement Calculator

A retirement planning tool that helps employees understand
whether their projected retirement income meets their target
and how much more they may need to save each month.

All figures are illustrative and do not constitute financial advice.

## Getting started

### Prerequisites

- Node.js 24
- npm

### Installation

    npm ci
    npm run dev

The application runs at http://localhost:5173.

### Running checks

    npm test
    npm run lint
    npm run build

## Product questions and assumptions

The brief was deliberately open-ended. In a production
environment, I would clarify the following questions with
Product before finalising the requirements.

| Question | Assumption for this implementation |
| --- | --- |
| Do we already hold employee and pension information? | The calculator is standalone, with manually entered data. |
| Which pension types should we support? | A single defined contribution pension for an employee who has not yet retired. |
| Should retirement income be gross or net? | All income figures are gross and expressed in today's money. |
| Do employees typically know their pension contributions as a monetary amount or a percentage? | Both formats are supported for employee and employer contributions. Entering one automatically calculates the equivalent value in the other field. |
| Should contribution percentages be based on full salary or qualifying earnings? | Percentages are calculated using the full gross annual salary. Employees whose schemes use qualifying earnings can enter their actual monthly contribution instead. |
| What should happen to existing contributions when an employee changes their salary? | The last manually entered value is preserved for each contribution. Percentage-based contributions adjust with salary changes, while fixed monetary contributions remain unchanged. |
| Should employer contributions and additional matching be included? | Existing employer contributions are included. Additional matching is excluded. |
| Do employee contributions already include tax relief? | Both monetary and percentage inputs represent the employee's personal contribution before the pension provider adds tax relief. |
| How is tax relief applied? | Relief at source, with basic-rate tax relief applied to eligible personal contributions only. Employer contributions receive no additional tax relief in the calculation. |
| What does being on track mean? | Projected savings can support the desired income until age 90 under the stated assumptions. |
| Should we assume full State Pension entitlement? | An editable illustrative default is provided, with guidance to check personal entitlement. |
| How should we determine State Pension age? | An editable illustrative default is used. |
| Should income remain consistent throughout retirement? | The same gross income target applies before and after State Pension age. |
| Do we have approved investment growth assumptions? | A fixed, documented real growth assumption is used. |
| Should additional savings be shown before or after tax relief? | The headline figure represents the additional monthly cost to the employee. |
| How should we support employees facing an unaffordable shortfall? | Use supportive language, explain assumptions and allow recalculation with different inputs. |
| How will success be measured? | Analytics are outside the exercise scope. Completion rates and customer understanding would be explored with Product. |

## Calculation methodology

## Sources

## Technical decisions and trade-offs

### Flexible contribution inputs

Employees may be familiar with their pension contributions
as either a monthly monetary amount or a percentage of their
salary.

Supporting both formats reduces the need for manual
calculations and allows employees to explore different
contribution scenarios more easily.

Contribution percentages are calculated using gross annual
salary. This simplifies the calculation, although some
workplace pension schemes use qualifying earnings or other
definitions of pensionable pay.

Employees can enter their actual monthly contribution to
accommodate these differences.

### Managing contribution state

Each contribution retains the value and format most recently
entered by the user. The corresponding monetary amount or
percentage is derived from that value and the current salary.

This provides a single source of truth, avoids synchronising
multiple state values and reduces the risk of rounding errors.

It also preserves user intent when salary changes. Fixed
monetary contributions remain constant, while percentage-based
contributions adjust proportionally.

### Separation of concerns

Contribution format conversion is handled by the frontend.
The backend receives monthly monetary amounts regardless of
the input format selected by the employee.

This keeps the retirement calculation independent of the user
interface and ensures that financial calculations and tax
relief are applied consistently.

## Testing and verification

## Accessibility and user experience

## Out of scope

## Future improvements

- Support contribution percentages based on qualifying
  earnings and scheme-specific pensionable salary.
- Support different pension contribution arrangements,
  including salary sacrifice and net pay.
- Account for additional employer matching when employees
  increase their personal contributions.
- Pre-populate salary and pension information where employer
  or payroll integration is available.

## AI usage

## Time spent