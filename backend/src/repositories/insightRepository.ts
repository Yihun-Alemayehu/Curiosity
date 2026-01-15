import { query, getClient } from '../database';
import { WeeklyInsight, TopicCluster, Pagination, PaginatedResult } from '../models';
import { DatabaseError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface CreateInsightInput {
    userId: string;
    weekStart: Date;
    weekEnd: Date;
    topicClusters: TopicCluster[];
    observations: string[];
    curiosityCount: number;
}

function mapRowToInsight(row: any): WeeklyInsight {
    return {
        id: row.id,
        userId: row.user_id,
        weekStart: new Date(row.week_start),
        weekEnd: new Date(row.week_end),
        topicClusters: row.topic_clusters || [],
        observations: row.observations || [],
        curiosityCount: row.curiosity_count,
        createdAt: new Date(row.created_at)
    };
}

export const insightRepository = {
    /**
     * Creates or updates a weekly insight
     * Requirements: 7.5
     */
    async upsert(input: CreateInsightInput): Promise<WeeklyInsight> {
        try {
            const result = await query(
                `INSERT INTO weekly_insights (user_id, week_start, week_end, topic_clusters, observations, curiosity_count)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (user_id, week_start) 
                 DO UPDATE SET 
                    week_end = EXCLUDED.week_end,
                    topic_clusters = EXCLUDED.topic_clusters,
                    observations = EXCLUDED.observations,
                    curiosity_count = EXCLUDED.curiosity_count,
                    created_at = NOW()
                 RETURNING *`,
                [
                    input.userId,
                    input.weekStart,
                    input.weekEnd,
                    JSON.stringify(input.topicClusters),
                    JSON.stringify(input.observations),
                    input.curiosityCount
                ]
            );
            return mapRowToInsight(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to upsert weekly insight', { error: error.message });
            throw new DatabaseError('Failed to save weekly insight');
        }
    },

    /**
     * Finds the current week's insight for a user
     * Requirements: 7.3
     */
    async findCurrentWeek(userId: string): Promise<WeeklyInsight | null> {
        try {
            const now = new Date();
            const weekStart = getWeekStart(now);

            const result = await query(
                `SELECT * FROM weekly_insights 
                 WHERE user_id = $1 AND week_start = $2`,
                [userId, weekStart]
            );

            if (result.rows.length === 0) {
                return null;
            }

            return mapRowToInsight(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find current week insight', { error: error.message, userId });
            throw new DatabaseError('Failed to find weekly insight');
        }
    },

    /**
     * Finds insight by ID
     */
    async findById(id: string): Promise<WeeklyInsight | null> {
        try {
            const result = await query(
                'SELECT * FROM weekly_insights WHERE id = $1',
                [id]
            );

            if (result.rows.length === 0) {
                return null;
            }

            return mapRowToInsight(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find insight by id', { error: error.message, id });
            throw new DatabaseError('Failed to find weekly insight');
        }
    },

    /**
     * Gets historical insights for a user with pagination
     * Requirements: 7.5
     */
    async findByUserId(userId: string, pagination: Pagination): Promise<PaginatedResult<WeeklyInsight>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;

            // Get total count
            const countResult = await query(
                'SELECT COUNT(*) FROM weekly_insights WHERE user_id = $1',
                [userId]
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results ordered by week_start descending
            const result = await query(
                `SELECT * FROM weekly_insights 
                 WHERE user_id = $1 
                 ORDER BY week_start DESC 
                 LIMIT $2 OFFSET $3`,
                [userId, pagination.limit, offset]
            );

            const items = result.rows.map(mapRowToInsight);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find insights by user', { error: error.message, userId });
            throw new DatabaseError('Failed to find weekly insights');
        }
    },

    /**
     * Deletes all insights for a user (used in account deletion)
     */
    async deleteByUserId(userId: string): Promise<void> {
        try {
            await query(
                'DELETE FROM weekly_insights WHERE user_id = $1',
                [userId]
            );
        } catch (error: any) {
            logger.error('Failed to delete user insights', { error: error.message, userId });
            throw new DatabaseError('Failed to delete weekly insights');
        }
    }
};

/**
 * Gets the start of the week (Monday) for a given date
 */
function getWeekStart(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    d.setDate(diff);
    d.setHours(0, 0, 0, 0);
    return d;
}
