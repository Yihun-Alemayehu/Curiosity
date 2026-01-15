import { Curiosity, WeeklyInsight, TopicCluster, Pagination, PaginatedResult } from '../models';
import { insightRepository } from '../repositories/insightRepository';
import { curiosityRepository } from '../repositories/curiosityRepository';
import { userRepository } from '../repositories/userRepository';
import { aiService } from './aiService';
import { NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

// Constants
const MIN_CURIOSITIES_FOR_CLUSTERING = 3;
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

/**
 * Gets the start of the week (Monday) for a given date
 */
function getWeekStart(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
}

/**
 * Gets the end of the week (Sunday) for a given date
 */
function getWeekEnd(date: Date): Date {
    const weekStart = getWeekStart(date);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    return weekEnd;
}

/**
 * Normalizes pagination parameters
 */
function normalizePagination(pagination?: Partial<Pagination>): Pagination {
    const page = Math.max(1, pagination?.page || 1);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, pagination?.limit || DEFAULT_PAGE_SIZE));
    return { page, limit };
}

export const insightService = {
    /**
     * Clusters user's curiosities into topics using AI
     * Requirements: 7.2
     */
    async clusterTopics(curiosities: Curiosity[]): Promise<TopicCluster[]> {
        if (!curiosities || curiosities.length < MIN_CURIOSITIES_FOR_CLUSTERING) {
            // Not enough curiosities for meaningful clustering
            if (curiosities.length > 0) {
                return [{
                    name: 'Your Curiosities',
                    curiosityIds: curiosities.map(c => c.id),
                    summary: 'Your recent explorations'
                }];
            }
            return [];
        }

        return aiService.clusterTopics(curiosities);
    },

    /**
     * Generates weekly insights for a user
     * Requirements: 7.1, 7.2, 7.5
     */
    async generateWeeklyInsights(userId: string): Promise<WeeklyInsight> {
        // Verify user exists
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        const now = new Date();
        const weekStart = getWeekStart(now);
        const weekEnd = getWeekEnd(now);

        // Get user's curiosities for this week
        const curiositiesResult = await curiosityRepository.findByUserId(userId, { page: 1, limit: 100 });

        // Filter to only this week's curiosities
        const weekCuriosities = curiositiesResult.items.filter(c => {
            const createdAt = new Date(c.createdAt);
            return createdAt >= weekStart && createdAt <= weekEnd;
        });

        logger.debug('Generating weekly insights', {
            userId,
            weekStart,
            weekEnd,
            curiosityCount: weekCuriosities.length
        });

        // Generate insights using AI service
        const insight = await aiService.generateWeeklyInsights(userId, weekCuriosities);

        // Store the insight
        const savedInsight = await insightRepository.upsert({
            userId,
            weekStart,
            weekEnd,
            topicClusters: insight.topicClusters,
            observations: insight.observations,
            curiosityCount: insight.curiosityCount
        });

        logger.info('Weekly insights generated and saved', {
            userId,
            insightId: savedInsight.id,
            curiosityCount: savedInsight.curiosityCount,
            clusterCount: savedInsight.topicClusters.length
        });

        return savedInsight;
    },

    /**
     * Gets the current week's insights for a user
     * Generates new insights if none exist
     * Requirements: 7.3
     */
    async getCurrentWeekInsights(userId: string): Promise<WeeklyInsight> {
        // Verify user exists
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        // Check if we already have insights for this week
        const existingInsight = await insightRepository.findCurrentWeek(userId);

        if (existingInsight) {
            logger.debug('Returning existing weekly insight', {
                userId,
                insightId: existingInsight.id
            });
            return existingInsight;
        }

        // Generate new insights
        return this.generateWeeklyInsights(userId);
    },

    /**
     * Gets historical insights for a user
     * Requirements: 7.5
     */
    async getInsightsHistory(
        userId: string,
        pagination?: Partial<Pagination>
    ): Promise<PaginatedResult<WeeklyInsight>> {
        // Verify user exists
        const user = await userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User');
        }

        const normalizedPagination = normalizePagination(pagination);
        return insightRepository.findByUserId(userId, normalizedPagination);
    },

    /**
     * Refreshes insights for the current week
     * Forces regeneration even if insights already exist
     * Requirements: 7.1
     */
    async refreshWeeklyInsights(userId: string): Promise<WeeklyInsight> {
        return this.generateWeeklyInsights(userId);
    }
};
