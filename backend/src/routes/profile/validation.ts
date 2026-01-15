import { z } from 'zod';

/**
 * Validation schema for profile update
 */
export const updateProfileSchema = z.object({
    displayName: z.string().max(100, 'Display name too long').optional().nullable()
});

/**
 * Validation schema for privacy settings update
 */
export const updatePrivacySchema = z.object({
    defaultVisibility: z.enum(['public', 'private']).optional(),
    showInPublicFeed: z.boolean().optional(),
    allowQuestions: z.boolean().optional()
}).refine(
    data => Object.keys(data).length > 0,
    { message: 'At least one field is required' }
);
