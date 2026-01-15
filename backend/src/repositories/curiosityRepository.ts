import { query, getClient } from '../database';
import { Curiosity, Mood, Visibility, Pagination, PaginatedResult, Expansion } from '../models';
import { DatabaseError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface CreateCuriosityInput {
    userId: string;
    text: string;
    mood: Mood;
    visibility: Visibility;
    embedding?: number[];
}

export interface UpdateCuriosityInput {
    text?: string;
    mood?: Mood;
    visibility?: Visibility;
    embedding?: number[];
    expansionDeeperQuestions?: string[];
    expansionRelatedTopics?: string[];
    expansionContrastingPerspectives?: string[];
    expansionReflectionPrompts?: string[];
    expansionGeneratedAt?: Date;
}

export interface CuriosityFilter {
    userId?: string;
    visibility?: Visibility;
    mood?: Mood;
}

function mapRowToCuriosity(row: any): Curiosity {
    const curiosity: Curiosity = {
        id: row.id,
        userId: row.user_id,
        text: row.text,
        mood: row.mood as Mood,
        visibility: row.visibility as Visibility,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
    };

    // Handle embedding if present
    if (row.embedding) {
        // pgvector returns embedding as string like '[0.1,0.2,...]'
        if (typeof row.embedding === 'string') {
            curiosity.embedding = JSON.parse(row.embedding.replace(/^\[/, '[').replace(/\]$/, ']'));
        } else {
            curiosity.embedding = row.embedding;
        }
    }

    // Handle structured expansion if present
    if (row.expansion_generated_at) {
        curiosity.expansion = {
            deeperQuestions: row.expansion_deeper_questions || [],
            relatedTopics: row.expansion_related_topics || [],
            contrastingPerspectives: row.expansion_contrasting_perspectives || [],
            reflectionPrompts: row.expansion_reflection_prompts || [],
            generatedAt: new Date(row.expansion_generated_at)
        };
    }

    return curiosity;
}

export const curiosityRepository = {
    /**
     * Creates a new curiosity
     * Requirements: 3.1, 10.1
     */
    async create(input: CreateCuriosityInput): Promise<Curiosity> {
        try {
            const embeddingValue = input.embedding
                ? `[${input.embedding.join(',')}]`
                : null;

            const result = await query(
                `INSERT INTO curiosities (user_id, text, mood, visibility, embedding)
                 VALUES ($1, $2, $3, $4, $5::vector)
                 RETURNING *`,
                [
                    input.userId,
                    input.text,
                    input.mood,
                    input.visibility,
                    embeddingValue
                ]
            );
            return mapRowToCuriosity(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to create curiosity', { error: error.message });
            throw new DatabaseError('Failed to create curiosity');
        }
    },

    /**
     * Finds a curiosity by ID
     * Requirements: 10.1
     */
    async findById(id: string): Promise<Curiosity | null> {
        try {
            const result = await query(
                'SELECT * FROM curiosities WHERE id = $1',
                [id]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToCuriosity(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find curiosity by id', { error: error.message, id });
            throw new DatabaseError('Failed to find curiosity');
        }
    },

    /**
     * Updates a curiosity
     * Requirements: 6.3, 10.1
     */
    async update(id: string, input: UpdateCuriosityInput): Promise<Curiosity> {
        const client = await getClient();
        try {
            const updates: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            if (input.text !== undefined) {
                updates.push(`text = $${paramIndex++}`);
                values.push(input.text);
            }
            if (input.mood !== undefined) {
                updates.push(`mood = $${paramIndex++}`);
                values.push(input.mood);
            }
            if (input.visibility !== undefined) {
                updates.push(`visibility = $${paramIndex++}`);
                values.push(input.visibility);
            }
            if (input.embedding !== undefined) {
                updates.push(`embedding = $${paramIndex++}::vector`);
                values.push(`[${input.embedding.join(',')}]`);
            }
            if (input.expansionDeeperQuestions !== undefined) {
                updates.push(`expansion_deeper_questions = $${paramIndex++}`);
                values.push(JSON.stringify(input.expansionDeeperQuestions));
            }
            if (input.expansionRelatedTopics !== undefined) {
                updates.push(`expansion_related_topics = $${paramIndex++}`);
                values.push(JSON.stringify(input.expansionRelatedTopics));
            }
            if (input.expansionContrastingPerspectives !== undefined) {
                updates.push(`expansion_contrasting_perspectives = $${paramIndex++}`);
                values.push(JSON.stringify(input.expansionContrastingPerspectives));
            }
            if (input.expansionReflectionPrompts !== undefined) {
                updates.push(`expansion_reflection_prompts = $${paramIndex++}`);
                values.push(JSON.stringify(input.expansionReflectionPrompts));
            }
            if (input.expansionGeneratedAt !== undefined) {
                updates.push(`expansion_generated_at = $${paramIndex++}`);
                values.push(input.expansionGeneratedAt);
            }

            if (updates.length === 0) {
                const curiosity = await this.findById(id);
                if (!curiosity) throw new NotFoundError('Curiosity');
                return curiosity;
            }

            values.push(id);
            const result = await client.query(
                `UPDATE curiosities SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
                values
            );

            if (result.rows.length === 0) {
                throw new NotFoundError('Curiosity');
            }

            return mapRowToCuriosity(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to update curiosity', { error: error.message, id });
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to update curiosity');
        } finally {
            client.release();
        }
    },

    /**
     * Deletes a curiosity
     * Requirements: 6.4, 10.1
     */
    async delete(id: string): Promise<void> {
        try {
            const result = await query(
                'DELETE FROM curiosities WHERE id = $1',
                [id]
            );
            if (result.rowCount === 0) {
                throw new NotFoundError('Curiosity');
            }
        } catch (error: any) {
            logger.error('Failed to delete curiosity', { error: error.message, id });
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to delete curiosity');
        }
    },

    /**
     * Gets curiosities for a user with pagination (timeline)
     * Requirements: 6.1, 10.4
     */
    async findByUserId(userId: string, pagination: Pagination): Promise<PaginatedResult<Curiosity>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;

            // Get total count
            const countResult = await query(
                'SELECT COUNT(*) FROM curiosities WHERE user_id = $1',
                [userId]
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results
            const result = await query(
                `SELECT * FROM curiosities 
                 WHERE user_id = $1 
                 ORDER BY created_at DESC 
                 LIMIT $2 OFFSET $3`,
                [userId, pagination.limit, offset]
            );

            const items = result.rows.map(mapRowToCuriosity);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find curiosities by user', { error: error.message, userId });
            throw new DatabaseError('Failed to find curiosities');
        }
    },

    /**
     * Gets public curiosities with pagination (feed)
     * Requirements: 4.1, 10.4
     */
    async findPublic(pagination: Pagination): Promise<PaginatedResult<Curiosity>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;

            // Get total count of public curiosities
            const countResult = await query(
                `SELECT COUNT(*) FROM curiosities WHERE visibility = $1`,
                [Visibility.PUBLIC]
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results sorted by recency
            const result = await query(
                `SELECT * FROM curiosities 
                 WHERE visibility = $1 
                 ORDER BY created_at DESC 
                 LIMIT $2 OFFSET $3`,
                [Visibility.PUBLIC, pagination.limit, offset]
            );

            const items = result.rows.map(mapRowToCuriosity);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find public curiosities', { error: error.message });
            throw new DatabaseError('Failed to find public curiosities');
        }
    },

    /**
     * Gets curiosities with filters and pagination
     * Requirements: 10.4
     */
    async findWithFilters(
        filter: CuriosityFilter,
        pagination: Pagination
    ): Promise<PaginatedResult<Curiosity>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;
            const conditions: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            if (filter.userId) {
                conditions.push(`user_id = $${paramIndex++}`);
                values.push(filter.userId);
            }
            if (filter.visibility) {
                conditions.push(`visibility = $${paramIndex++}`);
                values.push(filter.visibility);
            }
            if (filter.mood) {
                conditions.push(`mood = $${paramIndex++}`);
                values.push(filter.mood);
            }

            const whereClause = conditions.length > 0
                ? `WHERE ${conditions.join(' AND ')}`
                : '';

            // Get total count
            const countResult = await query(
                `SELECT COUNT(*) FROM curiosities ${whereClause}`,
                values
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results
            const paginationValues = [...values, pagination.limit, offset];
            const result = await query(
                `SELECT * FROM curiosities 
                 ${whereClause} 
                 ORDER BY created_at DESC 
                 LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
                paginationValues
            );

            const items = result.rows.map(mapRowToCuriosity);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find curiosities with filters', { error: error.message });
            throw new DatabaseError('Failed to find curiosities');
        }
    },

    /**
     * Checks if a user owns a curiosity
     * Requirements: 3.4
     */
    async isOwner(curiosityId: string, userId: string): Promise<boolean> {
        try {
            const result = await query(
                'SELECT 1 FROM curiosities WHERE id = $1 AND user_id = $2',
                [curiosityId, userId]
            );
            return result.rows.length > 0;
        } catch (error: any) {
            logger.error('Failed to check curiosity ownership', { error: error.message });
            throw new DatabaseError('Failed to check ownership');
        }
    },

    /**
     * Finds similar curiosities using vector similarity (cosine distance)
     * Requirements: 11.3
     */
    async findSimilar(
        curiosityId: string,
        limit: number = 5,
        excludePrivate: boolean = true
    ): Promise<Curiosity[]> {
        try {
            // First get the embedding of the source curiosity
            const sourceResult = await query(
                'SELECT embedding FROM curiosities WHERE id = $1',
                [curiosityId]
            );

            if (sourceResult.rows.length === 0) {
                throw new NotFoundError('Curiosity');
            }

            const sourceEmbedding = sourceResult.rows[0].embedding;

            if (!sourceEmbedding) {
                logger.warn('Source curiosity has no embedding', { curiosityId });
                return [];
            }

            // Find similar curiosities using cosine distance
            // Lower distance = more similar
            const visibilityCondition = excludePrivate
                ? `AND visibility = '${Visibility.PUBLIC}'`
                : '';

            const result = await query(
                `SELECT *, embedding <=> $1::vector AS distance
                 FROM curiosities
                 WHERE id != $2
                   AND embedding IS NOT NULL
                   ${visibilityCondition}
                 ORDER BY distance ASC
                 LIMIT $3`,
                [sourceEmbedding, curiosityId, limit]
            );

            return result.rows.map(mapRowToCuriosity);
        } catch (error: any) {
            if (error instanceof NotFoundError) throw error;
            logger.error('Failed to find similar curiosities', {
                error: error.message,
                curiosityId
            });
            throw new DatabaseError('Failed to find similar curiosities');
        }
    },

    /**
     * Finds curiosities similar to a given embedding vector
     * Used for personalized feed based on user's interest profile
     * Requirements: 11.4
     */
    async findByEmbeddingSimilarity(
        embedding: number[],
        pagination: Pagination,
        excludeUserId?: string
    ): Promise<PaginatedResult<Curiosity>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;
            const embeddingStr = `[${embedding.join(',')}]`;

            // Build exclusion condition
            const userExclusion = excludeUserId
                ? 'AND user_id != $4'
                : '';

            // Get total count of public curiosities with embeddings
            const countParams = excludeUserId
                ? [Visibility.PUBLIC, excludeUserId]
                : [Visibility.PUBLIC];

            const countResult = await query(
                `SELECT COUNT(*) FROM curiosities 
                 WHERE visibility = $1 
                   AND embedding IS NOT NULL
                   ${excludeUserId ? 'AND user_id != $2' : ''}`,
                countParams
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results ordered by similarity
            const queryParams = excludeUserId
                ? [embeddingStr, Visibility.PUBLIC, pagination.limit, excludeUserId, offset]
                : [embeddingStr, Visibility.PUBLIC, pagination.limit, offset];

            const result = await query(
                `SELECT *, embedding <=> $1::vector AS distance
                 FROM curiosities
                 WHERE visibility = $2
                   AND embedding IS NOT NULL
                   ${excludeUserId ? 'AND user_id != $4' : ''}
                 ORDER BY distance ASC
                 LIMIT $3 OFFSET ${excludeUserId ? '$5' : '$4'}`,
                queryParams
            );

            const items = result.rows.map(mapRowToCuriosity);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find curiosities by embedding similarity', {
                error: error.message
            });
            throw new DatabaseError('Failed to find similar curiosities');
        }
    },

    /**
     * Gets user's curiosity embeddings for building interest profile
     * Requirements: 11.4
     */
    async getUserEmbeddings(userId: string, limit: number = 50): Promise<number[][]> {
        try {
            const result = await query(
                `SELECT embedding FROM curiosities 
                 WHERE user_id = $1 
                   AND embedding IS NOT NULL
                 ORDER BY created_at DESC
                 LIMIT $2`,
                [userId, limit]
            );

            return result.rows
                .map(row => {
                    if (typeof row.embedding === 'string') {
                        return JSON.parse(row.embedding);
                    }
                    return row.embedding;
                })
                .filter(emb => emb && emb.length > 0);
        } catch (error: any) {
            logger.error('Failed to get user embeddings', {
                error: error.message,
                userId
            });
            throw new DatabaseError('Failed to get user embeddings');
        }
    }
};
