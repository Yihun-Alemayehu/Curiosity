import { z } from 'zod';

export const addQuestionSchema = z.object({
    text: z.string()
        .min(5, 'Question must be at least 5 characters')
        .max(2000, 'Question must be 2000 characters or less')
});

export const respondToQuestionSchema = z.object({
    response: z.string()
        .min(1, 'Response is required')
        .max(2000, 'Response must be 2000 characters or less')
});

export const questionIdSchema = z.object({
    id: z.string().uuid('Invalid question ID format')
});

export const curiosityIdSchema = z.object({
    id: z.string().uuid('Invalid curiosity ID format')
});

export const paginationSchema = z.object({
    page: z.string()
        .optional()
        .transform(val => val ? parseInt(val, 10) : 1)
        .refine(val => val >= 1, 'Page must be at least 1'),
    limit: z.string()
        .optional()
        .transform(val => val ? parseInt(val, 10) : 20)
        .refine(val => val >= 1 && val <= 100, 'Limit must be between 1 and 100')
});
