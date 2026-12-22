# Retirement Calculator

## Overview

Employees often don't know whether their pension savings are on track to
support the income they want in retirement, or how much more they'd need
to save each month if not. This app asks a few questions about someone's
pay, pension and retirement plans, then reports whether they're on track
and — if not — the extra monthly personal contribution that would close
the gap.

All figures are illustrative, shown in today's money, and do not
constitute financial advice.

**Stack:** React 19 + TypeScript (Vite) on the frontend, Express 5 +
TypeScript on the backend, a single Zod schema shared between both for
validation, and Vitest for automated tests.

## Getting started

### Prerequisites

- Node.js 24 (see `.nvmrc`)
- npm

### Installation

    npm ci

### Running locally

    npm run dev

Starts the Vite dev server at http://localhost:5173 and the Express API
at http://localhost:3001 together; Vite proxies `/api` requests to
Express.

### Testing

    npm test          # run the Vitest suite once
    npm run test:watch

### Linting

    npm run lint

### Building

    npm run build      # type-checks (tsc -b), then builds the production bundle
    npm run preview    # preview the production build locally

## Product questions and assumptions

The brief was deliberately open-ended. In a production environment, I'd
clarify these with Product before finalising requirements; in the
meantime, here are the assumptions actually implemented.

| Question | Assumption implemented |
| --- | --- |
| Do we hold existing employee/pension data? | No — this is a standalone calculator; nothing entered is saved anywhere. |
| Which pension types are in scope? | One defined contribution pot, for someone who hasn't yet retired. Multiple pots and defined benefit schemes are out of scope. |
| Gross or net figures? | Salary and retirement income are expressed before tax. Personal contributions represent the amount paid by the employee before tax relief is added. |
| Monetary or percentage-based contributions? | Monthly monetary amounts only. Percentage-of-salary inputs were deferred (see Limitations). |
| How is tax relief applied? | Basic-rate (20%) relief at source on personal contributions only: the amount entered is grossed up by dividing by 0.8. Employer contributions receive no extra relief. |
| How do retirement age and State Pension age interact? | Separate, editable inputs, supporting retirement before, at or after State Pension age. Before State Pension age, the pot alone must fund the full target income; from State Pension age, it only needs to top up the gap versus the State Pension. |
| What does "on track" mean? | The projected pot is enough to sustain the target income (combined with the State Pension) up to age 90. |
| Should we assume full State Pension entitlement? | An editable default is provided (age 68, £12,547.60/year — the full 2026/27 new State Pension), with a link to check an individual's real forecast. |
| Should investment growth and pension charges be modelled? | Assumed 0% real growth (returns tracking inflation, net of fees), to keep the model transparent, deterministic and easy to verify by hand within the time available. |
| Should the tax-free lump sum or drawdown strategy be modelled? | No — the full projected pot is assumed to be available to fund ongoing income. |
| How should an unaffordable shortfall be handled? | If the suggested extra saving would itself exceed the earnings-based tax relief assumption, that specific figure isn't shown; instead the result explains why and suggests exploring a different retirement age or income target. |

## Calculation methodology

The engine (`server/retirementCalculator.ts`) is a small, pure function —
deliberately simple arithmetic, with no compounding or financial library.

- **Contributions and tax relief**: the employee's monthly personal
  contribution is grossed up for basic-rate relief at source by dividing
  by 0.8 (e.g. £80 paid in becomes £100). The employer's monthly
  contribution is added on top with no further relief.
- **Projected pot**: because real investment growth is assumed to be 0%
  (see below), projecting the pot is plain addition — current pot value
  plus the combined monthly contribution multiplied by the number of
  months until retirement.
- **Required pot**: retirement income is assumed to be needed from
  retirement up to age 90. Before State Pension age, there's no other
  income, so the pot must fund the *full* desired income for each of
  those years. From State Pension age, the pot only needs to cover the
  *shortfall* between the desired income and the State Pension, for the
  remaining years to 90.
- **Prioritising pre-State-Pension withdrawals**: The calculator prioritises income
before State Pension age, when the employee relies entirely on their private pension.
Any remaining savings are distributed evenly across the subsequent retirement years.
- **Shortfall and additional saving**: "on track" compares the projected
  pot against the required pot (both rounded to the nearest penny, to
  avoid floating-point rounding noise producing an incorrect result). If
  there's a shortfall, it's divided over the remaining months to
  retirement to get the extra *gross* monthly contribution needed, then
  multiplied by 0.8 and rounded **up** to the next penny, so the
  suggested extra amount is never understated.
- **0% real growth**: investments are assumed to keep pace with inflation
  after fees — neither gaining nor losing value in today's money. This
  avoids needing an unverified projected growth rate and keeps every
  figure checkable with a calculator.
