import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { z } from 'zod';
import {
  retirementCalculationInputSchema,
  type RetirementCalculationInput,
} from '../../shared/retirementSchema.ts';

type FormFieldName = keyof RetirementCalculationInput;

/** Field-specific error messages, keyed by form field name. */
export type RetirementFormFieldErrors = Partial<Record<FormFieldName, string[]>>;

type FormValues = Record<FormFieldName, string>;

// Fields in the order they appear on the page, used to render the form and
// to find the first invalid field to move focus to.
const FORM_FIELD_NAMES: FormFieldName[] = [
  'currentAge',
  'retirementAge',
  'annualSalary',
  'currentPotValue',
  'monthlyPersonalContribution',
  'monthlyEmployerContribution',
  'desiredAnnualIncome',
  'statePensionAge',
  'statePensionAnnualIncome',
];

// Illustrative defaults for the 2026/27 full new State Pension; everything
// else starts empty so employees enter their own figures.
const INITIAL_FORM_VALUES: FormValues = {
  currentAge: '',
  retirementAge: '',
  annualSalary: '',
  currentPotValue: '',
  monthlyPersonalContribution: '',
  monthlyEmployerContribution: '',
  desiredAnnualIncome: '',
  statePensionAge: '68',
  statePensionAnnualIncome: '12547.60',
};

export interface CalculatorFormProps {
  /** Called with validated input once the form passes local validation. */
  onSubmit: (input: RetirementCalculationInput) => void;
  /** Called whenever any field changes, so the parent can clear stale results. */
  onInputsChange: () => void;
  /** Whether a calculation request is currently in flight. */
  isSubmitting: boolean;
  /** Field errors returned by the API for the most recent submission, if any. */
  serverFieldErrors: RetirementFormFieldErrors;
  /** A non-field-specific error from the most recent submission, if any. */
  generalError: string | null;
}

/** Converts a raw form string to a number, preserving a blank field as `undefined` (not `NaN` or `0`). */
function parseFieldValue(rawValue: string): number | undefined {
  const trimmed = rawValue.trim();
  return trimmed === '' ? undefined : Number(trimmed);
}

