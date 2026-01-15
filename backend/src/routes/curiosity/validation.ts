import { z } from 'zod';
import { Mood, Visibility } from '../../models';

export const createCuriositySchema = z.object({
    text: z.string()
        .min(1, 'Curiosity text is required')
        .max(5000, 'Curiosity text must be 5000 characters or less'),
    mood: z.enum([
        Mood.CURIOUS,
        Mood.EXCITED,
        Mood.PUZZLED,
        Mood.INSPIRED,
        Mood.REFLECTIVE
    ], {
        errorMap: () => ({ message: 'Invalid mood. Must be one of: curious, excited, puzzled, inspired, reflective' })
    }),
    visibility: z.enum([Visibility.PUBLIC, Visibility.PRIVATE], {
        errorMap: () => ({ message: 'Invalid visibility. Must be one of: public, private' })
    })
});

export const updateCuriositySchema = z.object({
    text: z.string()
        .min(1, 'Curiosity text is required')
        .max(5000, 'Curiosity text must be 5000 characters or less')
        .optional(),
    mood: z.enum([
        Mood.CURIOUS,
        Mood.EXCITED,
        Mood.PUZZLED,
        Mood.INSPIRED,
        Mood.REFLECTIVE
    ], {
        errorMap: () => ({ message: 'Invalid mood. Must be one of: curious, excited, puzzled, inspired, reflective' })
    }).optional(),
    visibility: z.enum([Visibility.PUBLIC, Visibility.PRIVATE], {
        errorMap: () => ({ message: 'Invalid visibility. Must be one of: public, private' })
    }).optional()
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

export const similarLimitSchema = z.object({
    limit: z.string()
        .optional()
        .transform(val => val ? parseInt(val, 10) : 5)
        .refine(val => val >= 1 && val <= 20, 'Limit must be between 1 and 20')
});
