import { query, getClient } from '../database';
import { User, PrivacySettings, Visibility } from '../models';
import { DatabaseError, NotFoundError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface CreateUserInput {
    email?: string;
    passwordHash?: string;
    isAnonymous: boolean;
    anonymousId?: string;
    displayName?: string;
}

export interface UpdateUserInput {
    email?: string;
    passwordHash?: string;
    isAnonymous?: boolean;
    anonymousId?: string;
    displayName?: string;
    privacySettings?: PrivacySettings;
}

const defaultPrivacySettings: PrivacySettings = {
    defaultVisibility: Visibility.PUBLIC,
    showInPublicFeed: true,
    allowQuestions: true
};

function mapRowToUser(row: any): User {
    return {
        id: row.id,
        email: row.email || undefined,
        isAnonymous: row.is_anonymous,
        anonymousId: row.anonymous_id || undefined,
        displayName: row.display_name || undefined,
        privacySettings: row.privacy_settings || defaultPrivacySettings,
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
    };
}

export const userRepository = {
    async create(input: CreateUserInput): Promise<User> {
        try {
            const result = await query(
                `INSERT INTO users (email, password_hash, is_anonymous, anonymous_id, display_name, privacy_settings)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [
                    input.email || null,
                    input.passwordHash || null,
                    input.isAnonymous,
                    input.anonymousId || null,
                    input.displayName || null,
                    JSON.stringify(defaultPrivacySettings)
                ]
            );
            return mapRowToUser(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to create user', { error: error.message });
            if (error.code === '23505') {
                throw new DatabaseError('User with this email or anonymous ID already exists');
            }
            throw new DatabaseError('Failed to create user');
        }
    },

    async findById(id: string): Promise<User | null> {
        try {
            const result = await query(
                'SELECT * FROM users WHERE id = $1',
                [id]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToUser(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find user by id', { error: error.message, id });
            throw new DatabaseError('Failed to find user');
        }
    },

    async findByEmail(email: string): Promise<User | null> {
        try {
            const result = await query(
                'SELECT * FROM users WHERE email = $1',
                [email]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToUser(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find user by email', { error: error.message });
            throw new DatabaseError('Failed to find user');
        }
    },

    async findByAnonymousId(anonymousId: string): Promise<User | null> {
        try {
            const result = await query(
                'SELECT * FROM users WHERE anonymous_id = $1',
                [anonymousId]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return mapRowToUser(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to find user by anonymous id', { error: error.message });
            throw new DatabaseError('Failed to find user');
        }
    },

    async getPasswordHash(userId: string): Promise<string | null> {
        try {
            const result = await query(
                'SELECT password_hash FROM users WHERE id = $1',
                [userId]
            );
            if (result.rows.length === 0) {
                return null;
            }
            return result.rows[0].password_hash;
        } catch (error: any) {
            logger.error('Failed to get password hash', { error: error.message });
            throw new DatabaseError('Failed to get password hash');
        }
    },

    async getPasswordHashByEmail(email: string): Promise<{ userId: string; passwordHash: string } | null> {
        try {
            const result = await query(
                'SELECT id, password_hash FROM users WHERE email = $1',
                [email]
            );
            if (result.rows.length === 0 || !result.rows[0].password_hash) {
                return null;
            }
            return {
                userId: result.rows[0].id,
                passwordHash: result.rows[0].password_hash
            };
        } catch (error: any) {
            logger.error('Failed to get password hash by email', { error: error.message });
            throw new DatabaseError('Failed to get password hash');
        }
    },

    async update(id: string, input: UpdateUserInput): Promise<User> {
        const client = await getClient();
        try {
            const updates: string[] = [];
            const values: any[] = [];
            let paramIndex = 1;

            if (input.email !== undefined) {
                updates.push(`email = $${paramIndex++}`);
                values.push(input.email);
            }
            if (input.passwordHash !== undefined) {
                updates.push(`password_hash = $${paramIndex++}`);
                values.push(input.passwordHash);
            }
            if (input.isAnonymous !== undefined) {
                updates.push(`is_anonymous = $${paramIndex++}`);
                values.push(input.isAnonymous);
            }
            if (input.anonymousId !== undefined) {
                updates.push(`anonymous_id = $${paramIndex++}`);
                values.push(input.anonymousId);
            }
            if (input.displayName !== undefined) {
                updates.push(`display_name = $${paramIndex++}`);
                values.push(input.displayName);
            }
            if (input.privacySettings !== undefined) {
                updates.push(`privacy_settings = $${paramIndex++}`);
                values.push(JSON.stringify(input.privacySettings));
            }

            if (updates.length === 0) {
                const user = await this.findById(id);
                if (!user) throw new NotFoundError('User');
                return user;
            }

            values.push(id);
            const result = await client.query(
                `UPDATE users SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
                values
            );

            if (result.rows.length === 0) {
                throw new NotFoundError('User');
            }

            return mapRowToUser(result.rows[0]);
        } catch (error: any) {
            logger.error('Failed to update user', { error: error.message, id });
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to update user');
        } finally {
            client.release();
        }
    },

    async delete(id: string): Promise<void> {
        try {
            const result = await query(
                'DELETE FROM users WHERE id = $1',
                [id]
            );
            if (result.rowCount === 0) {
                throw new NotFoundError('User');
            }
        } catch (error: any) {
            logger.error('Failed to delete user', { error: error.message, id });
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to delete user');
        }
    }
};
