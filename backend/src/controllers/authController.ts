import { Request, Response, NextFunction } from 'express';
import { authService, authMigrationService } from '../services';
import { AuthenticationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * POST /auth/anonymous
 * Creates an anonymous session for new users
 * Requirements: 1.1 - Create anonymous session with unique identifier
 */
export const createAnonymousSession = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { user, session } = await authService.createAnonymousSession();

        res.status(201).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    isAnonymous: user.isAnonymous,
                    anonymousId: user.anonymousId,
                    privacySettings: user.privacySettings,
                    createdAt: user.createdAt
                },
                session: {
                    token: session.token,
                    expiresAt: session.expiresAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/register
 * Registers a new user with email and password
 * Requirements: 2.1 - Create registered account
 */
export const register = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { email, password, displayName } = req.body;

        const { user, session } = await authService.register({
            email,
            password,
            displayName
        });

        res.status(201).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    isAnonymous: user.isAnonymous,
                    privacySettings: user.privacySettings,
                    createdAt: user.createdAt
                },
                session: {
                    token: session.token,
                    expiresAt: session.expiresAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/login
 * Authenticates user with email and password
 * Requirements: 2.2 - Authenticate credentials and return valid session token
 */
export const login = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { email, password } = req.body;

        const { user, session } = await authService.login({
            email,
            password
        });

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    isAnonymous: user.isAnonymous,
                    privacySettings: user.privacySettings,
                    createdAt: user.createdAt
                },
                session: {
                    token: session.token,
                    expiresAt: session.expiresAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/logout
 * Invalidates the current session
 * Requirements: 2.5 - Invalidate current session token
 */
export const logout = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new AuthenticationError('No session token provided');
        }

        const token = authHeader.substring(7);
        await authService.logout(token);

        res.status(200).json({
            success: true,
            message: 'Logged out successfully'
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/migrate
 * Migrates an anonymous user to a registered account
 * Requirements: 1.3 - Migrate anonymous user data to new registered account
 */
export const migrateToRegistered = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        // Get the current user from the request (set by auth middleware)
        const currentUser = (req as any).user;
        if (!currentUser) {
            throw new AuthenticationError('Authentication required');
        }

        const { email, password, displayName } = req.body;

        const { user, session } = await authMigrationService.migrateAnonymousToRegistered({
            anonymousUserId: currentUser.id,
            email,
            password,
            displayName
        });

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    isAnonymous: user.isAnonymous,
                    privacySettings: user.privacySettings,
                    createdAt: user.createdAt
                },
                session: {
                    token: session.token,
                    expiresAt: session.expiresAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/reset-password
 * Requests password reset
 * Requirements: 2.3 - Send secure reset link to email
 */
export const resetPassword = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { email } = req.body;

        await authService.resetPassword(email);

        // Always return success to prevent email enumeration
        res.status(200).json({
            success: true,
            message: 'If an account exists with this email, a password reset link has been sent'
        });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /auth/confirm-reset
 * Confirms password reset with token
 */
export const confirmPasswordReset = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const { token, newPassword } = req.body;

        await authService.confirmPasswordReset(token, newPassword);

        res.status(200).json({
            success: true,
            message: 'Password has been reset successfully. Please login with your new password.'
        });
    } catch (error) {
        next(error);
    }
};

/**
 * GET /auth/me
 * Returns the current authenticated user
 */
export const getCurrentUser = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const currentUser = (req as any).user;
        if (!currentUser) {
            throw new AuthenticationError('Authentication required');
        }

        res.status(200).json({
            success: true,
            data: {
                user: {
                    id: currentUser.id,
                    email: currentUser.email,
                    displayName: currentUser.displayName,
                    isAnonymous: currentUser.isAnonymous,
                    anonymousId: currentUser.anonymousId,
                    privacySettings: currentUser.privacySettings,
                    createdAt: currentUser.createdAt
                }
            }
        });
    } catch (error) {
        next(error);
    }
};
