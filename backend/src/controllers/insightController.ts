import { Request, Response, NextFunction } from 'express';
import { insightService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * GET /insights/weekly
 * Gets the current week's insights for the authenticated user
 * Requirements: 7.3
 */
export const getWeeklyInsights = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const insight = await insightService.getCurrentWeekInsights(user.id);

        res.status(200).json({
            success: true,
            data: {
                insight: {
                    id: insight.id,
                    userId: insight.userId,
                    weekStart: insight.weekStart,
                    weekEnd: insight.weekEnd,
                    topicClusters: insight.topicClusters,
                    observations: insight.observations,
                    curiosityCount: insight.curiosityCount,
                    createdAt: insight.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /insights/history
 * Gets historical insights for the authenticated user
 * Requirements: 7.5
 */
export const getInsightsHistory = async (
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
        const limit = parseInt(req.query.limit as string) || 10;

        const result = await insightService.getInsightsHistory(user.id, { page, limit });

        res.status(200).json({
            success: true,
            data: {
                insights: result.items.map(insight => ({
                    id: insight.id,
                    userId: insight.userId,
                    weekStart: insight.weekStart,
                    weekEnd: insight.weekEnd,
                    topicClusters: insight.topicClusters,
                    observations: insight.observations,
                    curiosityCount: insight.curiosityCount,
                    createdAt: insight.createdAt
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
 * POST /insights/refresh
 * Forces regeneration of current week's insights
 * Requirements: 7.1
 */
export const refreshInsights = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const user = req.user;
        if (!user) {
            throw new AuthenticationError('Authentication required');
        }

        const insight = await insightService.refreshWeeklyInsights(user.id);

        res.status(200).json({
            success: true,
            data: {
                insight: {
                    id: insight.id,
                    userId: insight.userId,
                    weekStart: insight.weekStart,
                    weekEnd: insight.weekEnd,
                    topicClusters: insight.topicClusters,
                    observations: insight.observations,
                    curiosityCount: insight.curiosityCount,
                    createdAt: insight.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};
