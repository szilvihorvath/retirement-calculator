/**
 * Single source of truth for constants shared between the retirement
 * calculation (`server/retirementCalculator.ts`) and its validation schema
 * (`shared/retirementSchema.ts`).
 */

/**
 * Basic-rate tax relief at source: personal pension contributions are
 * grossed up by dividing the net amount the employee pays by this factor.
 */
export const TAX_RELIEF_FACTOR = 0.8;
