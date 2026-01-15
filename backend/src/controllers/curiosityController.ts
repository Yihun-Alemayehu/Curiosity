import { Request, Response, NextFunction } from 'express';
import { curiosityService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * POST /curiosity
 * Creates a new curiosity
 * Requirements: 3.1, 3.2, 3.3, 3.4, 3.5
 */
export const createCuriosity = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { text, mood, visibility } = req.body;

        const curiosity = await curiosityService.create({
            userId: user.id,
            text,
            mood,
            visibility
        });

        res.status(201).json({
            success: true,
            data: {
                curiosity: {
                    id: curiosity.id,
                    userId: curiosity.userId,
                    text: curiosity.text,
                    mood: curiosity.mood,
                    visibility: curiosity.visibility,
                    expansion: curiosity.expansion,
                    createdAt: curiosity.createdAt,
                    updatedAt: curiosity.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/:id
 * Gets a curiosity by ID
 * Requirements: 3.4
 */
export const getCuriosity = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { id } = req.params;
        const requestingUserId = req.user?.id;

        const curiosity = await curiosityService.getById(id, requestingUserId);

        res.status(200).json({
            success: true,
            data: {
                curiosity: {
                    id: curiosity.id,
                    userId: curiosity.userId,
                    text: curiosity.text,
                    mood: curiosity.mood,
                    visibility: curiosity.visibility,
                    expansion: curiosity.expansion,
                    createdAt: curiosity.createdAt,
                    updatedAt: curiosity.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};


/**
 * PUT /curiosity/:id
 * Updates a curiosity
 * Requirements: 6.3
 */
export const updateCuriosity = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id } = req.params;
        const { text, mood, visibility } = req.body;

        const curiosity = await curiosityService.update(id, user.id, {
            text,
            mood,
            visibility
        });

        res.status(200).json({
            success: true,
            data: {
                curiosity: {
                    id: curiosity.id,
                    userId: curiosity.userId,
                    text: curiosity.text,
                    mood: curiosity.mood,
                    visibility: curiosity.visibility,
                    expansion: curiosity.expansion,
                    createdAt: curiosity.createdAt,
                    updatedAt: curiosity.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * DELETE /curiosity/:id
 * Deletes a curiosity
 * Requirements: 6.4
 */
export const deleteCuriosity = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id } = req.params;

        await curiosityService.delete(id, user.id);

        res.status(200).json({
            success: true,
            message: 'Curiosity deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/timeline
 * Gets user's curiosities for timeline
 * Requirements: 6.1
 */
export const getTimeline = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        const result = await curiosityService.getUserCuriosities(user.id, { page, limit });

        res.status(200).json({
            success: true,
            data: {
                curiosities: result.items.map(c => ({
                    id: c.id,
                    userId: c.userId,
                    text: c.text,
                    mood: c.mood,
                    visibility: c.visibility,
                    expansion: c.expansion,
                    createdAt: c.createdAt,
                    updatedAt: c.updatedAt
                })),
                pagination: {
                    total: result.total,
                    page: result.page,
                    limit: result.limit,
                    hasMore: result.hasMore
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/feed
 * Gets public feed
 * Requirements: 4.1
 */
export const getFeed = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        const result = await curiosityService.getPublicFeed({ page, limit });

        res.status(200).json({
            success: true,
            data: {
                curiosities: result.items.map(c => ({
                    id: c.id,
                    userId: c.userId,
                    text: c.text,
                    mood: c.mood,
                    visibility: c.visibility,
                    expansion: c.expansion,
                    createdAt: c.createdAt,
                    updatedAt: c.updatedAt
                })),
                pagination: {
                    total: result.total,
                    page: result.page,
                    limit: result.limit,
                    hasMore: result.hasMore
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/personalized
 * Gets personalized feed based on user's interests
 * Requirements: 4.2, 11.4
 */
export const getPersonalizedFeed = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 20;

        const result = await curiosityService.getPersonalizedFeed(user.id, { page, limit });

        res.status(200).json({
            success: true,
            data: {
                curiosities: result.items.map(c => ({
                    id: c.id,
                    userId: c.userId,
                    text: c.text,
                    mood: c.mood,
                    visibility: c.visibility,
                    expansion: c.expansion,
                    createdAt: c.createdAt,
                    updatedAt: c.updatedAt
                })),
                pagination: {
                    total: result.total,
                    page: result.page,
                    limit: result.limit,
                    hasMore: result.hasMore
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /curiosity/:id/explore
 * Generates AI expansion for a curiosity
 * Requirements: 5.2, 5.3
 */
export const exploreCuriosity = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const { id } = req.params;

        const curiosity = await curiosityService.generateExpansion(id, user.id);

        res.status(200).json({
            success: true,
            data: {
                curiosity: {
                    id: curiosity.id,
                    userId: curiosity.userId,
                    text: curiosity.text,
                    mood: curiosity.mood,
                    visibility: curiosity.visibility,
                    expansion: curiosity.expansion,
                    createdAt: curiosity.createdAt,
                    updatedAt: curiosity.updatedAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /curiosity/:id/similar
 * Gets similar curiosities based on embedding similarity
 * Requirements: 11.3
 */
export const getSimilarCuriosities = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { id } = req.params;
        const requestingUserId = req.user?.id;
        const limit = parseInt(req.query.limit as string) || 5;

        const similarCuriosities = await curiosityService.getSimilarCuriosities(
            id,
            requestingUserId,
            limit
        );

        res.status(200).json({
            success: true,
            data: {
                curiosities: similarCuriosities.map(c => ({
                    id: c.id,
                    userId: c.userId,
                    text: c.text,
                    mood: c.mood,
                    visibility: c.visibility,
                    expansion: c.expansion,
                    createdAt: c.createdAt,
                    updatedAt: c.updatedAt
                }))
            }
        });
    } catch (error) {
        next(error);
    }
};
