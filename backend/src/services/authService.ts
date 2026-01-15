import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { User, Session, AnonymousSession } from '../models';
import { userRepository } from '../repositories/userRepository';
import { sessionRepository } from '../repositories/sessionRepository';
import { passwordResetRepository } from '../repositories/passwordResetRepository';
import { emailService } from './emailService';
import { AuthenticationError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

// Session configuration
const SESSION_EXPIRY_DAYS = 30;
const ANONYMOUS_SESSION_EXPIRY_DAYS = 90;
const PASSWORD_RESET_EXPIRY_HOURS = 1;

// Password hashing configuration
const SALT_ROUNDS = 16;
const KEY_LENGTH = 64;
const ITERATIONS = 100000;
const DIGEST = 'sha512';

async function hashPassword(password: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const salt = crypto.randomBytes(SALT_ROUNDS).toString('hex');
        crypto.pbkdf2(password, salt, ITERATIONS, KEY_LENGTH, DIGEST, (err, derivedKey) => {
            if (err) reject(err);
            resolve(`${salt}:${derivedKey.toString('hex')}`);
        });
    });
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
        const [salt, key] = hash.split(':');
        crypto.pbkdf2(password, salt, ITERATIONS, KEY_LENGTH, DIGEST, (err, derivedKey) => {
            if (err) reject(err);
            resolve(key === derivedKey.toString('hex'));
        });
    });
}

function generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
}

function generateAnonymousId(): string {
    return `anon_${uuidv4().replace(/-/g, '')}`;
}

export interface RegisterInput {
    email: string;
    password: string;
    displayName?: string;
}

export interface LoginInput {
    email: string;
    password: string;
}

export const authService = {
    /**
     * Creates an anonymous session for new users
     * Requirements: 1.1 - Create anonymous session with unique identifier
     */
    async createAnonymousSession(): Promise<{ user: User; session: AnonymousSession }> {
        const anonymousId = generateAnonymousId();
        const token = generateToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + ANONYMOUS_SESSION_EXPIRY_DAYS);

        // Create anonymous user
        const user = await userRepository.create({
            isAnonymous: true,
            anonymousId
        });

        // Create session
        const session = await sessionRepository.create({
            userId: user.id,
            token,
            expiresAt
        });

        logger.info('Anonymous session created', { userId: user.id, anonymousId });

        return {
            user,
            session: {
                id: session.id,
                token: session.token,
                createdAt: session.createdAt,
                expiresAt: session.expiresAt
            }
        };
    },

    /**
     * Registers a new user with email and password
     * Requirements: 2.1 - Create registered account
     */
    async register(input: RegisterInput): Promise<{ user: User; session: Session }> {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.email)) {
            throw new ValidationError('Invalid email format', { email: 'Invalid email format' });
        }

        // Validate password strength
        if (input.password.length < 8) {
            throw new ValidationError('Password too short', { password: 'Password must be at least 8 characters' });
        }

        // Check if email already exists
        const existingUser = await userRepository.findByEmail(input.email);
        if (existingUser) {
            throw new ValidationError('Email already registered', { email: 'Email already in use' });
        }

        // Hash password
        const passwordHash = await hashPassword(input.password);

        // Create user
        const user = await userRepository.create({
            email: input.email,
            passwordHash,
            isAnonymous: false,
            displayName: input.displayName
        });

        // Create session
        const token = generateToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

        const session = await sessionRepository.create({
            userId: user.id,
            token,
            expiresAt
        });

        logger.info('User registered', { userId: user.id, email: input.email });

        return { user, session };
    },

    /**
     * Authenticates user with email and password
     * Requirements: 2.2 - Authenticate credentials and return valid session token
     */
    async login(input: LoginInput): Promise<{ user: User; session: Session }> {
        // Find user by email
        const credentials = await userRepository.getPasswordHashByEmail(input.email);
        if (!credentials) {
            // Requirements: 2.4 - Return appropriate error without revealing sensitive info
            throw new AuthenticationError('Invalid email or password');
        }

        // Verify password
        const isValid = await verifyPassword(input.password, credentials.passwordHash);
        if (!isValid) {
            throw new AuthenticationError('Invalid email or password');
        }

        // Get user
        const user = await userRepository.findById(credentials.userId);
        if (!user) {
            throw new AuthenticationError('Invalid email or password');
        }

        // Create new session
        const token = generateToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

        const session = await sessionRepository.create({
            userId: user.id,
            token,
            expiresAt
        });

        logger.info('User logged in', { userId: user.id });

        return { user, session };
    },

    /**
     * Invalidates the current session
     * Requirements: 2.5 - Invalidate current session token
     */
    async logout(sessionToken: string): Promise<void> {
        const deleted = await sessionRepository.deleteByToken(sessionToken);
        if (!deleted) {
            logger.warn('Attempted to logout with invalid token');
        } else {
            logger.info('User logged out');
        }
    },

    /**
     * Validates a session token and returns the associated user
     */
    async validateSession(token: string): Promise<{ user: User; session: Session } | null> {
        const session = await sessionRepository.findValidByToken(token);
        if (!session) {
            return null;
        }

        const user = await userRepository.findById(session.userId);
        if (!user) {
            // Session exists but user doesn't - clean up
            await sessionRepository.deleteByToken(token);
            return null;
        }

        return { user, session };
    },

    /**
     * Requests password reset - sends email with reset link
     * Requirements: 2.3 - Send secure reset link to email
     */
    async resetPassword(email: string): Promise<void> {
        const user = await userRepository.findByEmail(email);

        // Always return success to prevent email enumeration
        if (!user) {
            logger.info('Password reset requested for non-existent email');
            return;
        }

        // Generate secure reset token
        const resetToken = generateToken();
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + PASSWORD_RESET_EXPIRY_HOURS);

        // Store the token
        await passwordResetRepository.create({
            userId: user.id,
            token: resetToken,
            expiresAt
        });

        // Send the email
        const emailSent = await emailService.sendPasswordResetEmail(email, resetToken);

        if (emailSent) {
            logger.info('Password reset email sent', { userId: user.id });
        } else {
            logger.warn('Password reset email could not be sent (SMTP not configured)', { userId: user.id });
        }
    },

    /**
     * Confirms password reset with token and new password
     */
    async confirmPasswordReset(token: string, newPassword: string): Promise<void> {
        // Validate password strength
        if (newPassword.length < 8) {
            throw new ValidationError('Password too short', { password: 'Password must be at least 8 characters' });
        }

        // Find valid token
        const resetToken = await passwordResetRepository.findValidToken(token);
        if (!resetToken) {
            throw new ValidationError('Invalid or expired reset token');
        }

        // Hash new password
        const passwordHash = await hashPassword(newPassword);

        // Update user's password
        await userRepository.update(resetToken.userId, { passwordHash });

        // Mark token as used
        await passwordResetRepository.markAsUsed(token);

        // Invalidate all existing sessions for security
        await sessionRepository.deleteByUserId(resetToken.userId);

        logger.info('Password reset completed', { userId: resetToken.userId });
    },

    /**
     * Deletes user account and all associated data
     */
    async deleteAccount(userId: string): Promise<void> {
        // Delete all sessions first
        await sessionRepository.deleteByUserId(userId);

        // Delete user (cascades to other data)
        await userRepository.delete(userId);

        logger.info('Account deleted', { userId });
    }
};


