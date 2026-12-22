import { useRef, useState } from 'react';
import './App.css';
import { CalculatorForm, type RetirementFormFieldErrors } from './components/CalculatorForm.tsx';
import { CalculatorResults } from './components/CalculatorResults.tsx';
import { fetchRetirementCalculation } from './api/retirementApi.ts';
import type { RetirementCalculationInput } from '../shared/retirementSchema.ts';
import type { RetirementCalculationResult } from '../server/retirementCalculator.ts';

interface Calculation {
  input: RetirementCalculationInput;
  result: RetirementCalculationResult;
}

function App() {
  const [calculation, setCalculation] = useState<Calculation | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<RetirementFormFieldErrors>({});
  const [statusMessage, setStatusMessage] = useState('');

  // Guards against a slower, earlier request resolving after a newer one and
  // overwriting its result.
  const latestRequestIdRef = useRef(0);

  function handleInputsChange() {
    // Invalidate any in-flight request so its response can never overwrite
    // results/errors that no longer match the current inputs, and so the UI
    // doesn't stay stuck "Calculating…" for a response that will never be
    // applied.
    latestRequestIdRef.current += 1;
    setIsSubmitting(false);
    setCalculation(null);
    setSubmitError(null);
    setServerFieldErrors({});
    setStatusMessage('');
  }

  async function handleCalculate(input: RetirementCalculationInput) {
    const requestId = ++latestRequestIdRef.current;
    setIsSubmitting(true);
    setSubmitError(null);
    setServerFieldErrors({});
    setStatusMessage('Calculating your results…');

    const apiResult = await fetchRetirementCalculation(input);

    if (requestId !== latestRequestIdRef.current) {
      // A newer submission has started since this one went out; discard this
      // now-stale response.
      return;
    }

    setIsSubmitting(false);

    if (apiResult.status === 'success') {
      setCalculation({ input, result: apiResult.data });
      setStatusMessage('Your results are ready.');
      return;
    }

    setCalculation(null);

    if (apiResult.status === 'validationError') {
      const { body, ...fieldErrors } = apiResult.errors;
      setServerFieldErrors(fieldErrors);

      // Announced either via the field-specific validation summary or the
      // `.form-general-error` role="alert" banner below; clear the status
      // region so nothing is announced twice.
      setSubmitError(body && body.length > 0 ? body.join(' ') : null);
      setStatusMessage('');
      return;
    }

    // Network/unexpected error — announced via the role="alert" banner;
    // clear the status region so it isn't announced twice.
    setSubmitError(apiResult.message);
    setStatusMessage('');
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Retirement Calculator</h1>
        <p>
          Answer a few questions about your pay, pension and retirement plans to see whether
          you&rsquo;re on track for the retirement income you want — and how much more you might
          need to save each month if you&rsquo;re not.
        </p>
      </header>

      <main>
        <CalculatorForm
          onSubmit={handleCalculate}
          onInputsChange={handleInputsChange}
          isSubmitting={isSubmitting}
          serverFieldErrors={serverFieldErrors}
          generalError={submitError}
        />

        <div aria-live="polite" className="visually-hidden">
          {statusMessage}
        </div>

        {calculation && (
          <CalculatorResults input={calculation.input} result={calculation.result} />
        )}
      </main>
    </div>
  );
}

export default App;
