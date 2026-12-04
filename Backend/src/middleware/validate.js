/**
 * validate.js — Zod schema validation middleware factory.
 * Validates req.body, req.params, or req.query.
 */

import { ZodError } from 'zod';

/**
 * @param {import('zod').ZodSchema} schema
 * @param {'body' | 'params' | 'query'} [target='body']
 */
export function validate(schema, target = 'body') {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[target]);
      // Replace with parsed (coerced) values
      req[target] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(err); // Passed to errorHandler which formats ZodError
      }
      next(err);
    }
  };
}
