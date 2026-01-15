import { query } from '../database';
import { Session } from '../models';
import { DatabaseError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface CreateSessionInput {
    userId: string;
    token: string;
    expiresAt: Date;
}

function mapRowToSession(row: any): Session {
    return {
        id: row.id,
        userId: row.user_id,
        token: row.token,
        expiresAt: new Date(row.expires_at),
        createdAt: new Date(row.created_at)
    };
}

export const sessionRepository = {
    async create(input: CreateSessionInput): Promise<Session> {
        try {
            const result = await query(
                `INSERT INTO sessions (user_id, token, expires_at)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [input.userId, input.token, input.expiresAt]
            );
            return mapRowToSession(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to create session', { error: error.message });
            throw new DatabaseError('Failed to create session');
        }
    },

    async findByToken(token: string): Promise<Session | null> {
        try {
            const result = await query(
                'SELECT * FROM sessions WHERE token = $1',
                [token]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToSession(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find session by token', { error: error.message });
            throw new DatabaseError('Failed to find session');
        }
    },

    async findValidByToken(token: string): Promise<Session | null> {
        try {
            const result = await query(
                'SELECT * FROM sessions WHERE token = $1 AND expires_at > NOW()',
                [token]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToSession(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find valid session', { error: error.message });
            throw new DatabaseError('Failed to find session');
        }
    },

    async findByUserId(userId: string): Promise<Session[]> {
        try {
            const result = await query(
                'SELECT * FROM sessions WHERE user_id = $1 ORDER BY created_at DESC',
                [userId]
            );
            return result.rows.map(mapRowToSession);
        } catch (error: any) {
            logger.error('Failed to find sessions by user id', { error: error.message });
            throw new DatabaseError('Failed to find sessions');
        }
    },

    async deleteByToken(token: string): Promise<boolean> {
        try {
            const result = await query(
                'DELETE FROM sessions WHERE token = $1',
                [token]
            );
            return (result.rowCount ?? 0) > 0;
        } catch (error: any) {
            logger.error('Failed to delete session', { error: error.message });
            throw new DatabaseError('Failed to delete session');
        }
    },

    async deleteByUserId(userId: string): Promise<void> {
        try {
            await query(
                'DELETE FROM sessions WHERE user_id = $1',
                [userId]
            );
        } catch (error: any) {
            logger.error('Failed to delete user sessions', { error: error.message });
            throw new DatabaseError('Failed to delete sessions');
        }
    },

    async deleteExpired(): Promise<number> {
        try {
            const result = await query(
                'DELETE FROM sessions WHERE expires_at < NOW()'
            );
            return result.rowCount ?? 0;
        } catch (error: any) {
            logger.error('Failed to delete expired sessions', { error: error.message });
            throw new DatabaseError('Failed to delete expired sessions');
        }
    },

    async updateUserId(oldUserId: string, newUserId: string): Promise<void> {
        try {
            await query(
                'UPDATE sessions SET user_id = $1 WHERE user_id = $2',
                [newUserId, oldUserId]
            );
        } catch (error: any) {
            logger.error('Failed to update session user id', { error: error.message });
            throw new DatabaseError('Failed to update sessions');
        }
    }
};
