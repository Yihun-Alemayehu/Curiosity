import { z } from 'zod';

/**
 * Validation schema for pagination query parameters
 */
export const paginationSchema = z.object({
    page: z.string().optional().transform(val => val ? parseInt(val, 10) : 1),
    limit: z.string().optional().transform(val => val ? Math.min(parseInt(val, 10), 50) : 10)
});