- **Projection end age of 90**: a fixed assumption, rather than a
  separate life-expectancy input.

### Worked example

From `server/retirementCalculator.test.ts` ("is on track when retiring
before State Pension age with a sufficient pot"):

| Input | Value |
| --- | --- |
| Current age / retirement age | 50 / 60 (120 months to retirement) |
| State Pension age | 67 |
| Current pension pot | £200,000 |
| Monthly personal contribution | £800 (grosses up to £1,000) |
| Monthly employer contribution | £200 |
| Desired annual income | £20,000 |
| State Pension (annual) | £12,000 |

- Projected pot = £200,000 + (£1,000 + £200) × 120 = **£344,000**
- Years before/after State Pension age = 7 / 23
- Required pot = (7 × £20,000) + (23 × (£20,000 − £12,000)) = £140,000 +
  £184,000 = **£324,000**
- £344,000 ≥ £324,000 → **on track**
- Income before State Pension age = min(£344,000, £140,000) ÷ 7 =
  **£20,000** (fully funded)
- Income from State Pension age = £12,000 + (£344,000 − £140,000) ÷ 23 =
  **£20,869.57**

## Technical decisions and trade-offs

- **React, TypeScript and Express:** A familiar stack suited
  to a small, single-page application with a REST API.
- **Separation of concerns:** The financial calculations
  are contained in a pure TypeScript function, allowing
  them to be tested independently of the API and UI.
- **Shared validation:** A single Zod schema ensures
  consistent validation rules across the frontend and backend.
- **Simplicity:** Local React state was sufficient for the
  form. No database or additional state management library
  was required.

## Accessibility and user experience

Given that employees may already be experiencing financial
anxiety, I prioritised clear language, supportive feedback
and the ability to explore alternative scenarios.

- Semantic HTML, visible labels, grouped inputs and
  keyboard-accessible controls.
- Field-specific validation messages, an accessible error
  summary and focus management.
- Clear financial assumptions and alternative guidance
  where suggested contributions exceed the calculator's
  supported earnings assumptions.

## Testing and verification

The calculation methodology was checked against
hand-calculated examples, including the worked example above.

- 25 automated Vitest tests covering financial calculations,
  validation, boundary conditions and rounding.
- Browser-based checks covering the complete calculation
  journey, validation, error recovery and accessibility.
- Type checking, linting and production build checks.

Accessibility checks were performed through browser
automation. Manual screen reader testing remains outstanding.

## Limitations and future improvements

I prioritised a working calculator with transparent,
verifiable calculations within the available time.

With more time, I would focus on:

- **Accessibility and testing:** Manual screen reader testing,
  cross-browser checks and automated integration and
  end-to-end tests.
- **Financial modelling:** Configurable investment growth,
  inflation, fees and retirement durations.
- **Contribution flexibility:** Percentage-based inputs,
  qualifying earnings, employer matching and alternative
  tax relief arrangements.
- **Retirement options:** Multiple pension pots, retirement
  income tax and tax-free lump sum withdrawals.
- **Payroll integration:** Pre-populating available employee
  information to reduce manual input and potential errors.

## AI usage

I used ChatGPT and GitHub Copilot to explore requirements,
challenge assumptions, implement functionality and review
the solution.

I reviewed AI-generated suggestions against the brief,
official guidance and independently calculated examples.
For example, I identified an incorrect tax relief calculation
in an early AI response and verified that an £80 personal
contribution should result in £100 entering the pension.

I also simplified the original approach to investment growth
and contribution inputs to keep the solution proportionate
to the exercise.

## Time spent

Approximately 5 hours, including requirements refinement,
research, implementation, testing and documentation.

I spent longer than intended exploring the financial model
and subsequently simplified the scope. In hindsight, I
would time-box the initial research more strictly.

## Sources

Statutory rules:

- [gov.uk: Check your State Pension forecast](https://www.gov.uk/check-state-pension) —
  the tool linked from the app for employees to check their own
  entitlement and State Pension age.
- [gov.uk: The new State Pension – what you'll get](https://www.gov.uk/new-state-pension/what-youll-get) —
  confirms the full new State Pension rate (£241.30/week, i.e.
  £12,547.60/year) used as the illustrative default.
- [GOV.UK – Pension tax relief](https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief) — basic-rate tax relief at source and contribution limits.

Modelling assumptions (not statutory, not independently sourced): the 0%
real growth rate, the age-90 projection horizon, and the pre-State-Pension
withdrawal-priority rule are simplifying assumptions made for this
exercise, not figures backed by an external published source.
