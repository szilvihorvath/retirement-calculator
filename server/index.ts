import express from 'express';
import { z } from 'zod';
import { calculateRetirement } from './retirementCalculator.ts';
import { retirementCalculationInputSchema } from '../shared/retirementSchema.ts';

const app = express();

const PORT = 3001;

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/calculate', (req, res) => {
  const parsed = retirementCalculationInputSchema.safeParse(req.body);

  if (!parsed.success) {
    const { fieldErrors, formErrors } = z.flattenError(parsed.error);
    // Top-level errors (e.g. the request body isn't an object at all) have no
    // field to attach to, so surface them under the same `body` key used for
    // malformed JSON below, rather than silently returning an empty object.
    const errors: Record<string, string[]> =
      formErrors.length > 0 ? { ...fieldErrors, body: formErrors } : fieldErrors;
    res.status(400).json({ errors });
    return;
  }

  try {
    const result = calculateRetirement(parsed.data);
    res.status(200).json(result);
  } catch (error) {
    // Deliberately avoid logging `req.body`/`parsed.data`, which contain the
    // employee's personal financial details.
    console.error('Unexpected error in POST /api/calculate:', error);
    res.status(500).json({
      error: 'Something went wrong while calculating your results. Please try again.',
    });
  }
});

// Must be registered after the routes above and take four arguments so
// Express recognises it as an error handler (e.g. for malformed JSON bodies).
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
    res.status(400).json({ errors: { body: ['Request body must be valid JSON.'] } });
    return;
  }
  next(err);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
