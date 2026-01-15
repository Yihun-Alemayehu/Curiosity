import { query } from '../database';
import { DatabaseError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface PasswordResetToken {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    used: boolean;
    createdAt: Date;
}

export interface CreateResetTokenInput {
    userId: string;
    token: string;
    expiresAt: Date;
}

function mapRowToToken(row: any): PasswordResetToken {
    return {
        id: row.id,
        userId: row.user_id,
        token: row.token,
        expiresAt: new Date(row.expires_at),
        used: row.used,
        createdAt: new Date(row.created_at)
    };
}

export const passwordResetRepository = {
    /**
     * Creates a new password reset token
     */
    async create(input: CreateResetTokenInput): Promise<PasswordResetToken> {
        try {
            // Invalidate any existing tokens for this user
            await query(
                'UPDATE password_reset_tokens SET used = true WHERE user_id = $1 AND used = false',
                [input.userId]
            );

            const result = await query(
                `INSERT INTO password_reset_tokens (user_id, token, expires_at)
                 VALUES ($1, $2, $3)
                 RETURNING *`,
                [input.userId, input.token, input.expiresAt]
            );
            return mapRowToToken(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to create password reset token', { error: error.message });
            throw new DatabaseError('Failed to create password reset token');
        }
    },

    /**
     * Finds a valid (not expired, not used) token
     */
    async findValidToken(token: string): Promise<PasswordResetToken | null> {
        try {
            const result = await query(
                `SELECT * FROM password_reset_tokens 
                 WHERE token = $1 
                   AND used = false 
                   AND expires_at > NOW()`,
                [token]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToToken(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find password reset token', { error: error.message });
            throw new DatabaseError('Failed to find password reset token');
        }
    },

    /**
     * Marks a token as used
     */
    async markAsUsed(token: string): Promise<void> {
        try {
            await query(
                'UPDATE password_reset_tokens SET used = true WHERE token = $1',
                [token]
            );
        } catch (error: any) {
            logger.error('Failed to mark token as used', { error: error.message });
            throw new DatabaseError('Failed to update password reset token');
        }
    },

    /**
     * Deletes expired tokens (cleanup)
     */
    async deleteExpired(): Promise<number> {
        try {
            const result = await query(
                'DELETE FROM password_reset_tokens WHERE expires_at < NOW()'
            );
            return result.rowCount ?? 0;
        } catch (error: any) {
            logger.error('Failed to delete expired tokens', { error: error.message });
            throw new DatabaseError('Failed to delete expired tokens');
        }
    }
};
