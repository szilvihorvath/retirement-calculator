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
| Gross or net figures? | Salary, contributions and income are all gross/before tax, labelled as such, and expressed in today's money. |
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
- **Prioritising pre-State-Pension withdrawals**: the projected pot is
  spent like a waterfall — it first funds the pre-State-Pension years (in
  full, since there's no alternative income then), and whatever is left
  over is spread evenly across the post-State-Pension years, topped up by
  the State Pension. This is what produces the separate "income before"
  and "income from State Pension age" figures, and ensures an
  underfunded pot reduces pre-retirement income first rather than
  silently running out early.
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

- **React, TypeScript and Express**: a small, type-safe, widely
  understood stack proportionate to a single-page calculator with one API
  endpoint — no database, ORM or heavier framework is needed.
- **Separating calculations from the API and UI**: `calculateRetirement`
  is a pure, dependency-free function, unit-tested in isolation. The
  Express route only validates input and calls it; the React UI only
  displays the result (imported with `import type`, never re-implemented)
  — so there's exactly one place the maths can be wrong or need fixing.
- **Shared Zod validation**: `retirementCalculationInputSchema` lives in
  `shared/` and is used by both the form (for immediate feedback) and the
  API (so it's enforced even if the frontend is bypassed), with identical
  rules and messages in both places.
- **Monthly monetary contributions only**: rather than supporting both
  monetary and percentage-of-salary inputs with conversion between them,
  only monthly amounts are accepted. This keeps the model and its
  validation simpler and avoids the added complexity of qualifying
  earnings vs. pensionable salary, within the time available.
- **A simplified financial model**: 0% real growth, one pension pot, and
  basic-rate relief at source only, rather than compounding growth,
  multiple pots or more complex tax arrangements. This was a deliberate
  trade-off to keep every figure transparent and independently
  verifiable by hand, rather than building a more "realistic" model that
  would be harder to check and explain within the time box.
- **Avoiding unnecessary dependencies and persistence**: no state
  management library (plain `useState`/`useRef` are enough for one form),
  no UI component library, no calculation or date library, and nothing is
  persisted — the app is stateless by design, which keeps the dependency
  surface small and the behaviour easy to reason about and test.

## Accessibility and user experience

- Inputs are grouped with `fieldset`/`legend`, every input has a visible,
  associated `label`, and `required` is set on every field (with
  `noValidate` on the form, so the custom Zod-driven messages are what's
  shown, not the browser's own validation bubbles).
- Help text and error messages are linked to their input via
  `aria-describedby`, and invalid fields are marked with
  `aria-invalid`.
- On a failed submission, focus moves to the first invalid field once
  React has rendered the error messages, so its description is available
  to assistive technology as soon as it's focused.
- Field-level errors are shown individually, but only a single,
  accurate validation summary (not one alert per field) is announced to
  assistive technology, to avoid overwhelming someone correcting several
  fields at once; correcting a field updates the visible count without
  re-triggering the announcement.
- Status changes (calculating, results ready, errors) are announced via
  a single live region, without duplicating the same message through
  more than one channel.
- Results use plain, non-judgemental language for both on-track and
  shortfall outcomes, and consistently invite the employee to try a
  different age, income target or contribution rather than presenting a
  shortfall as a dead end.
- Key assumptions (today's money, 0% real growth, projection to age 90,
  one pension pot, basic-rate relief, "not financial advice") are shown
  alongside every result, not only in this document.
- Colour is never the only signal: invalid fields also get a thicker
  border and a text/icon prefix on error messages, and the "before
  State Pension"/"surplus vs shortfall" wording is explicit text, not
  colour-coded alone.

## Testing and verification

- **Automated tests** (`npm test`, 25 passing): 10 cover the calculation
  engine — on-track and shortfall scenarios, retiring before/at/after
  State Pension age, zero savings, an invalid-age guard, and a
  floating-point rounding edge case — and 15 cover the shared Zod schema
  (valid input, boundary ages, negative values, missing fields, and the
  cross-field checks). Every calculation test's expected figures were
  worked out independently by hand first (shown in the test's inline
  comments) and then encoded as assertions, rather than derived from the
  implementation.
- **Browser-based verification**: the running app (frontend and API
  together) was exercised with browser automation to cross-check
  headline results against hand calculations, and to verify form
  validation, focus movement, stale/slow-request handling, and the
  validation summary's behaviour end-to-end.
- **Accessibility checks performed were automated, not a manual screen
  reader test.** They covered ARIA roles/attributes, focus targets, and
  live-region mutation behaviour via browser automation (e.g. confirming
  a validation alert doesn't mutate — and therefore doesn't re-announce —
  while individual fields are corrected). Manual testing with a real
  screen reader (e.g. VoiceOver or NVDA) has not been done; see
  Limitations.
- `npm run lint` and `npm run build` (type-checking plus the production
  build) both pass.

## Limitations and future improvements

These were conscious scope decisions made to deliver a working,
understandable and testable solution within the time available, not
oversights.

- **Investment growth and inflation**: I initially explored compound
  investment growth, inflation adjustments and pension management fees.
  Given the time constraints, I assumed 0% real growth instead, to keep
  calculations transparent and independently verifiable. With more time,
  I'd introduce configurable growth assumptions and alternative
  projection scenarios.
- **Percentage-based contributions**: I originally planned to support
  both monetary and percentage inputs with automatic conversion between
  them. I deferred this to prioritise the core user journey and avoid
  additional complexity around qualifying earnings and pensionable
  salary.
- **Other pension contribution arrangements**: only basic-rate relief at
  source is supported. Salary sacrifice, net pay arrangements and
  higher-rate tax relief introduce additional tax and payroll complexity.
- **Employer matching**: existing employer contributions are included,
  but additional matching in response to a higher personal contribution
  is excluded, because matching rules vary between employers.
- **Retirement income tax and tax-free lump sums**: income is presented
  before tax, and the full pension pot is assumed to remain available to
  fund retirement. Individual tax circumstances and withdrawal
  strategies would need a more sophisticated financial model.
- **State Pension and life expectancy**: editable State Pension
  assumptions and a fixed projection end age of 90 simplify the
  experience. Future improvements could include calculating State
  Pension age from date of birth and letting users explore different
  retirement durations.
- **Multiple pension pots**: excluded, in line with the original brief.
  Supporting multiple pots could give a more complete picture for
  employees with pensions from previous employers.
- **Integration with existing employer data**: with more time, I'd
  explore pre-populating salary and pension information from existing
  payroll integrations, to reduce manual input and the risk of errors.
- **Testing and accessibility**: I'd expand automated coverage to
  include API integration tests, React component tests and end-to-end
  tests in the repository, and carry out manual screen reader testing,
  cross-browser testing and usability testing with representative users.

With more time, I'd prioritise improvements in this order: manual
accessibility testing with real assistive technology (since only
automated checks have been done so far), then calculation accuracy
(configurable growth assumptions, other contribution arrangements), then
features that improve customer understanding (percentage-based
contributions, payroll integration).

## AI usage

Early product refinement — stress-testing the brief for ambiguities such
as gross vs. net income, how pre- and post-State-Pension-age income
should combine, and what "on track" should mean — was done with ChatGPT
before implementation began. GitHub Copilot (CLI/SDK) was then used
throughout implementation: building the calculation engine, shared
validation schema and API; writing and running the Vitest suite; building
the React form and results UI; and iteratively reviewing and fixing
accessibility behaviour (focus management, duplicate announcements,
colour contrast) through rounds of feedback and browser-based testing.

AI-suggested approaches were checked against hand-calculated reference
scenarios before being accepted (see Testing and verification above), and
were not taken at face value — for example, an early plan to support both
percentage- and monetary-contribution inputs, and to model compounding
investment growth, was scaled back once the added complexity and
verification cost became clear, in favour of the simpler, more easily
checked model actually delivered.

## Time spent

Roughly 5 hours in total.

## Sources

Statutory rules:

- [gov.uk: Check your State Pension forecast](https://www.gov.uk/check-state-pension) —
  the tool linked from the app for employees to check their own
  entitlement and State Pension age.
- [gov.uk: The new State Pension – what you'll get](https://www.gov.uk/new-state-pension/what-youll-get) —
  confirms the full new State Pension rate (£241.30/week, i.e.
  £12,547.60/year) used as the illustrative default.
- [gov.uk: Tax on your private pension contributions – pension tax relief](https://www.gov.uk/tax-on-your-private-pension/pension-tax-relief) —
  confirms basic-rate (20%) relief at source, and that relief is only
  available on contributions up to the value of an individual's
  earnings, which the earnings-check validation rule is based on.

Modelling assumptions (not statutory, not independently sourced): the 0%
real growth rate, the age-90 projection horizon, and the pre-State-Pension
withdrawal-priority rule are simplifying assumptions made for this
exercise, not figures backed by an external published source.