export interface MigrateInput {
    anonymousUserId: string;
    email: string;
    password: string;
    displayName?: string;
}

export const authMigrationService = {
    /**
     * Migrates an anonymous user to a registered account
     * Requirements: 1.3 - Migrate anonymous user data to new registered account
     */
    async migrateAnonymousToRegistered(input: MigrateInput): Promise<{ user: User; session: Session }> {
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(input.email)) {
            throw new ValidationError('Invalid email format', { email: 'Invalid email format' });
        }

        // Validate password strength
        if (input.password.length < 8) {
            throw new ValidationError('Password too short', { password: 'Password must be at least 8 characters' });
        }

        // Find the anonymous user
        const anonymousUser = await userRepository.findById(input.anonymousUserId);
        if (!anonymousUser) {
            throw new AuthenticationError('Anonymous user not found');
        }

        if (!anonymousUser.isAnonymous) {
            throw new ValidationError('User is already registered');
        }

        // Check if email already exists
        const existingUser = await userRepository.findByEmail(input.email);
        if (existingUser) {
            throw new ValidationError('Email already registered', { email: 'Email already in use' });
        }

        // Hash password
        const passwordHash = await hashPassword(input.password);

        // Update the anonymous user to become a registered user
        // This preserves all their data (curiosities, questions, etc.)
        const updatedUser = await userRepository.update(input.anonymousUserId, {
            email: input.email,
            passwordHash,
            isAnonymous: false,
            anonymousId: undefined, // Clear anonymous ID
            displayName: input.displayName || anonymousUser.displayName
        });

        // Invalidate all existing sessions for this user
        await sessionRepository.deleteByUserId(input.anonymousUserId);

        // Create a new session with the updated user
        const token = generateToken();
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

        const session = await sessionRepository.create({
            userId: updatedUser.id,
            token,
            expiresAt
        });

        logger.info('Anonymous user migrated to registered', {
            userId: updatedUser.id,
            email: input.email
        });

        return { user: updatedUser, session };
    }
};
