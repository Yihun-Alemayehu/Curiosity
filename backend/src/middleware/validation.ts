import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../utils/errors';

export const validate = (schema: ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        try {
            schema.parse({
                body: req.body,
                query: req.query,
                params: req.params
            });
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const fields: Record<string, string> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    fields[path] = err.message;
                });
                next(new ValidationError('Validation failed', fields));
            } else {
                next(error);
            }
        }
    };
};

export const validateBody = (schema: ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        try {
            req.body = schema.parse(req.body);
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const fields: Record<string, string> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    fields[path] = err.message;
                });
                next(new ValidationError('Validation failed', fields));
            } else {
                next(error);
            }
        }
    };
};

export const validateQuery = (schema: ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        try {
            req.query = schema.parse(req.query);
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const fields: Record<string, string> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    fields[path] = err.message;
                });
                next(new ValidationError('Validation failed', fields));
            } else {
                next(error);
            }
        }
    };
};

export const validateParams = (schema: ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        try {
            req.params = schema.parse(req.params);
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const fields: Record<string, string> = {};
                error.errors.forEach((err) => {
                    const path = err.path.join('.');
                    fields[path] = err.message;
                });
                next(new ValidationError('Validation failed', fields));
            } else {
                next(error);
            }
        }
    };
};
