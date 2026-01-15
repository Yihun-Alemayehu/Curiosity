import { query, getClient } from '../database';
import { Question, Pagination, PaginatedResult } from '../models';
import { DatabaseError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface CreateQuestionInput {
    curiosityId: string;
    authorId: string;
    text: string;
}

function mapRowToQuestion(row: any): Question {
    return {
        id: row.id,
        curiosityId: row.curiosity_id,
        authorId: row.author_id,
        text: row.text,
        response: row.response || undefined,
        hidden: row.hidden,
        createdAt: new Date(row.created_at)
    };
}

export const questionRepository = {
    /**
     * Creates a new question
     * Requirements: 8.1, 8.2
     */
    async create(input: CreateQuestionInput): Promise<Question> {
        try {
            const result = await query(
                `INSERT INTO questions (curiosity_id, author_id, text)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [input.curiosityId, input.authorId, input.text]
            );
            return mapRowToQuestion(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to create question', { error: error.message });
            throw new DatabaseError('Failed to create question');
        }
    },

    /**
     * Finds a question by ID
     */
    async findById(id: string): Promise<Question | null> {
        try {
            const result = await query(
                'SELECT * FROM questions WHERE id = $1',
                [id]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToQuestion(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find question by id', { error: error.message, id });
            throw new DatabaseError('Failed to find question');
        }
    },

    /**
     * Gets questions for a curiosity with pagination
     * Requirements: 8.3
     */
    async findByCuriosityId(
        curiosityId: string,
        pagination: Pagination,
        includeHidden: boolean = false
    ): Promise<PaginatedResult<Question>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;
            const hiddenCondition = includeHidden ? '' : 'AND hidden = false';

            // Get total count
            const countResult = await query(
                `SELECT COUNT(*) FROM questions 
                 WHERE curiosity_id = $1 ${hiddenCondition}`,
                [curiosityId]
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results
            const result = await query(
                `SELECT * FROM questions 
                 WHERE curiosity_id = $1 ${hiddenCondition}
                 ORDER BY created_at DESC 
                 LIMIT $2 OFFSET $3`,
                [curiosityId, pagination.limit, offset]
            );

            const items = result.rows.map(mapRowToQuestion);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find questions by curiosity', {
                error: error.message,
                curiosityId
            });
            throw new DatabaseError('Failed to find questions');
        }
    },

    /**
     * Updates a question's response
     * Requirements: 8.5
     */
    async updateResponse(id: string, response: string): Promise<Question> {
        try {
            const result = await query(
                `UPDATE questions SET response = $1 WHERE id = $2 RETURNING *`,
                [response, id]
            );

            if (result.rows.length === 0) {
                throw new NotFoundError('Question');
            }

            return mapRowToQuestion(result.rows[0]);
        } catch (error: any) {
            if (error instanceof NotFoundError) throw error;
            logger.error('Failed to update question response', { error: error.message, id });
            throw new DatabaseError('Failed to update question');
        }
    },

    /**
     * Hides a question
     * Requirements: 8.5
     */
    async hide(id: string): Promise<Question> {
        try {
            const result = await query(
                `UPDATE questions SET hidden = true WHERE id = $1 RETURNING *`,
                [id]
            );

            if (result.rows.length === 0) {
                throw new NotFoundError('Question');
            }

            return mapRowToQuestion(result.rows[0]);
        } catch (error: any) {
            if (error instanceof NotFoundError) throw error;
            logger.error('Failed to hide question', { error: error.message, id });
            throw new DatabaseError('Failed to hide question');
        }
    },

    /**
     * Gets the owner (curiosity author) of a question
     * Used for authorization checks
     */
    async getCuriosityOwnerId(questionId: string): Promise<string | null> {
        try {
            const result = await query(
                `SELECT c.user_id FROM questions q
                 JOIN curiosities c ON q.curiosity_id = c.id
                 WHERE q.id = $1`,
                [questionId]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return result.rows[0].user_id;
        } catch (error: any) {
            logger.error('Failed to get curiosity owner', { error: error.message, questionId });
            throw new DatabaseError('Failed to get curiosity owner');
        }
    },

    /**
     * Gets questions authored by a user with pagination
     * Used for data export
     * Requirements: 9.4
     */
    async findByAuthorId(
        authorId: string,
        pagination: Pagination
    ): Promise<PaginatedResult<Question>> {
        try {
            const offset = (pagination.page - 1) * pagination.limit;

            // Get total count
            const countResult = await query(
                'SELECT COUNT(*) FROM questions WHERE author_id = $1',
                [authorId]
            );
            const total = parseInt(countResult.rows[0].count, 10);

            // Get paginated results
            const result = await query(
                `SELECT * FROM questions 
                 WHERE author_id = $1 
                 ORDER BY created_at DESC 
                 LIMIT $2 OFFSET $3`,
                [authorId, pagination.limit, offset]
            );

            const items = result.rows.map(mapRowToQuestion);

            return {
                items,
                total,
                page: pagination.page,
                limit: pagination.limit,
                hasMore: offset + items.length < total
            };
        } catch (error: any) {
            logger.error('Failed to find questions by author', {
                error: error.message,
                authorId
            });
            throw new DatabaseError('Failed to find questions');
        }
    }
};