export function CalculatorForm({
  onSubmit,
  onInputsChange,
  isSubmitting,
  serverFieldErrors,
  generalError,
}: CalculatorFormProps) {
  const [values, setValues] = useState<FormValues>(INITIAL_FORM_VALUES);
  const [localFieldErrors, setLocalFieldErrors] = useState<RetirementFormFieldErrors>({});
  // Bumped once per fresh *local* validation failure, so the focus effect
  // below can distinguish "a new submission just failed" from "the user is
  // correcting an individual field" (which only ever shrinks this object).
  const [validationAnnounceId, setValidationAnnounceId] = useState(0);
  const fieldRefs = useRef<Partial<Record<FormFieldName, HTMLInputElement | null>>>({});

  function focusFirstInvalidField(errors: RetirementFormFieldErrors) {
    const firstInvalidField = FORM_FIELD_NAMES.find((name) => errors[name]?.length);
    if (firstInvalidField) {
      fieldRefs.current[firstInvalidField]?.focus();
    }
  }

  // Moves focus after a *local* validation failure, once React has committed
  // the new error messages to the DOM, so each field's accessible
  // description is already in place by the time it receives focus. Keyed on
  // `validationAnnounceId` (not on `localFieldErrors` itself) so correcting
  // individual fields afterwards never moves focus unexpectedly.
  useEffect(() => {
    focusFirstInvalidField(localFieldErrors);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally reacting only to a fresh submission attempt, not to every field edit
  }, [validationAnnounceId]);

  // Moves focus after a *server* validation failure. `serverFieldErrors`
  // only ever becomes non-empty right after a fresh API response — edits
  // always reset it to `{}`, on which this safely no-ops — so it never fires
  // while the user is correcting individual fields.
  useEffect(() => {
    focusFirstInvalidField(serverFieldErrors);
  }, [serverFieldErrors]);

  function handleFieldChange(name: FormFieldName, rawValue: string) {
    setValues((previous) => ({ ...previous, [name]: rawValue }));
    // Clear this field's own error as the user edits it; the rest are
    // re-validated in full the next time the form is submitted.
    setLocalFieldErrors((previous) => {
      if (!previous[name]) {
        return previous;
      }
      const next = { ...previous };
      delete next[name];
      return next;
    });
    onInputsChange();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const parsedValues = Object.fromEntries(
      FORM_FIELD_NAMES.map((name) => [name, parseFieldValue(values[name])]),
    );
    const validation = retirementCalculationInputSchema.safeParse(parsedValues);

    if (!validation.success) {
      const { fieldErrors } = z.flattenError(validation.error);
      setLocalFieldErrors(fieldErrors);
      setValidationAnnounceId((id) => id + 1);
      return;
    }

    setLocalFieldErrors({});
    onSubmit(validation.data);
  }

  function errorsFor(name: FormFieldName): string[] | undefined {
    return localFieldErrors[name] ?? serverFieldErrors[name];
  }

  const invalidFieldCount = Object.keys({ ...localFieldErrors, ...serverFieldErrors }).length;

  return (
    <form noValidate onSubmit={handleSubmit}>
      {invalidFieldCount > 0 && (
        // A plain, non-live summary: it updates on every keystroke to stay
        // accurate, but (having no role/aria-live) never itself triggers an
        // assistive-technology announcement.
        <p className="validation-summary">
          Please correct the {invalidFieldCount}{' '}
          {invalidFieldCount === 1 ? 'error' : 'errors'} in the form.
        </p>
      )}
      {validationAnnounceId > 0 && (
        <ValidationAnnouncement key={`local-${validationAnnounceId}`} count={invalidFieldCount} />
      )}
      {Object.keys(serverFieldErrors).length > 0 && (
        <ValidationAnnouncement
          key={`server-${JSON.stringify(serverFieldErrors)}`}
          count={invalidFieldCount}
        />
      )}
      <fieldset>
        <legend>About you</legend>
        <NumberField
          name="currentAge"
          label="Your current age"
          helpText="A whole number between 18 and 74."
          min={18}
          max={74}
          step={1}
          value={values.currentAge}
          errors={errorsFor('currentAge')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.currentAge = el;
          }}
        />
        <NumberField
          name="retirementAge"
          label="Your planned retirement age"
          helpText="A whole number between 57 and 75, greater than your current age."
          min={57}
          max={75}
          step={1}
          value={values.retirementAge}
          errors={errorsFor('retirementAge')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.retirementAge = el;
          }}
        />
        <NumberField
          name="annualSalary"
          label="Your annual salary (before tax)"
          helpText="Your gross salary, before tax and deductions."
          min={0}
          step={0.01}
          value={values.annualSalary}
          errors={errorsFor('annualSalary')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.annualSalary = el;
          }}
        />
      </fieldset>

      <fieldset>
        <legend>Your pension</legend>
        <NumberField
          name="currentPotValue"
          label="Current pension pot value"
          helpText="Enter 0 if you haven't started a pension yet."
          min={0}
          step={0.01}
          value={values.currentPotValue}
          errors={errorsFor('currentPotValue')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.currentPotValue = el;
          }}
        />
        <NumberField
          name="monthlyPersonalContribution"
          label="Your monthly personal contribution"
          helpText="The amount you personally pay each month, before basic-rate tax relief is added on top."
          min={0}
          step={0.01}
          value={values.monthlyPersonalContribution}
          errors={errorsFor('monthlyPersonalContribution')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.monthlyPersonalContribution = el;
          }}
        />
        <NumberField
          name="monthlyEmployerContribution"
          label="Your employer's monthly contribution"
          helpText="The amount your employer pays into your pension each month."
          min={0}
          step={0.01}
          value={values.monthlyEmployerContribution}
          errors={errorsFor('monthlyEmployerContribution')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.monthlyEmployerContribution = el;
          }}
        />
      </fieldset>

      <fieldset>
        <legend>Your retirement</legend>
        <NumberField
          name="desiredAnnualIncome"
          label="Desired annual retirement income (before tax)"
          helpText="How much you'd like to receive each year in retirement, in today's money."
          min={0}
          step={0.01}
          value={values.desiredAnnualIncome}
          errors={errorsFor('desiredAnnualIncome')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.desiredAnnualIncome = el;
          }}
        />
        <p className="field-group-note">
          The State Pension age and amount below are illustrative defaults.
          Your own entitlement may differ, so it's worth checking your{' '}
          <a href="https://www.gov.uk/check-state-pension">State Pension forecast on GOV.UK</a>.
        </p>
        <NumberField
          name="statePensionAge"
          label="State Pension age"
          helpText="A whole number between 60 and 75."
          min={60}
          max={75}
          step={1}
          value={values.statePensionAge}
          errors={errorsFor('statePensionAge')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.statePensionAge = el;
          }}
        />
        <NumberField
          name="statePensionAnnualIncome"
          label="Expected State Pension (annual, before tax)"
          helpText="Defaults to the full 2026/27 new State Pension amount."
          min={0}
          step={0.01}
          value={values.statePensionAnnualIncome}
          errors={errorsFor('statePensionAnnualIncome')}
          onChange={handleFieldChange}
          inputRef={(el) => {
            fieldRefs.current.statePensionAnnualIncome = el;
          }}
        />
      </fieldset>

      {generalError && (
        <p className="form-general-error" role="alert">
          {generalError}
        </p>
      )}

      <button type="submit" className="submit-button" disabled={isSubmitting}>
        {isSubmitting ? 'Calculating…' : 'Calculate my retirement income'}
      </button>
    </form>
  );
}

