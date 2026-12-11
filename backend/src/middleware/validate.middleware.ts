import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { BadRequestError } from '../utils/errors';

function formatZodIssues(issues: { path: (string | number)[]; message: string }[]) {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'body',
    message: issue.message,
  }));
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = formatZodIssues(result.error.issues);
      const summary = details.map((d) => `${d.field}: ${d.message}`).join('; ');
      next(new BadRequestError(`Validation failed: ${summary}`, 'VALIDATION_ERROR', details));
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const details = formatZodIssues(result.error.issues);
      const summary = details.map((d) => `${d.field}: ${d.message}`).join('; ');
      next(new BadRequestError(`Invalid query parameters: ${summary}`, 'VALIDATION_ERROR', details));
      return;
    }

    res.locals.validatedQuery = result.data;
    next();
  };
}