interface ValidationAnnouncementProps {
  count: number;
}

/**
 * A one-shot, visually-hidden announcement for assistive technology,
 * mounted fresh (via a changing `key` on the parent element) only when a
 * new validation attempt fails. It freezes its message at mount time and
 * deliberately ignores later `count` updates, so correcting individual
 * fields afterwards never mutates this live region and re-triggers an
 * assertive announcement.
 */
function ValidationAnnouncement({ count }: ValidationAnnouncementProps) {
  const [message] = useState(
    `Please correct the ${count} ${count === 1 ? 'error' : 'errors'} in the form.`,
  );
  return (
    <p className="visually-hidden" role="alert">
      {message}
    </p>
  );
}

interface NumberFieldProps {
  name: FormFieldName;
  label: string;
  helpText?: ReactNode;
  value: string;
  errors?: string[];
  min?: number;
  max?: number;
  step?: number;
  onChange: (name: FormFieldName, value: string) => void;
  inputRef: (el: HTMLInputElement | null) => void;
}

/** A labelled, accessible numeric input shared by every field in the form. */
function NumberField({
  name,
  label,
  helpText,
  value,
  errors,
  min,
  max,
  step,
  onChange,
  inputRef,
}: NumberFieldProps) {
  const helpId = helpText ? `${name}-help` : undefined;
  const hasErrors = Boolean(errors?.length);
  const errorId = hasErrors ? `${name}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(' ') || undefined;

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onChange(name, event.target.value);
  }

  return (
    <div className="form-field">
      <label htmlFor={name}>{label}</label>
      {helpText && (
        <p className="field-help" id={helpId}>
          {helpText}
        </p>
      )}
      <input
        ref={inputRef}
        id={name}
        name={name}
        type="number"
        inputMode="decimal"
        required
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleChange}
        aria-invalid={hasErrors || undefined}
        aria-describedby={describedBy}
      />
      {hasErrors && (
        <p className="field-error" id={errorId}>
          {errors!.join(' ')}
        </p>
      )}
    </div>
  );
}
